import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";

let pool: pg.Pool | null = null;
let dbInstance: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDb(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl) throw new Error("DATABASE_URL ayarlı değil.");
  if (!dbInstance) {
    pool = new pg.Pool({ connectionString: databaseUrl, max: 8 });
    dbInstance = drizzle(pool, { schema });
  }
  return dbInstance;
}

export function getPool(databaseUrl = process.env.DATABASE_URL): pg.Pool {
  if (!pool) getDb(databaseUrl);
  return pool!;
}

export async function closeDb(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    dbInstance = null;
  }
}

export type Db = ReturnType<typeof getDb>;
