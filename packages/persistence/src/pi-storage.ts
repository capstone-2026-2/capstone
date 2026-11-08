import {
  MemoryStorage,
  type Id,
  type Seq,
  type StorageWrite,
  type CommitResult,
} from '@earendil-works/pi-durable';
import type { Context } from '@earendil-works/chord';
import type pg from 'pg';

/** PostgreSQL commit journal with Pi's reference materializer and validation. */
export class PostgresStorage extends MemoryStorage {
  onCommit?: () => void;
  beforeClose?: () => Promise<void>;
  private line: Promise<unknown> = Promise.resolve();
  private stopped = false;
  private failed = false;
  private constructor(
    private client: pg.PoolClient,
    private storeId: string,
  ) {
    super();
  }

  static async open(pool: pg.Pool, storeId: string): Promise<PostgresStorage> {
    const client = await pool.connect();
    try {
      const lock = await client.query<{ locked: boolean }>(
        'SELECT pg_try_advisory_lock(hashtextextended($1, 710014)) AS locked',
        [storeId],
      );
      if (!lock.rows[0]?.locked) throw new Error('Pi storage already has an owner');
      await client.query('INSERT INTO agent.stores(id) VALUES ($1) ON CONFLICT DO NOTHING', [
        storeId,
      ]);
      const storage = new PostgresStorage(client, storeId);
      const stream = await client.query<{ seq: string; writes: StorageWrite[] }>(
        'SELECT seq, writes FROM agent.commits WHERE store_id=$1 ORDER BY seq',
        [storeId],
      );
      for (const row of stream.rows)
        storage.prepareCommit(row.writes, Number(row.seq) as Seq).apply();
      client.on('error', () => {
        storage.failed = true;
      });
      return storage;
    } catch (error) {
      client.release(true);
      throw error;
    }
  }

  private serial<T>(work: () => Promise<T>): Promise<T> {
    if (this.stopped || this.failed)
      return Promise.reject(new Error('PostgreSQL storage is closed or failed'));
    const result = this.line.then(() => {
      if (this.failed) throw new Error('PostgreSQL storage failed');
      return work();
    });
    this.line = result.catch(() => {
      this.failed = true;
    });
    return result;
  }

  override mintId<I extends Id<string>>(): Promise<I> {
    return this.serial(async () => {
      const result = await this.client.query<{ id: string }>(
        'UPDATE agent.stores SET next_id=next_id+1 WHERE id=$1 RETURNING next_id-1 AS id',
        [this.storeId],
      );
      const id = Number(result.rows[0]?.id);
      if (!Number.isSafeInteger(id)) throw new Error('Pi ID range exhausted');
      return id as I;
    });
  }

  override commit(
    batches: readonly (readonly StorageWrite[])[],
    receive: (index: number, seq: Seq) => void,
    _context: Context,
  ): Promise<CommitResult> {
    return this.serial(async () => {
      let stored = 0;
      for (const writes of batches) {
        let prepared;
        try {
          prepared = this.prepareCommit(writes);
        } catch (error) {
          return { stored, refused: error };
        }
        try {
          await this.client.query('BEGIN');
          await this.client.query(
            'INSERT INTO agent.commits(store_id,seq,writes) VALUES ($1,$2,$3::jsonb)',
            [this.storeId, prepared.seq, JSON.stringify(prepared.writes)],
          );
          // Explicit imported IDs must also advance the allocator.
          await this.client.query(
            'UPDATE agent.stores SET next_id=GREATEST(next_id,$2) WHERE id=$1',
            [this.storeId, this.highestId(prepared.writes) + 1],
          );
          await this.client.query('COMMIT');
        } catch (error) {
          this.failed = true;
          await this.client.query('ROLLBACK').catch(() => undefined);
          throw error;
        }
        prepared.apply();
        receive(stored++, prepared.seq);
        this.onCommit?.();
      }
      return { stored };
    });
  }

  private highestId(writes: readonly StorageWrite[]): number {
    let max = 1;
    for (const write of writes) {
      if ('value' in write) max = Math.max(max, write.value.id);
      if (
        'record' in write &&
        typeof write.record === 'object' &&
        write.record &&
        'id' in write.record &&
        typeof write.record.id === 'number'
      )
        max = Math.max(max, write.record.id);
      if ('id' in write && typeof write.id === 'number') max = Math.max(max, write.id);
    }
    return max;
  }

  override async close(context: Context): Promise<void> {
    if (this.stopped) return;
    this.stopped = true;
    try {
      await this.line;
      await this.beforeClose?.();
      await super.close(context);
    } finally {
      try {
        await this.client.query('SELECT pg_advisory_unlock(hashtextextended($1,710014))', [
          this.storeId,
        ]);
      } catch {
        this.failed = true;
      } finally {
        this.client.release(this.failed);
      }
    }
  }
}
