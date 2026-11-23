import { desc, eq, ilike, or, sql } from "drizzle-orm";
import type { PostgresDatabase } from "../infrastructure/database/PostgresDatabase.js";
import {
  analyticsEvents,
  logErrors,
  pins,
  pinSubmissions,
  pinTips,
  roles,
  users,
  usersSessions,
} from "../infrastructure/database/schema.js";

export interface AdminOverviewCounts {
  usersCount: number;
  activeSessionsCount: number;
  publishedPinsCount: number;
  pendingSubmissionsCount: number;
  openErrorsCount: number;
  tipsCount: number;
  analyticsEvents24h: number;
}

export interface AdminDbTableStat {
  tableName: string;
  liveRows: number;
  deadRows: number;
  totalBytes: number;
  totalPretty: string;
}

export interface AdminDatabaseDiagnostics {
  databaseName: string;
  databaseSizeBytes: number;
  databaseSizePretty: string;
  postgresVersion: string;
  activeConnections: number;
  idleConnections: number;
  pool: {
    totalCount: number;
    idleCount: number;
    waitingCount: number;
  };
  tables: AdminDbTableStat[];
}

export interface AdminErrorLogItem {
  id: number;
  incidentId: string;
  userId: number | null;
  username: string | null;
  message: string;
  code: string;
  statusCode: number;
  errorTrace: string | null;
  contextData: Record<string, unknown> | null;
  timestamp: number;
  status: string;
}

export interface AdminUserItem {
  id: number;
  username: string;
  displayName: string | null;
  email: string;
  status: string;
  plan: string;
  roleCode: string;
  roleNamePt: string;
  roleColorHex: string;
  lastIp: string;
  lastLogin: number | null;
  registeredAt: number;
}

export class AdminOpsRepository {
  private readonly database: PostgresDatabase;

  constructor(database: PostgresDatabase) {
    this.database = database;
  }

  public async getOverviewCounts(): Promise<AdminOverviewCounts> {
    const db = this.database.getDb();
    const now = Date.now();
    const since24h = now - 24 * 60 * 60 * 1000;

    const [
      [uRow],
      [sRow],
      [pRow],
      [subRow],
      [errRow],
      [tipRow],
      [evRow],
    ] = await Promise.all([
      db.select({ c: sql<number>`COUNT(*)::int` }).from(users),
      db
        .select({ c: sql<number>`COUNT(*)::int` })
        .from(usersSessions)
        .where(
          sql`${usersSessions.status} = 'active' AND ${usersSessions.expiresAt} > ${now}`
        ),
      db
        .select({ c: sql<number>`COUNT(*)::int` })
        .from(pins)
        .where(eq(pins.status, "published")),
      db
        .select({ c: sql<number>`COUNT(*)::int` })
        .from(pinSubmissions)
        .where(eq(pinSubmissions.status, "pending")),
      db
        .select({ c: sql<number>`COUNT(*)::int` })
        .from(logErrors)
        .where(eq(logErrors.status, "OPEN")),
      db.select({ c: sql<number>`COUNT(*)::int` }).from(pinTips),
      db
        .select({ c: sql<number>`COUNT(*)::int` })
        .from(analyticsEvents)
        .where(sql`${analyticsEvents.createdAt} >= ${since24h}`),
    ]);

    return {
      usersCount: Number(uRow?.c ?? 0),
      activeSessionsCount: Number(sRow?.c ?? 0),
      publishedPinsCount: Number(pRow?.c ?? 0),
      pendingSubmissionsCount: Number(subRow?.c ?? 0),
      openErrorsCount: Number(errRow?.c ?? 0),
      tipsCount: Number(tipRow?.c ?? 0),
      analyticsEvents24h: Number(evRow?.c ?? 0),
    };
  }

  public async getDatabaseDiagnostics(): Promise<AdminDatabaseDiagnostics> {
    const [dbMetaRows, connRows, tableRows] = await Promise.all([
      this.database.queryRows<{
        db_name: string;
        size_bytes: string;
        size_pretty: string;
        pg_version: string;
      }>(`
        SELECT
          current_database() AS db_name,
          pg_database_size(current_database())::text AS size_bytes,
          pg_size_pretty(pg_database_size(current_database())) AS size_pretty,
          split_part(version(), ' ', 2) AS pg_version
      `),
      this.database.queryRows<{ state: string | null; count: string }>(`
        SELECT state, COUNT(*)::text AS count
        FROM pg_stat_activity
        WHERE datname = current_database()
        GROUP BY state
      `),
      this.database.queryRows<{
        table_name: string;
        live_rows: string;
        dead_rows: string;
        total_bytes: string;
        total_pretty: string;
      }>(`
        SELECT
          relname AS table_name,
          n_live_tup::text AS live_rows,
          n_dead_tup::text AS dead_rows,
          pg_total_relation_size(relid)::text AS total_bytes,
          pg_size_pretty(pg_total_relation_size(relid)) AS total_pretty
        FROM pg_stat_user_tables
        ORDER BY pg_total_relation_size(relid) DESC
      `),
    ]);

    const meta = dbMetaRows[0];
    let activeConnections = 0;
    let idleConnections = 0;
    for (const row of connRows) {
      const n = Number(row.count ?? 0);
      if (row.state === "active") activeConnections += n;
      else idleConnections += n;
    }

    return {
      databaseName: meta?.db_name ?? "gta6maps",
      databaseSizeBytes: Number(meta?.size_bytes ?? 0),
      databaseSizePretty: meta?.size_pretty ?? "0 bytes",
      postgresVersion: meta?.pg_version ?? "16",
      activeConnections,
      idleConnections,
      pool: this.database.getPoolStats(),
      tables: tableRows.map((t) => ({
        tableName: t.table_name,
        liveRows: Number(t.live_rows ?? 0),
        deadRows: Number(t.dead_rows ?? 0),
        totalBytes: Number(t.total_bytes ?? 0),
        totalPretty: t.total_pretty,
      })),
    };
  }

  public async listErrorLogs(
    status?: string,
    limit = 60
  ): Promise<AdminErrorLogItem[]> {
    const db = this.database.getDb();
    const base = db
      .select({
        id: logErrors.id,
        incidentId: logErrors.incidentId,
        userId: logErrors.userId,
        username: users.username,
        message: logErrors.message,
        code: logErrors.code,
        statusCode: logErrors.statusCode,
        errorTrace: logErrors.errorTrace,
        contextData: logErrors.contextData,
        timestamp: logErrors.timestamp,
        status: logErrors.status,
      })
      .from(logErrors)
      .leftJoin(users, eq(logErrors.userId, users.id));

    const rows =
      status && status !== "ALL"
        ? await base
            .where(eq(logErrors.status, status))
            .orderBy(desc(logErrors.timestamp))
            .limit(limit)
        : await base.orderBy(desc(logErrors.timestamp)).limit(limit);

    return rows;
  }

  public async resolveErrorLog(id: number): Promise<boolean> {
    const updated = await this.database
      .getDb()
      .update(logErrors)
      .set({ status: "RESOLVED" })
      .where(eq(logErrors.id, id))
      .returning({ id: logErrors.id });
    return updated.length > 0;
  }

  public async listUsers(query?: string, limit = 50): Promise<AdminUserItem[]> {
    const db = this.database.getDb();
    const q = query?.trim();

    const base = db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        email: users.email,
        status: users.status,
        plan: users.plan,
        roleCode: roles.code,
        roleNamePt: roles.namePt,
        roleColorHex: roles.colorHex,
        lastIp: users.lastIp,
        lastLogin: users.lastLogin,
        registeredAt: users.registeredAt,
      })
      .from(users)
      .leftJoin(roles, eq(users.roleId, roles.id));

    const rows = q
      ? await base
          .where(
            or(
              ilike(users.username, `%${q}%`),
              ilike(users.email, `%${q}%`),
              ilike(users.displayName, `%${q}%`)
            )
          )
          .orderBy(desc(users.createdAt))
          .limit(limit)
      : await base.orderBy(desc(users.createdAt)).limit(limit);

    return rows.map((r) => ({
      ...r,
      roleCode: r.roleCode ?? "member",
      roleNamePt: r.roleNamePt ?? "Membro",
      roleColorHex: r.roleColorHex ?? "#94a3b8",
    }));
  }
}
