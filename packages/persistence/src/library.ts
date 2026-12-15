import { randomUUID } from 'node:crypto';
import type { LibrarySyncState } from '@workspace/contracts';
import { AppError } from '@workspace/contracts/errors';
import type { Repository } from './repository.js';

export interface LibraryFile {
  id: string;
  name: string;
  projectId: string | null;
  objectKey: string;
  size: number;
  updatedAt: string;
}
const fileColumns = `id,name,project_id AS "projectId",object_key AS "objectKey",size::float8 AS size,
  to_char(updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "updatedAt"`;
export class LibraryRepository {
  constructor(public repository: Repository) {}
  async project(id: string, includeDeleting = false) {
    const row = (
      await this.repository.pool.query<{
        id: string;
        name: string;
        status: string;
        revision: string;
      }>(
        `SELECT id,name,status,revision::text FROM app.projects p WHERE id=$1 AND (owner_id=$2 OR EXISTS (SELECT 1 FROM app.project_members m WHERE m.project_id=p.id AND m.user_id=$2))`,
        [id, this.repository.ownerId],
      )
    ).rows[0];
    if (!row || (!includeDeleting && row.status !== 'active'))
      throw new AppError(404, 'project_not_found', '프로젝트를 찾을 수 없거나 삭제 중입니다.');
    return row;
  }
  async ownedProject(id: string, includeDeleting = false) {
    const row = await this.project(id, includeDeleting);
    if (
      !(
        await this.repository.pool.query('SELECT 1 FROM app.projects WHERE id=$1 AND owner_id=$2', [
          id,
          this.repository.ownerId,
        ])
      ).rowCount
    )
      throw new AppError(403, 'project_read_only', '공유 프로젝트는 소유자만 수정할 수 있습니다.');
    return row;
  }
  async members(projectId: string) {
    await this.ownedProject(projectId);
    return (
      await this.repository.pool.query<{ id: string; name: string; email: string }>(
        `SELECT u.id,u.name,u.email FROM app.project_members m JOIN app.users u ON u.id=m.user_id
        WHERE m.project_id=$1 ORDER BY u.name`,
        [projectId],
      )
    ).rows;
  }
  async addMember(projectId: string, email: string) {
    await this.ownedProject(projectId);
    const member = (
      await this.repository.pool.query<{ id: string }>(
        'SELECT id FROM app.users WHERE email=$1 AND NOT disabled',
        [email],
      )
    ).rows[0];
    if (!member || member.id === this.repository.ownerId)
      throw new AppError(400, 'invalid_member', '등록된 다른 사용자의 이메일을 입력하십시오.');
    await this.repository.pool.query(
      'INSERT INTO app.project_members(project_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',
      [projectId, member.id],
    );
  }
  async removeMember(projectId: string, userId: string) {
    await this.ownedProject(projectId);
    const sessions = await this.repository.pool.query(
      'SELECT 1 FROM app.sessions WHERE project_id=$1 AND owner_id=$2 LIMIT 1',
      [projectId, userId],
    );
    if (sessions.rowCount)
      throw new AppError(
        409,
        'member_has_sessions',
        '멤버가 해당 프로젝트의 작업을 삭제하거나 이동한 후 공유를 해제하십시오.',
      );
    await this.repository.pool.query(
      'DELETE FROM app.project_members WHERE project_id=$1 AND user_id=$2',
      [projectId, userId],
    );
  }
  async projects() {
    return (
      await this.repository.pool.query<{
        id: string;
        name: string;
        status: string;
        owned: boolean;
      }>(
        `SELECT id,name,status,owner_id=$1 AS owned FROM app.projects p WHERE owner_id=$1 OR EXISTS (SELECT 1 FROM app.project_members m WHERE m.project_id=p.id AND m.user_id=$1) ORDER BY created_at`,
        [this.repository.ownerId],
      )
    ).rows;
  }
  async createProject(name: string) {
    const id = randomUUID();
    await this.repository.pool.query(
      'INSERT INTO app.projects(id,owner_id,name) VALUES($1,$2,$3)',
      [id, this.repository.ownerId, name],
    );
    return this.project(id);
  }
  async renameProject(id: string, name: string) {
    await this.ownedProject(id);
    await this.repository.pool.query('UPDATE app.projects SET name=$2 WHERE id=$1', [id, name]);
    return this.project(id);
  }
  async files(projectId: string | null): Promise<LibraryFile[]> {
    if (projectId) await this.project(projectId);
    return (
      await this.repository.pool.query<LibraryFile>(
        `SELECT ${fileColumns}
       FROM app.library_files WHERE project_id IS NOT DISTINCT FROM $2::uuid AND (owner_id=$1 OR ($2::uuid IS NOT NULL AND EXISTS (SELECT 1 FROM app.project_members m WHERE m.project_id=$2 AND m.user_id=$1))) ORDER BY name`,
        [this.repository.ownerId, projectId],
      )
    ).rows;
  }
  async file(id: string) {
    const row = (
      await this.repository.pool.query<LibraryFile>(
        `SELECT ${fileColumns} FROM app.library_files WHERE id=$1 AND (owner_id=$2 OR EXISTS (SELECT 1 FROM app.project_members m WHERE m.project_id=library_files.project_id AND m.user_id=$2))`,
        [id, this.repository.ownerId],
      )
    ).rows[0];
    if (!row) throw new AppError(404, 'file_not_found', '자료 파일을 찾을 수 없습니다.');
    if (row.projectId) await this.project(row.projectId);
    return row;
  }
  async versions(projectId: string | null) {
    const common = (
      await this.repository.pool.query<{ revision: string }>(
        'SELECT library_revision::text AS revision FROM app.users WHERE id=$1',
        [this.repository.ownerId],
      )
    ).rows[0];
    if (!common) throw new Error('Library owner is not initialized');
    const project = projectId ? await this.project(projectId) : null;
    return `${common.revision}:${projectId ?? '-'}:${project?.revision ?? '0'}`;
  }
  async registerObject(key: string) {
    await this.repository.pool.query('INSERT INTO app.file_objects(key,owner_id) VALUES($1,$2)', [
      key,
      this.repository.ownerId,
    ]);
  }
  async save(projectId: string | null, name: string, key: string, size: number, replace: boolean) {
    if (projectId) await this.ownedProject(projectId);
    const client = await this.repository.pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query(
        'SELECT id FROM app.library_files WHERE owner_id=$1 AND project_id IS NOT DISTINCT FROM $2::uuid AND name=$3',
        [this.repository.ownerId, projectId, name],
      );
      if (existing.rowCount && !replace)
        throw new AppError(
          409,
          'file_exists',
          '같은 이름의 자료가 있습니다. 교체하거나 다른 이름으로 추가하십시오.',
        );
      await client.query(
        `INSERT INTO app.library_files(id,owner_id,project_id,name,object_key,size) VALUES($1,$2,$3,$4,$5,$6)
         ON CONFLICT(owner_id,project_id,name) DO UPDATE SET object_key=$5,size=$6,updated_at=now()`,
        [randomUUID(), this.repository.ownerId, projectId, name, key, size],
      );
      if (projectId)
        await client.query('UPDATE app.projects SET revision=revision+1 WHERE id=$1', [projectId]);
      else
        await client.query('UPDATE app.users SET library_revision=library_revision+1 WHERE id=$1', [
          this.repository.ownerId,
        ]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  async deleteFile(id: string) {
    const file = await this.file(id);
    if (file.projectId) await this.ownedProject(file.projectId);
    const client = await this.repository.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM app.library_files WHERE id=$1', [id]);
      if (file.projectId)
        await client.query('UPDATE app.projects SET revision=revision+1 WHERE id=$1', [
          file.projectId,
        ]);
      else
        await client.query('UPDATE app.users SET library_revision=library_revision+1 WHERE id=$1', [
          this.repository.ownerId,
        ]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  async garbage() {
    return (
      await this.repository.pool.query<{ key: string }>(
        `SELECT key FROM app.file_objects o WHERE owner_id=$1 AND NOT EXISTS
       (SELECT 1 FROM app.library_files f WHERE f.object_key=o.key)`,
        [this.repository.ownerId],
      )
    ).rows;
  }
  async forgetObject(key: string) {
    await this.repository.pool.query('DELETE FROM app.file_objects WHERE key=$1 AND owner_id=$2', [
      key,
      this.repository.ownerId,
    ]);
  }
  async syncState(id: string, state: LibrarySyncState) {
    await this.repository.pool.query(
      'UPDATE app.sessions SET library_state=$2::jsonb WHERE id=$1 AND owner_id=$3',
      [id, JSON.stringify(state), this.repository.ownerId],
    );
  }
  async move(id: string, projectId: string | null) {
    await this.repository.owned(id);
    if (projectId) await this.project(projectId);
    await this.repository.pool.query(
      'UPDATE app.sessions SET project_id=$2,updated_at=now() WHERE id=$1',
      [id, projectId],
    );
  }
  async markDeleting(id: string) {
    await this.ownedProject(id, true);
    if (
      (
        await this.repository.pool.query(
          'SELECT 1 FROM app.sessions WHERE project_id=$1 AND owner_id<>$2 LIMIT 1',
          [id, this.repository.ownerId],
        )
      ).rowCount
    )
      throw new AppError(
        409,
        'project_has_member_sessions',
        '공유 멤버가 작업을 삭제하거나 이동한 뒤 프로젝트를 삭제하십시오.',
      );
    await this.repository.pool.query("UPDATE app.projects SET status='deleting' WHERE id=$1", [id]);
  }
  async finishDeleting(id: string) {
    await this.ownedProject(id, true);
    const client = await this.repository.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM app.library_files WHERE project_id=$1', [id]);
      await client.query('DELETE FROM app.projects WHERE id=$1 AND owner_id=$2', [
        id,
        this.repository.ownerId,
      ]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  async artifacts(id: string) {
    await this.repository.owned(id);
    return (
      await this.repository.pool.query<{ path: string; title: string }>(
        'SELECT path,title FROM app.artifacts WHERE session_id=$1 ORDER BY created_at DESC',
        [id],
      )
    ).rows;
  }
  async markArtifact(id: string, path: string, title: string) {
    await this.repository.pool.query(
      `INSERT INTO app.artifacts(session_id,path,title) VALUES($1,$2,$3)
       ON CONFLICT(session_id,path) DO UPDATE SET title=$3,created_at=now()`,
      [id, path, title],
    );
    await this.repository.event(id, 'files.changed', {});
  }
}
