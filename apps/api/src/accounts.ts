import { randomUUID } from 'node:crypto';
import type { Config } from '@workspace/contracts/config';
import { AppError } from '@workspace/contracts/errors';
import { AccountRepository, type Actor } from '@workspace/persistence/accounts';
import { digest, passwordHash, verifyPassword, token } from './auth-crypto.js';

const invalid = () =>
  new AppError(401, 'invalid_credentials', '이메일 또는 비밀번호가 올바르지 않습니다.');
export class Accounts {
  private dummyHash = '';
  constructor(
    readonly database: AccountRepository,
    private config: Config,
  ) {}
  async initialize() {
    this.dummyHash = await passwordHash(token());
    if (await this.database.hasActiveAdmin()) return;
    const email = this.config.BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
    const password = this.config.BOOTSTRAP_ADMIN_PASSWORD;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 128)
      throw new Error(
        'Set BOOTSTRAP_ADMIN_EMAIL and a unique BOOTSTRAP_ADMIN_PASSWORD (12–128 characters) for first startup',
      );
    await this.database.bootstrapAdmin(
      this.config.DEFAULT_USER_ID,
      email,
      await passwordHash(password),
    );
    if (!(await this.database.hasActiveAdmin()))
      throw new Error('Bootstrap admin could not be created; restore an existing administrator');
  }
  async login(email: string, password: string) {
    const row = await this.database.credentials(email);
    const valid = await verifyPassword(password, row?.password_hash ?? this.dummyHash);
    if (!row || !valid || !row.password_hash || row.disabled) {
      throw invalid();
    }
    const value = token();
    await this.database.createSession(digest(value), row.id);
    await this.database.audit(row.id, 'auth.login', 'ok');
    return value;
  }
  async actor(value?: string): Promise<Actor | undefined> {
    return value ? this.database.actor(digest(value)) : undefined;
  }
  async logout(value?: string) {
    if (value) await this.database.deleteSession(digest(value));
  }
  async invite(actor: Actor, email: string) {
    const value = token();
    await this.database.createInvitation(digest(value), email, actor.id);
    return value;
  }
  async accept(value: string, name: string, password: string) {
    const id = randomUUID();
    await this.database.acceptInvitation(
      digest(value),
      { id, name, passwordHash: await passwordHash(password) },
      this.config.DEFAULT_WORKSPACE_ID,
    );
    await this.database.audit(id, 'auth.accept_invite', 'ok');
  }
}
