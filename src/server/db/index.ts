import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  gta6mapsPool?: Pool;
};

const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://gta6maps:gta6maps_dev@127.0.0.1:5434/gta6maps_db";

export const pool =
  globalForDb.gta6mapsPool ??
  new Pool({
    connectionString,
    max: 15,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 3_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.gta6mapsPool = pool;
}

export const db = drizzle(pool, { schema });

export async function pingPostgres(): Promise<{
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  const start = Date.now();
  try {
    await pool.query("SELECT 1");
    return { ok: true, latencyMs: Date.now() - start };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: error instanceof Error ? error.message : "Unknown Postgres error",
    };
  }
}
