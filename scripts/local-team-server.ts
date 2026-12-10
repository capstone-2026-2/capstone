// Dedicated local verification entrypoint. Never use for production or agent execution.
import { parseConfig, type Config } from '@workspace/contracts/config';
import { AppError } from '@workspace/contracts/errors';
import { connectDatabase, type Database } from '@workspace/persistence/db';
import { migrate } from '@workspace/persistence/migrate';
import { Repository } from '@workspace/persistence/repository';
import { AgentRuntime } from '@workspace/runtime';
import { OpenShell, type SandboxSession } from '@workspace/sandbox';
import { Accounts } from '../apps/api/src/accounts.js';
import { RuntimeManager } from '../apps/api/src/runtime-manager.js';
import { createServer } from '../apps/api/src/server.js';

const disabled = () => new AppError(503, 'local_test_no_execution', '로컬 검증 모드에서는 AI 및 microVM 작업 실행을 지원하지 않습니다.');

class DisabledSandbox extends OpenShell {
  override async initialize(): Promise<void> { /* no gateway in this test */ }
  override async cli(_args: string[]): Promise<never> { throw disabled(); }
  override async deleteSession(session: SandboxSession): Promise<void> {
    if (session.sandboxId) throw disabled();
    // Only delete metadata for sessions which have never had a sandbox.
  }
}
class LocalRepository extends Repository {
  override async enqueue(): Promise<never> { throw disabled(); }
  override async enqueueContinuation(): Promise<never> { throw disabled(); }
}
class LocalRuntime extends AgentRuntime {
  override kick(_id: string): void { /* never schedule tools in this entrypoint */ }
  override async resume(): Promise<never> { throw disabled(); }
  override async upload(): Promise<never> { throw disabled(); }
}
class LocalManager extends RuntimeManager {
  private localRuntimes = new Map<string, Promise<AgentRuntime>>();
  private stopped = false;
  private pending: Promise<unknown> = Promise.resolve();
  constructor(private localDb: Database, private localConfig: Config) { super(localDb, localConfig); }
  override get(id: string): Promise<AgentRuntime> {
    if (this.stopped) return Promise.reject(disabled());
    const existing = this.localRuntimes.get(id);
    if (existing) return existing;
    const work = this.pending.catch(() => undefined).then(async () => {
      const runtime = new LocalRuntime(new LocalRepository(this.localDb, id), new DisabledSandbox(this.localConfig), this.localConfig);
      runtime.logger = this.logger;
      try { await runtime.initialize(); return runtime; }
      catch (error) { await runtime.close().catch(() => undefined); throw error; }
    });
    this.pending = work;
    this.localRuntimes.set(id, work);
    void work.catch(() => this.localRuntimes.delete(id));
    return work;
  }
  override async initialize(): Promise<void> {
    const users = await this.localDb.pool.query<{ id: string }>('SELECT id FROM app.users ORDER BY created_at');
    for (const user of users.rows) await this.get(user.id);
  }
  override async close(): Promise<void> {
    this.stopped = true;
    const rows = await Promise.allSettled(this.localRuntimes.values());
    await Promise.allSettled(rows.flatMap(row => row.status === 'fulfilled' ? [row.value.close()] : []));
  }
}

if (process.env.TEAM_LOCAL_TEST !== '1') throw new Error('Use start-team-test.cmd, not the production entrypoint.');
const dbPassword = process.env.TEAM_TEST_DB_PASSWORD;
const adminPassword = process.env.TEAM_TEST_ADMIN_PASSWORD;
const access = process.env.TEAM_TEST_S3_ACCESS;
const secret = process.env.TEAM_TEST_S3_SECRET;
if (!dbPassword || !adminPassword || !access || !secret) throw new Error('Missing dedicated local test credentials.');
const config = parseConfig({
  DATABASE_URL: `postgresql://team_test:${encodeURIComponent(dbPassword)}@127.0.0.1:55432/workspace_team_test`,
  HOST: '127.0.0.1', PORT: '4400', APP_ORIGIN: 'http://127.0.0.1:3100',
  BOOTSTRAP_ADMIN_EMAIL: 'admin@local.test', BOOTSTRAP_ADMIN_PASSWORD: adminPassword,
  S3_ENDPOINT: 'http://127.0.0.1:57070', S3_BUCKET: 'workspace-team-test',
  S3_ACCESS_KEY: access, S3_SECRET_KEY: secret,
  LLM_BASE_URL: 'http://127.0.0.1:1/v1', LLM_MODEL_ID: 'LOCAL-TEST-NO-AI',
});
await migrate(config.DATABASE_URL);
const db = connectDatabase(config.DATABASE_URL);
const accounts = new Accounts(db, config);
const manager = new LocalManager(db, config);
const server = createServer(manager, accounts, config);
let shutdown: Promise<void> | undefined;
function close() {
  return shutdown ??= (async () => {
    try { await server.close(); } finally {
      try { await manager.close(); } finally { await Promise.allSettled([db.pool.end(), db.storagePool.end()]); }
    }
  })();
}
process.once('SIGINT', () => { void close(); });
process.once('SIGTERM', () => { void close(); });
try {
  await accounts.initialize();
  await manager.initialize();
  await server.listen({ host: config.HOST, port: config.PORT });
  console.log('LOCAL TEAM TEST ONLY: AI/microVM execution disabled.');
} catch (error) {
  console.error(error); await close(); process.exitCode = 1;
}
