import { randomUUID } from 'node:crypto';
import { customAlphabet } from 'nanoid';
import { eq, desc } from 'drizzle-orm';
import type pg from 'pg';
import type { Database } from './db.js';
import { sessions, users } from './schema.js';
import { writeAudit, type AuditOutcome } from './accounts.js';
import type {
  QueueItem,
  SessionStatus,
  SessionSummary,
  ToolCall,
  WorkspaceEvent,
} from '@workspace/contracts';
import { workspaceEventSchema } from '@workspace/contracts';
import type { SkillSnapshot } from '@workspace/contracts/skills';
import type { SkillRepository } from './skills.js';

import { AppError } from '@workspace/contracts/errors';
const sandboxNanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 18);
export type SessionRow = typeof sessions.$inferSelect;
export interface RequestRow {
  id: string;
  request_id: string;
  session_id: string;
  text: string;
  kind: 'input' | 'continue';
  status: string;
  submission_id: string | null;
  library_prepared: boolean;
  skill_ids: string[];
  skills: SkillSnapshot[];
  created_at: Date;
}
export function summary(row: SessionRow): SessionSummary {
  return {
    id: row.id,
    title: row.title,
    status: row.status as SessionStatus,
    sandboxName: row.sandboxName,
    projectId: row.projectId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class Repository {
  private eventLine: Promise<unknown> = Promise.resolve();
  constructor(
    public database: Database,
    public ownerId: string,
  ) {}
  get pool(): pg.Pool {
    return this.database.pool;
  }
  async initialize() {
    await this.database.db
      .insert(users)
      .values({ id: this.ownerId, name: '개인 워크스페이스' })
      .onConflictDoNothing();
  }
  audit(action: string, outcome: AuditOutcome, resource?: string) {
    return writeAudit(this.pool, this.ownerId, action, outcome, resource);
  }
  async recoverInterrupted() {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE app.tools t SET status='interrupted' FROM app.sessions s WHERE t.session_id=s.id AND s.owner_id=$1 AND t.status='running'`,
        [this.ownerId],
      );
      await client.query(
        `UPDATE app.sessions SET status='interrupted' WHERE owner_id=$1 AND status<>'deleting' AND id IN (SELECT session_id FROM app.tools WHERE status='interrupted')`,
        [this.ownerId],
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  async list() {
    return (
      await this.database.db
        .select()
        .from(sessions)
        .where(eq(sessions.ownerId, this.ownerId))
        .orderBy(desc(sessions.updatedAt))
    ).map(summary);
  }
  async all() {
    return this.database.db.select().from(sessions).where(eq(sessions.ownerId, this.ownerId));
  }
  async owned(id: string): Promise<SessionRow> {
    const row = (await this.database.db.select().from(sessions).where(eq(sessions.id, id)))[0];
    if (!row || row.ownerId !== this.ownerId)
      throw new AppError(404, 'session_not_found', '세션을 찾을 수 없습니다.');
    return row;
  }
  async create(title: string, projectId: string | null = null) {
    if (projectId) {
      const project = await this.pool.query(
        "SELECT id FROM app.projects p WHERE id=$1 AND status='active' AND (owner_id=$2 OR EXISTS (SELECT 1 FROM app.project_members m WHERE m.project_id=p.id AND m.user_id=$2)) FOR SHARE",
        [projectId, this.ownerId],
      );
      if (!project.rowCount)
        throw new AppError(404, 'project_not_found', '프로젝트를 찾을 수 없습니다.');
    }
    const id = randomUUID();
    const row = (
      await this.database.db
        .insert(sessions)
        .values({ id, ownerId: this.ownerId, title, projectId, sandboxName: `w${sandboxNanoid()}` })
        .returning()
    )[0];
    if (!row) throw new Error('Session insert failed');
    return summary(row);
  }
  async rename(id: string, title: string) {
    await this.owned(id);
    const row = (
      await this.database.db
        .update(sessions)
        .set({ title, updatedAt: new Date() })
        .where(eq(sessions.id, id))
        .returning()
    )[0];
    if (!row) throw new Error('Session update failed');
    return summary(row);
  }
  async status(id: string, status: SessionStatus) {
    const result = await this.pool.query(
      `UPDATE app.sessions SET status=$2,updated_at=now() WHERE id=$1 AND (status<>'deleting' OR $2='deleting') RETURNING id`,
      [id, status],
    );
    if (result.rowCount) await this.event(id, 'session.status', { status });
  }
  async deleteSession(id: string) {
    await this.eventLine;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const session = await client.query(
        `SELECT id FROM app.sessions WHERE id=$1 AND owner_id=$2 AND status='deleting' FOR UPDATE`,
        [id, this.ownerId],
      );
      if (!session.rowCount)
        throw new AppError(409, 'session_not_deleting', '삭제할 세션 상태를 확인하십시오.');
      const lock = await client.query<{ locked: boolean }>(
        'SELECT pg_try_advisory_xact_lock(hashtextextended($1, 710014)) AS locked',
        [id],
      );
      if (!lock.rows[0]?.locked)
        throw new AppError(
          409,
          'session_in_use',
          '세션 저장소를 사용 중입니다. 삭제를 다시 시도하십시오.',
        );
      for (const table of ['events', 'tools', 'requests', 'artifacts'])
        await client.query(`DELETE FROM app.${table} WHERE session_id=$1`, [id]);
      await client.query('DELETE FROM agent.commits WHERE store_id=$1', [id]);
      await client.query('DELETE FROM agent.stores WHERE id=$1', [id]);
      await client.query('DELETE FROM app.sessions WHERE id=$1 AND owner_id=$2', [
        id,
        this.ownerId,
      ]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  async transition(id: string, status: SessionStatus, allowed: SessionStatus[]): Promise<boolean> {
    const result = await this.pool.query(
      'UPDATE app.sessions SET status=$2,updated_at=now() WHERE id=$1 AND status=ANY($3::text[]) RETURNING id',
      [id, status, allowed],
    );
    if (!result.rowCount) return false;
    await this.event(id, 'session.status', { status });
    return true;
  }
  async bindSandbox(id: string, sandboxId: string) {
    await this.database.db.update(sessions).set({ sandboxId }).where(eq(sessions.id, id));
  }
  async enqueue(
    id: string,
    requestId: string,
    text: string,
    skillIds: string[] = [],
    skillRepository?: SkillRepository,
  ) {
    const existing = (
      await this.pool.query<RequestRow>(
        'SELECT * FROM app.requests WHERE session_id=$1 AND request_id=$2',
        [id, requestId],
      )
    ).rows[0];
    if (existing) {
      if (existing.text !== text || JSON.stringify(existing.skill_ids) !== JSON.stringify(skillIds))
        throw new AppError(
          409,
          'request_conflict',
          '같은 요청 ID에 다른 메시지 또는 스킬이 있습니다.',
        );
      return existing;
    }
    if (skillIds.length && !skillRepository) throw new Error('Skill repository is required');
    const skills = (await skillRepository?.snapshots(skillIds)) ?? [];
    const row = await this.pool.query<RequestRow>(
      `INSERT INTO app.requests(id,session_id,request_id,text,skill_ids,skills) VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb)
       ON CONFLICT(session_id,request_id) DO UPDATE SET request_id=app.requests.request_id RETURNING *`,
      [randomUUID(), id, requestId, text, JSON.stringify(skillIds), JSON.stringify(skills)],
    );
    const request = row.rows[0];
    if (!request) throw new Error('Request insert failed');
    if (request.text !== text || JSON.stringify(request.skill_ids) !== JSON.stringify(skillIds))
      throw new AppError(409, 'request_conflict', '같은 요청 ID에 다른 메시지가 있습니다.');
    await this.event(id, 'queue.changed', {});
    return request;
  }
  async next(id: string) {
    return (
      await this.pool.query<RequestRow>(
        `SELECT * FROM app.requests WHERE session_id=$1 AND status IN ('running','queued') ORDER BY position LIMIT 1`,
        [id],
      )
    ).rows[0];
  }
  async setRequest(id: string, status: string, submissionId?: number) {
    await this.pool.query(
      `UPDATE app.requests SET status=$2, submission_id=COALESCE($3,submission_id),finished_at=CASE WHEN $2 IN ('done','failed','cancelled') THEN now() ELSE finished_at END WHERE id=$1`,
      [id, status, submissionId ?? null],
    );
  }
  async markLibraryPrepared(id: string) {
    await this.pool.query('UPDATE app.requests SET library_prepared=true WHERE id=$1', [id]);
  }
  async enqueueContinuation(id: string) {
    await this.pool.query(
      `WITH latest AS (
      SELECT * FROM app.requests WHERE session_id=$1 AND finished_at IS NOT NULL ORDER BY finished_at DESC, created_at DESC LIMIT 1
    ) INSERT INTO app.requests(id,session_id,request_id,text,kind,continuation_of,position)
      SELECT $2,session_id,$3,text,'continue',id,position FROM latest WHERE status IN ('failed','cancelled') AND submission_id IS NOT NULL
      ON CONFLICT(continuation_of) DO NOTHING`,
      [id, randomUUID(), randomUUID()],
    );
    await this.event(id, 'queue.changed', {});
  }
  async queue(id: string): Promise<QueueItem[]> {
    const rows = await this.pool.query<RequestRow>(
      `SELECT * FROM app.requests WHERE session_id=$1 AND status IN ('queued','running','interrupted') ORDER BY position`,
      [id],
    );
    return rows.rows.map((r) => ({
      id: r.id,
      text: r.text,
      status: r.status,
      createdAt: r.created_at.toISOString(),
    }));
  }
  async toolCalls(id: string): Promise<ToolCall[]> {
    const rows = await this.pool.query<{
      call_id: string;
      name: string;
      arguments: Record<string, unknown>;
      status: ToolCall['status'];
      output: string;
      result: unknown;
    }>('SELECT * FROM app.tools WHERE session_id=$1 ORDER BY task_id', [id]);
    return rows.rows.map((r) => ({
      callId: r.call_id,
      name: r.name,
      arguments: r.arguments,
      status: r.status,
      output: r.output,
      result: r.result,
    }));
  }
  async event<K extends WorkspaceEvent['type']>(
    sessionId: string,
    type: K,
    data: Extract<WorkspaceEvent, { type: K }>['data'],
  ): Promise<void> {
    const result = this.eventLine.then(async () => {
      await this.pool.query(
        'INSERT INTO app.events(session_id,type,data) VALUES ($1,$2,$3::jsonb)',
        [sessionId, type, JSON.stringify(data)],
      );
    });
    this.eventLine = result.catch(() => undefined);
    return result;
  }
  async cursor(id: string): Promise<string> {
    return (
      (
        await this.pool.query<{ id: string }>(
          'SELECT COALESCE(max(id),0)::text AS id FROM app.events WHERE session_id=$1',
          [id],
        )
      ).rows[0]?.id ?? '0'
    );
  }
  async events(id: string, after: string): Promise<WorkspaceEvent[]> {
    const rows = await this.pool.query<{
      id: string;
      type: WorkspaceEvent['type'];
      data: Record<string, unknown>;
    }>(
      'SELECT id::text,type,data FROM app.events WHERE session_id=$1 AND id>$2 ORDER BY id LIMIT 100',
      [id, after],
    );
    return rows.rows.map((r) => workspaceEventSchema.parse({ ...r, sessionId: id }));
  }
}
