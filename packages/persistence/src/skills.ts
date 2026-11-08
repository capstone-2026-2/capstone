import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import {
  validateSkillBundle,
  type SkillFile,
  type SkillSnapshot,
} from '@workspace/contracts/skills';
import { AppError } from '@workspace/contracts/errors';
import { SKILL_CREATOR_ID, skillCreatorMarkdown } from '@workspace/contracts/builtin-skills';

export interface SkillActor {
  userId: string;
  workspaceId: string;
}
interface SkillRow extends SkillSnapshot {
  authorId: string;
  visibility: 'personal' | 'workspace' | 'builtin';
  revision: number;
  sourceSkillId: string | null;
  updatedAt: Date;
}
const columns = `id, name, description, files, author_id AS "authorId", visibility, revision,
  source_skill_id AS "sourceSkillId", updated_at AS "updatedAt"`;
function builtinSkill(): SkillRow {
  return {
    id: SKILL_CREATOR_ID,
    ...validateSkillBundle({
      files: [{ path: 'SKILL.md', data: Buffer.from(skillCreatorMarkdown).toString('base64') }],
    }),
    authorId: 'system',
    visibility: 'builtin',
    revision: 1,
    sourceSkillId: null,
    updatedAt: new Date('2026-11-08T00:00:00Z'),
  };
}

export class SkillRepository {
  constructor(
    public pool: pg.Pool,
    public actor: Readonly<SkillActor>,
  ) {}

  async initializeDefault() {
    await this.pool.query(
      'INSERT INTO app.workspaces(id,name) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [this.actor.workspaceId, '기본 워크스페이스'],
    );
    await this.pool.query(
      'INSERT INTO app.workspace_members(workspace_id,user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [this.actor.workspaceId, this.actor.userId],
    );
  }
  private async member() {
    const result = await this.pool.query(
      'SELECT 1 FROM app.workspace_members WHERE workspace_id=$1 AND user_id=$2',
      [this.actor.workspaceId, this.actor.userId],
    );
    if (!result.rowCount)
      throw new AppError(403, 'workspace_access_denied', '워크스페이스 접근 권한이 없습니다.');
  }
  async list() {
    await this.member();
    const rows = await this.pool.query<Omit<SkillRow, 'files'>>(
      `SELECT id,name,description,author_id AS "authorId",visibility,revision,source_skill_id AS "sourceSkillId",updated_at AS "updatedAt"
       FROM app.skills WHERE workspace_id=$1 AND (visibility='workspace' OR author_id=$2) ORDER BY name,id`,
      [this.actor.workspaceId, this.actor.userId],
    );
    return [builtinSkill(), ...rows.rows].map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      authorId: row.authorId,
      visibility: row.visibility,
      revision: row.revision,
      sourceSkillId: row.sourceSkillId,
      editable: row.authorId === this.actor.userId,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }
  async get(id: string): Promise<SkillRow> {
    await this.member();
    if (id === SKILL_CREATOR_ID) return builtinSkill();
    const row = (
      await this.pool.query<SkillRow>(
        `SELECT ${columns} FROM app.skills WHERE id=$1 AND workspace_id=$2 AND (visibility='workspace' OR author_id=$3)`,
        [id, this.actor.workspaceId, this.actor.userId],
      )
    ).rows[0];
    if (!row) throw new AppError(404, 'skill_not_found', '스킬을 찾을 수 없습니다.');
    return row;
  }
  async snapshots(ids: string[]): Promise<SkillSnapshot[]> {
    return Promise.all(
      ids.map(async (id) => {
        const row = await this.get(id);
        return { id: row.id, ...validateSkillBundle({ files: row.files }) };
      }),
    );
  }
  async save(input: {
    files: SkillFile[];
    id?: string;
    revision?: number;
    registrationKey?: string;
  }) {
    await this.member();
    if (!input.id && input.registrationKey) {
      const existing = (
        await this.pool.query<{ id: string }>(
          'SELECT id FROM app.skills WHERE workspace_id=$1 AND author_id=$2 AND registration_key=$3',
          [this.actor.workspaceId, this.actor.userId, input.registrationKey],
        )
      ).rows[0];
      if (existing) return existing;
    }
    const bundle = validateSkillBundle(input);
    try {
      if (input.id) {
        const row = (
          await this.pool.query<{ id: string }>(
            `UPDATE app.skills SET name=$4,description=$5,files=$6::jsonb,revision=revision+1,updated_at=now()
           WHERE id=$1 AND workspace_id=$2 AND author_id=$3 AND revision=$7 RETURNING id`,
            [
              input.id,
              this.actor.workspaceId,
              this.actor.userId,
              bundle.name,
              bundle.description,
              JSON.stringify(bundle.files),
              input.revision,
            ],
          )
        ).rows[0];
        if (!row)
          throw new AppError(
            409,
            'skill_update_conflict',
            '스킬의 권한이나 버전이 다릅니다. 목록을 다시 불러오십시오.',
          );
        return { id: row.id };
      }
      const row = (
        await this.pool.query<{ id: string }>(
          `INSERT INTO app.skills(id,workspace_id,author_id,visibility,name,description,files,registration_key)
         VALUES($1,$2,$3,'personal',$4,$5,$6::jsonb,$7)
         ON CONFLICT(workspace_id,author_id,registration_key) DO UPDATE SET registration_key=app.skills.registration_key RETURNING id`,
          [
            randomUUID(),
            this.actor.workspaceId,
            this.actor.userId,
            bundle.name,
            bundle.description,
            JSON.stringify(bundle.files),
            input.registrationKey ?? null,
          ],
        )
      ).rows[0];
      if (!row) throw new Error('Skill insert failed');
      return { id: row.id };
    } catch (error) {
      return this.conflict(error);
    }
  }
  async publish(id: string, revision: number) {
    await this.member();
    try {
      const row = (
        await this.pool.query<{ id: string }>(
          `INSERT INTO app.skills(id,workspace_id,author_id,visibility,name,description,files,source_skill_id)
         SELECT $4,workspace_id,author_id,'workspace',name,description,files,id FROM app.skills
         WHERE id=$1 AND workspace_id=$2 AND author_id=$3 AND visibility='personal' AND revision=$5 RETURNING id`,
          [id, this.actor.workspaceId, this.actor.userId, randomUUID(), revision],
        )
      ).rows[0];
      if (!row)
        throw new AppError(
          409,
          'skill_publish_conflict',
          '개인 스킬의 권한과 버전을 확인한 뒤 다시 게시하십시오.',
        );
      return { id: row.id };
    } catch (error) {
      return this.conflict(error);
    }
  }
  async delete(id: string, revision: number) {
    await this.member();
    const result = await this.pool.query(
      'DELETE FROM app.skills WHERE id=$1 AND workspace_id=$2 AND author_id=$3 AND revision=$4',
      [id, this.actor.workspaceId, this.actor.userId, revision],
    );
    if (!result.rowCount)
      throw new AppError(
        409,
        'skill_delete_conflict',
        '스킬의 권한과 버전을 확인한 뒤 다시 삭제하십시오.',
      );
    return { ok: true as const };
  }
  private conflict(error: unknown): never {
    if (error && typeof error === 'object' && 'code' in error && error.code === '23505')
      throw new AppError(
        409,
        'skill_name_conflict',
        '같은 범위에 같은 이름의 스킬이 있습니다. name을 변경하십시오.',
      );
    throw error;
  }
}
