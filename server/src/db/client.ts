import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';

/** Anything that can run a parameterised SQL query ($1, $2, ...). */
export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface Db extends Queryable {
  /** Runs several statements (no parameters), e.g. the schema. */
  exec(sql: string): Promise<void>;
  /** Runs [fn] in one transaction: all of it is saved, or none of it. */
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  readonly kind: 'postgres' | 'pglite';
}

/** Supabase (or any PostgreSQL) through a connection string. */
export function postgresDb(connectionString: string): Db {
  const pool = new pg.Pool({
    connectionString,
    max: 5,
    // Supabase requires TLS; local Postgres usually does not.
    ssl: /localhost|127\.0\.0\.1/.test(connectionString) ? false : { rejectUnauthorized: false },
  });
  return {
    kind: 'postgres',
    async query(sql, params = []) {
      return (await pool.query(sql, params)).rows;
    },
    async exec(sql) {
      await pool.query(sql);
    },
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn({ query: async (sql, params = []) => (await client.query(sql, params)).rows });
        await client.query('COMMIT');
        return result;
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

/** Embedded PostgreSQL (WASM) for local development and tests. [dataDir] undefined = in memory. */
export async function pgliteDb(dataDir?: string): Promise<Db> {
  const db = new PGlite(dataDir);
  await db.waitReady;
  return {
    kind: 'pglite',
    async query(sql, params = []) {
      return (await db.query(sql, params)).rows as never;
    },
    async exec(sql) {
      await db.exec(sql);
    },
    async tx(fn) {
      return db.transaction((t) => fn({ query: async (sql, params = []) => (await t.query(sql, params)).rows as never }));
    },
    close: () => db.close(),
  };
}
