import { randomUUID } from 'node:crypto';
import type { Config } from '@workspace/contracts/config';
import type { Database } from '@workspace/persistence/db';
import { AppError } from '@workspace/contracts/errors';
import { digest, passwordHash, verifyPassword, token } from './auth-crypto.js';
export interface Actor { id: string; email: string; name: string; role: 'admin' | 'member' }
const invalid = () => new AppError(401, 'invalid_credentials', '이메일 또는 비밀번호가 올바르지 않습니다.');
export class Accounts {
  private dummyHash = '';
  constructor(public database: Database, private config: Config) {}
  get pool() { return this.database.pool; }
  async initialize() {
    this.dummyHash = await passwordHash(token());
    const existing = await this.pool.query('SELECT 1 FROM app.users WHERE role=\'admin\' AND password_hash IS NOT NULL AND NOT disabled');
    if (existing.rowCount) return;
    const email = this.config.BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
    const password = this.config.BOOTSTRAP_ADMIN_PASSWORD;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 128)
      throw new Error('Set BOOTSTRAP_ADMIN_EMAIL and a unique BOOTSTRAP_ADMIN_PASSWORD (12–128 characters) for first startup');
    const hash = await passwordHash(password);
    await this.pool.query(`INSERT INTO app.users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,'admin')
      ON CONFLICT(id) DO UPDATE SET email=EXCLUDED.email,password_hash=EXCLUDED.password_hash,role='admin',disabled=false
      WHERE app.users.password_hash IS NULL`, [this.config.DEFAULT_USER_ID, '관리자', email, hash]);
    if (!(await this.pool.query("SELECT 1 FROM app.users WHERE role='admin' AND password_hash IS NOT NULL AND NOT disabled")).rowCount)
      throw new Error('Bootstrap admin could not be created; restore an existing administrator');
  }
  async audit(actorId: string | null, action: string, outcome: 'ok'|'denied'|'error', resource?: string) {
    await this.pool.query('INSERT INTO app.audit_log(actor_id,action,outcome,resource) VALUES($1,$2,$3,$4)', [actorId,action,outcome,resource ?? null]);
  }
  async login(email: string, password: string) {
    const row = (await this.pool.query<Actor & { password_hash: string|null; disabled: boolean }>('SELECT id,email,name,role,password_hash,disabled FROM app.users WHERE email=$1', [email])).rows[0];
    const valid = await verifyPassword(password,row?.password_hash ?? this.dummyHash);
    if (!row || !valid || !row.password_hash || row.disabled) { await this.audit(null,'auth.login','denied'); throw invalid(); }
    const value = token();
    await this.pool.query('DELETE FROM app.auth_sessions WHERE expires_at<=now()');
    await this.pool.query("INSERT INTO app.auth_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '12 hours')", [digest(value),row.id]);
    await this.audit(row.id,'auth.login','ok');
    return value;
  }
  async actor(value?: string): Promise<Actor | undefined> {
    if (!value) return undefined;
    return (await this.pool.query<Actor>(`SELECT u.id,u.email,u.name,u.role FROM app.auth_sessions s JOIN app.users u ON u.id=s.user_id
      WHERE s.token_hash=$1 AND s.expires_at>now() AND NOT u.disabled`,[digest(value)])).rows[0];
  }
  async logout(value?: string) { if(value) await this.pool.query('DELETE FROM app.auth_sessions WHERE token_hash=$1',[digest(value)]); }
  async invite(actor: Actor,email: string) {
    const value = token();
    await this.pool.query("INSERT INTO app.invitations(token_hash,email,created_by,expires_at) VALUES($1,$2,$3,now()+interval '24 hours')",[digest(value),email,actor.id]);
    return value;
  }
  async accept(value: string, name: string, password: string) {
    const hash = await passwordHash(password);
    const id = randomUUID();
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const invite = (await client.query<{ email:string }>('UPDATE app.invitations SET used_at=now() WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() RETURNING email',[digest(value)])).rows[0];
      if(!invite) throw new AppError(400,'invalid_invite','초대 코드가 유효하지 않거나 만료되었습니다.');
      const result = await client.query('INSERT INTO app.users(id,name,email,password_hash) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING RETURNING id',[id,name,invite.email,hash]);
      if(!result.rowCount) throw new AppError(409,'account_exists','이미 등록된 이메일입니다.');
      await client.query('INSERT INTO app.workspace_members(workspace_id,user_id) VALUES($1,$2)',[this.config.DEFAULT_WORKSPACE_ID,id]);
      await client.query('COMMIT');
    } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
    await this.audit(id,'auth.accept_invite','ok');
  }
  async disable(id: string, disabled: boolean) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query("UPDATE app.users SET disabled=$2 WHERE id=$1 AND role='member' RETURNING id",[id,disabled]);
      if(!result.rowCount) throw new AppError(400,'invalid_member','일반 사용자만 상태를 변경할 수 있습니다.');
      if(disabled) await client.query('DELETE FROM app.auth_sessions WHERE user_id=$1',[id]);
      await client.query('COMMIT');
    } catch(error) { await client.query('ROLLBACK'); throw error; } finally {client.release();}
  }
}
