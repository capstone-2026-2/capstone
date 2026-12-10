import type { Config } from '@workspace/contracts/config';
import type { Database } from '@workspace/persistence/db';
import { Repository } from '@workspace/persistence/repository';
import { AgentRuntime } from '@workspace/runtime';
import { OpenShell } from '@workspace/sandbox';
export class RuntimeManager {
  private runtimes = new Map<string, Promise<AgentRuntime>>();
  private line: Promise<unknown> = Promise.resolve();
  private closed = false;
  logger: AgentRuntime['logger'] = console;
  constructor(private db: Database, private config: Config) {}
  get(id: string): Promise<AgentRuntime> {
    if (this.closed) return Promise.reject(new Error('Runtime manager is closing'));
    const existing = this.runtimes.get(id);
    if (existing) return existing;
    const pending = this.line.catch(() => undefined).then(async () => {
      const runtime = new AgentRuntime(new Repository(this.db,id),new OpenShell(this.config),this.config);
      runtime.logger = this.logger;
      try { await runtime.initialize(); return runtime; }
      catch(error) { await runtime.close().catch(() => undefined); throw error; }
    });
    this.line = pending;
    this.runtimes.set(id,pending);
    void pending.catch(() => this.runtimes.delete(id));
    return pending;
  }
  async initialize() {
    await new OpenShell(this.config).initialize();
    const users = await this.db.pool.query<{id:string}>('SELECT id FROM app.users ORDER BY created_at');
    for (const user of users.rows) await this.get(user.id);
  }
  async close() {
    this.closed = true;
    const settled = await Promise.allSettled(this.runtimes.values());
    const closed = await Promise.allSettled(settled.flatMap(result => result.status === 'fulfilled' ? [result.value.close()] : []));
    const errors = closed.flatMap(result => result.status === 'rejected' ? [result.reason] : []);
    if(errors.length) throw new AggregateError(errors,'Runtime cleanup failed');
  }
}
