import { Pool, types, type PoolClient, type QueryResultRow } from "pg";

// bigint ids/counts arrive as strings by default; they stay far below 2^53, so use numbers.
types.setTypeParser(types.builtins.INT8, (value) => Number(value));

const globalForPool = globalThis as unknown as { pgPool?: Pool };

export const pool =
  globalForPool.pgPool ??
  new Pool({
    // DATABASE_URL, or the standard PGHOST/PGUSER/PGPASSWORD/PGDATABASE variables when unset.
    connectionString: process.env.DATABASE_URL,
    max: 10,
  });
globalForPool.pgPool = pool;

export async function query<T extends QueryResultRow>(text: string, params: unknown[] = []) {
  return (await pool.query<T>(text, params)).rows;
}

export async function transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
