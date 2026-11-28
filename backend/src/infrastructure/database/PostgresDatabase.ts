import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.js";
import type {
  AppDatabase,
  HealthProbeResult,
  IAppDatabase,
} from "../../domain/interfaces/index.js";

export type { AppDatabase };

/**
 * POO wrapper around `pg.Pool` and Drizzle ORM enforcing single pool lifecycle,
 * atomic transactions, raw DDL execution, and non-throwing health probes.
 */
export class PostgresDatabase implements IAppDatabase {
  private readonly pool: Pool;
  private readonly db: AppDatabase;

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      max: 15,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 3_000,
      statement_timeout: 10_000,
    });
    this.pool.on("error", (err) => {
      console.error("[PostgresDatabase] Unexpected idle client error:", err.message);
    });
    this.db = drizzle(this.pool, { schema });
  }

  public getDb(): AppDatabase {
    return this.db;
  }

  public async queryRaw(sqlText: string): Promise<void> {
    await this.pool.query(sqlText);
  }

  public async queryRows<T = Record<string, unknown>>(
    sqlText: string,
    params?: unknown[]
  ): Promise<T[]> {
    const result = await this.pool.query(sqlText, params);
    return result.rows as T[];
  }

  public getPoolStats(): {
    totalCount: number;
    idleCount: number;
    waitingCount: number;
  } {
    return {
      totalCount: this.pool.totalCount,
      idleCount: this.pool.idleCount,
      waitingCount: this.pool.waitingCount,
    };
  }

  public async withTransaction<T>(fn: (tx: AppDatabase) => Promise<T>): Promise<T> {
    return this.db.transaction(async (tx) => fn(tx as unknown as AppDatabase));
  }

  public async ping(): Promise<HealthProbeResult> {
    const start = Date.now();
    try {
      await this.pool.query("SELECT 1");
      return { ok: true, latencyMs: Date.now() - start };
    } catch (error) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        error: error instanceof Error ? error.message : "Unknown Postgres error",
      };
    }
  }

  public async close(): Promise<void> {
    await this.pool.end();
  }
}
