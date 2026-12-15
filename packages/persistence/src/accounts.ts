import type pg from 'pg';
import { AppError } from '@workspace/contracts/errors';

export interface Actor {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'member';
}
export type AuditOutcome = 'ok' | 'denied' | 'error';
const activeAdmin =
  "SELECT 1 FROM app.users WHERE role='admin' AND password_hash IS NOT NULL AND NOT disabled";

export async function writeAudit(
  pool: pg.Pool,
  actorId: string | null,
  action: string,
  outcome: AuditOutcome,
  resource?: string,
) {
  await pool.query(
    'INSERT INTO app.audit_log(actor_id,action,outcome,resource) VALUES($1,$2,$3,$4)',
    [actorId, action, outcome, resource ?? null],
  );
}

export class AccountRepository {
  constructor(readonly pool: pg.Pool) {}
  async hasActiveAdmin() {
    return Boolean((await this.pool.query(activeAdmin)).rowCount);
  }
  async bootstrapAdmin(id: string, email: string, passwordHash: string) {
    await this.pool.query(
      `INSERT INTO app.users(id,name,email,password_hash,role) VALUES($1,'관리자',$2,$3,'admin')
      ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,email=EXCLUDED.email,password_hash=EXCLUDED.password_hash,role='admin',disabled=false
      WHERE app.users.password_hash IS NULL`,
      [id, email, passwordHash],
    );
  }
  audit(actorId: string | null, action: string, outcome: AuditOutcome, resource?: string) {
    return writeAudit(this.pool, actorId, action, outcome, resource);
  }
  async credentials(email: string) {
    return (
      await this.pool.query<Actor & { password_hash: string | null; disabled: boolean }>(
        'SELECT id,email,name,role,password_hash,disabled FROM app.users WHERE email=$1',
        [email],
      )
    ).rows[0];
  }
  async createSession(tokenHash: string, userId: string) {
    await this.pool.query('DELETE FROM app.auth_sessions WHERE expires_at<=now()');
    await this.pool.query(
      "INSERT INTO app.auth_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '12 hours')",
      [tokenHash, userId],
    );
  }
  async actor(tokenHash: string) {
    return (
      await this.pool.query<Actor>(
        `SELECT u.id,u.email,u.name,u.role FROM app.auth_sessions s JOIN app.users u ON u.id=s.user_id
        WHERE s.token_hash=$1 AND s.expires_at>now() AND NOT u.disabled`,
        [tokenHash],
      )
    ).rows[0];
  }
  async deleteSession(tokenHash: string) {
    await this.pool.query('DELETE FROM app.auth_sessions WHERE token_hash=$1', [tokenHash]);
  }
  async createInvitation(tokenHash: string, email: string, createdBy: string) {
    if ((await this.pool.query('SELECT 1 FROM app.users WHERE email=$1', [email])).rowCount)
      throw new AppError(409, 'account_exists', '이미 등록된 이메일입니다.');
    await this.pool.query(
      "INSERT INTO app.invitations(token_hash,email,created_by,expires_at) VALUES($1,$2,$3,now()+interval '24 hours')",
      [tokenHash, email, createdBy],
    );
  }
  async acceptInvitation(
    tokenHash: string,
    user: { id: string; name: string; passwordHash: string },
    workspaceId: string,
  ) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const invite = (
        await client.query<{ email: string }>(
          'UPDATE app.invitations SET used_at=now() WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() RETURNING email',
          [tokenHash],
        )
      ).rows[0];
      if (!invite)
        throw new AppError(400, 'invalid_invite', '초대 코드가 유효하지 않거나 만료되었습니다.');
      const result = await client.query(
        'INSERT INTO app.users(id,name,email,password_hash) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING',
        [user.id, user.name, invite.email, user.passwordHash],
      );
      if (!result.rowCount) throw new AppError(409, 'account_exists', '이미 등록된 이메일입니다.');
      await client.query('INSERT INTO app.workspace_members(workspace_id,user_id) VALUES($1,$2)', [
        workspaceId,
        user.id,
      ]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  async setDisabled(id: string, disabled: boolean) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        "UPDATE app.users SET disabled=$2 WHERE id=$1 AND role='member'",
        [id, disabled],
      );
      if (!result.rowCount)
        throw new AppError(400, 'invalid_member', '일반 사용자만 상태를 변경할 수 있습니다.');
      if (disabled) await client.query('DELETE FROM app.auth_sessions WHERE user_id=$1', [id]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  async users() {
    return (
      await this.pool.query<Actor & { disabled: boolean; createdAt: Date }>(
        'SELECT id,email,name,role,disabled,created_at AS "createdAt" FROM app.users ORDER BY created_at',
      )
    ).rows;
  }
  async auditLog(before?: string) {
    return (
      await this.pool.query<{
        id: string;
        name: string | null;
        action: string;
        outcome: AuditOutcome;
        resource: string | null;
        createdAt: Date;
      }>(
        `SELECT a.id::text,u.name,a.action,a.outcome,a.resource,a.created_at AS "createdAt"
        FROM app.audit_log a LEFT JOIN app.users u ON u.id=a.actor_id
        WHERE ($1::bigint IS NULL OR a.id<$1) ORDER BY a.id DESC LIMIT 100`,
        [before ?? null],
      )
    ).rows;
  }
  async metrics() {
    return (
      await this.pool.query<{
        users: number;
        projects: number;
        running: number;
        completed: number;
        failed: number;
        interrupted: number;
      }>(
        `SELECT (SELECT count(*)::int FROM app.users WHERE NOT disabled) AS users,
        (SELECT count(*)::int FROM app.projects WHERE status='active') AS projects,
        (SELECT count(*)::int FROM app.sessions WHERE status='running') AS running,
        (SELECT count(*)::int FROM app.requests WHERE status='done') AS completed,
        (SELECT count(*)::int FROM app.requests WHERE status='failed') AS failed,
        (SELECT count(*)::int FROM app.tools WHERE status='interrupted') AS interrupted`,
      )
    ).rows[0]!;
  }
  async usersWithPendingWork() {
    return (
      await this.pool.query<{ id: string }>(
        `SELECT DISTINCT owner_id AS id FROM app.sessions s
        WHERE s.status IN ('running','provisioning','deleting')
          OR EXISTS (SELECT 1 FROM app.requests r WHERE r.session_id=s.id AND r.status IN ('running','queued'))
        UNION SELECT owner_id FROM app.projects WHERE status='deleting'`,
      )
    ).rows.map((row) => row.id);
  }
}
