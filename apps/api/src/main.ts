import 'dotenv/config';
import { parseConfig } from '@workspace/contracts/config';
import { connectDatabase } from '@workspace/persistence/db';
import { AccountRepository } from '@workspace/persistence/accounts';
import { ErrorReporter } from '@workspace/contracts/errors';
import { Accounts } from './accounts.js';
import { RuntimeManager } from './runtime-manager.js';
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
const accounts = new Accounts(new AccountRepository(database.pool), config);
const runtimes = new RuntimeManager(database, config);
const server = createServer(runtimes, accounts, config);
const errors = new ErrorReporter(() => server.log);
let shutdownPromise: Promise<void> | undefined;
function shutdown(): Promise<void> {
  shutdownPromise ??= (async () => {
    try {
      await server.close();
    } finally {
      try {
        await runtimes.close();
      } finally {
        owner.release(true);
        await Promise.all([
          database.pool.end().catch(errors.handle({ event: 'database_close_failed' })),
          database.storagePool.end().catch(errors.handle({ event: 'storage_close_failed' })),
        ]);
      }
    }
  })();
  return shutdownPromise;
}
process.on('uncaughtExceptionMonitor', (error) => {
  errors.report(error, { event: 'process_failed' });
});
owner.on('error', (error) => {
  errors.report(error, { event: 'runtime_owner_failed' });
  void shutdown().then(
    () => process.exit(1),
    (error) => {
      errors.report(error, { event: 'shutdown_failed' });
      process.exit(1);
    },
  );
});
database.pool.on('error', (error) => {
  errors.report(error, { event: 'database_connection_failed' });
});
database.storagePool.on('error', (error) => {
  errors.report(error, { event: 'storage_connection_failed' });
});
process.once('SIGTERM', () => {
  void shutdown().catch(
    errors.handle({ event: 'shutdown_failed' }, async () => {
      process.exitCode = 1;
    }),
  );
});
process.once('SIGINT', () => {
  void shutdown().catch(
    errors.handle({ event: 'shutdown_failed' }, async () => {
      process.exitCode = 1;
    }),
  );
});
try {
  await accounts.initialize();
  await runtimes.initialize(accounts.database);
  await server.listen({ host: config.HOST, port: config.PORT });
} catch (error) {
  errors.report(error, { event: 'startup_failed' });
  await shutdown().catch(errors.handle({ event: 'shutdown_failed' }));
  process.exitCode = 1;
}
