import 'dotenv/config';
import { parseConfig } from '@workspace/contracts/config';
import { connectDatabase } from '@workspace/persistence/db';
import { Repository } from '@workspace/persistence/repository';
import { OpenShell } from '@workspace/sandbox';
import { AgentRuntime } from '@workspace/runtime';
import { createServer } from './server.js';

const config = parseConfig(process.env);
const database = connectDatabase(config.DATABASE_URL);
const owner = await database.pool.connect();
const lock = await owner.query<{ locked: boolean }>(
  'SELECT pg_try_advisory_lock(710012) AS locked',
);
if (!lock.rows[0]?.locked) {
  owner.release();
  await database.pool.end();
  await database.storagePool.end();
  throw new Error('Only one workspace runtime may run at a time');
}
const repository = new Repository(database, config.DEFAULT_USER_ID);
const sandbox = new OpenShell(config);
const runtime = new AgentRuntime(repository, sandbox, config);
const server = createServer(runtime, config);
let shutdownPromise: Promise<void> | undefined;
function shutdown(): Promise<void> {
  shutdownPromise ??= (async () => {
    try {
      await server.close();
    } finally {
      try {
        await runtime.close();
      } finally {
        owner.release(true);
        await Promise.all([
          database.pool.end().catch(runtime.errors.handle({ event: 'database_close_failed' })),
          database.storagePool
            .end()
            .catch(runtime.errors.handle({ event: 'storage_close_failed' })),
        ]);
      }
    }
  })();
  return shutdownPromise;
}
process.on('uncaughtExceptionMonitor', (error) => {
  runtime.errors.report(error, { event: 'process_failed' });
});
owner.on('error', (error) => {
  runtime.errors.report(error, { event: 'runtime_owner_failed' });
  void shutdown().then(
    () => process.exit(1),
    (error) => {
      runtime.errors.report(error, { event: 'shutdown_failed' });
      process.exit(1);
    },
  );
});
database.pool.on('error', (error) => {
  runtime.errors.report(error, { event: 'database_connection_failed' });
});
database.storagePool.on('error', (error) => {
  runtime.errors.report(error, { event: 'storage_connection_failed' });
});
process.once('SIGTERM', () => {
  void shutdown().catch(
    runtime.errors.handle({ event: 'shutdown_failed' }, async () => {
      process.exitCode = 1;
    }),
  );
});
process.once('SIGINT', () => {
  void shutdown().catch(
    runtime.errors.handle({ event: 'shutdown_failed' }, async () => {
      process.exitCode = 1;
    }),
  );
});
try {
  await sandbox.initialize();
  await runtime.initialize();
  await server.listen({ host: config.HOST, port: config.PORT });
} catch (error) {
  runtime.errors.report(error, { event: 'startup_failed' });
  await shutdown().catch(runtime.errors.handle({ event: 'shutdown_failed' }));
  process.exitCode = 1;
}
