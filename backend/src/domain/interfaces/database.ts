import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "../../infrastructure/database/schema.js";

export type AppDatabase = NodePgDatabase<typeof schema>;

export interface HealthProbeResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export interface IDatabaseClient {
  ping(): Promise<HealthProbeResult>;
  queryRaw(sqlText: string): Promise<void>;
  close(): Promise<void>;
}

export interface IAppDatabase extends IDatabaseClient {
  getDb(): AppDatabase;
  queryRows<T = Record<string, unknown>>(
    sqlText: string,
    params?: unknown[]
  ): Promise<T[]>;
  getPoolStats(): {
    totalCount: number;
    idleCount: number;
    waitingCount: number;
  };
  withTransaction<T>(fn: (tx: AppDatabase) => Promise<T>): Promise<T>;
}
