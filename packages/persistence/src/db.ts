import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema.js';
export function connectDatabase(url: string) {
  const pool = new pg.Pool({
    connectionString: url,
    max: 20,
    application_name: 'ai-workspace',
    connectionTimeoutMillis: 10_000,
  });
  const storagePool = new pg.Pool({
    connectionString: url,
    max: 12,
    application_name: 'ai-workspace-storage',
    connectionTimeoutMillis: 10_000,
  });
  return { pool, storagePool, db: drizzle(pool, { schema }) };
}
export type Database = ReturnType<typeof connectDatabase>;
