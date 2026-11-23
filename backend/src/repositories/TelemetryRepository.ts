import type {
  AnalyticsEventInput,
  ApiRequestLogInput,
  ITelemetryRepository,
} from "../domain/interfaces/index.js";
import type { PostgresDatabase } from "../infrastructure/database/PostgresDatabase.js";
import {
  analyticsEvents,
  apiRequestLogs,
} from "../infrastructure/database/schema.js";

/**
 * Bulk-insert PostgreSQL telemetry repository (zero N+1 queries).
 */
export class TelemetryRepository implements ITelemetryRepository {
  private readonly database: PostgresDatabase;

  constructor(database: PostgresDatabase) {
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
    const db = this.database.getDb();
    await db.insert(apiRequestLogs).values({
      method: log.method,
      route: log.route,
      statusCode: log.statusCode,
      latencyMs: log.latencyMs,
      userId: log.userId ?? null,
      ip: log.ip ?? null,
      countryCode: log.countryCode ?? null,
      createdAt: log.createdAt,
    });
  }
}
