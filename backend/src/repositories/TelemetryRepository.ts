import { sql } from "drizzle-orm";
import type {
  AnalyticsEventInput,
  ApiRequestLogInput,
  IAppDatabase,
  ITelemetryRepository,
} from "../domain/interfaces/index.js";
import {
  analyticsEvents,
  apiRequestLogs,
} from "../infrastructure/database/schema.js";

const PRUNE_BATCH_SIZE = 10_000;

/**
 * Bulk-insert PostgreSQL telemetry repository (zero N+1 queries).
 */
export class TelemetryRepository implements ITelemetryRepository {
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
    this.database = database;
  }

  public async insertEventsBatch(events: AnalyticsEventInput[]): Promise<number> {
    if (events.length === 0) return 0;
    const db = this.database.getDb();
    await db.insert(analyticsEvents).values(
      events.map((e) => ({
        sessionKey: e.sessionKey,
        userId: e.userId ?? null,
        eventType: e.eventType,
        categorySlug: e.categorySlug ?? null,
        regionSlug: e.regionSlug ?? null,
        pinSlug: e.pinSlug ?? null,
        routeId: e.routeId ?? null,
        durationMs: e.durationMs ?? null,
        x: e.x ?? null,
        y: e.y ?? null,
        countryCode: e.countryCode ?? null,
        city: e.city ?? null,
        geoLat: e.geoLat ?? null,
        geoLon: e.geoLon ?? null,
        deviceType: e.deviceType,
        language: e.language ?? null,
        pagePath: e.pagePath ?? null,
        metadata: e.metadata ?? {},
        createdAt: e.createdAt,
      }))
    );
    return events.length;
  }

  public async insertApiRequestLog(log: ApiRequestLogInput): Promise<void> {
    await this.insertApiRequestLogsBatch([log]);
  }

  public async insertApiRequestLogsBatch(logs: ApiRequestLogInput[]): Promise<void> {
    if (logs.length === 0) return;
    const db = this.database.getDb();
    await db.insert(apiRequestLogs).values(
      logs.map((log) => ({
        method: log.method,
        route: log.route,
        statusCode: log.statusCode,
        latencyMs: log.latencyMs,
        userId: log.userId ?? null,
        ip: log.ip ?? null,
        countryCode: log.countryCode ?? null,
        userAgentCategory: log.userAgentCategory ?? "human",
        botName: log.botName ?? null,
        createdAt: log.createdAt,
      }))
    );
  }

  public async pruneOldLogs(input: {
    analyticsCutoffMs: number;
    apiLogsCutoffMs: number;
  }): Promise<{ deletedAnalytics: number; deletedApiLogs: number }> {
    const db = this.database.getDb();
    let deletedAnalytics = 0;
    let deletedApiLogs = 0;

    while (true) {
      const res = await db.execute(
        sql`DELETE FROM analytics_events WHERE id IN (
          SELECT id FROM analytics_events WHERE created_at < ${input.analyticsCutoffMs} LIMIT ${PRUNE_BATCH_SIZE}
        )`
      );
      const count = Number((res as { rowCount?: number }).rowCount ?? 0);
      deletedAnalytics += count;
      if (count < PRUNE_BATCH_SIZE) break;
    }

    while (true) {
      const res = await db.execute(
        sql`DELETE FROM api_request_logs WHERE id IN (
          SELECT id FROM api_request_logs WHERE created_at < ${input.apiLogsCutoffMs} LIMIT ${PRUNE_BATCH_SIZE}
        )`
      );
      const count = Number((res as { rowCount?: number }).rowCount ?? 0);
      deletedApiLogs += count;
      if (count < PRUNE_BATCH_SIZE) break;
    }

    return { deletedAnalytics, deletedApiLogs };
  }
}
