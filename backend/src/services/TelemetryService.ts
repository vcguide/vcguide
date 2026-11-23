import type {
  AnalyticsEventInput,
  ApiRequestLogInput,
  ITelemetryRepository,
} from "../domain/interfaces/index.js";

export interface IncomingTelemetryEvent {
  eventType: string;
  categorySlug?: string | null;
  regionSlug?: string | null;
  pinSlug?: string | null;
  routeId?: string | null;
  durationMs?: number | null;
  x?: number | null;
  y?: number | null;
  language?: string | null;
  pagePath?: string | null;
  metadata?: Record<string, unknown>;
  createdAt?: number;
}

export class TelemetryService {
  private readonly repo: ITelemetryRepository;

  constructor(repo: ITelemetryRepository) {
    this.repo = repo;
  }

  public static classifyDevice(userAgent?: string): "mobile" | "tablet" | "desktop" {
    const ua = (userAgent ?? "").toLowerCase();
    if (/ipad|tablet|playbook|silk/.test(ua)) return "tablet";
    if (/mobile|iphone|ipod|android|blackberry|opera mini/.test(ua)) {
      return "mobile";
    }
    return "desktop";
  }

  public async ingestEvents(input: {
    sessionKey: string;
    userId?: number | null;
    countryCode?: string | null;
    city?: string | null;
    geoLat?: number | null;
    geoLon?: number | null;
    userAgent?: string;
    events: IncomingTelemetryEvent[];
  }): Promise<{ accepted: number }> {
    const now = Date.now();
    const deviceType = TelemetryService.classifyDevice(input.userAgent);
    const normalized: AnalyticsEventInput[] = input.events.slice(0, 50).map((e) => ({
      sessionKey: input.sessionKey.slice(0, 64),
      userId: input.userId ?? null,
      eventType: e.eventType.slice(0, 64),
      categorySlug: e.categorySlug ? e.categorySlug.slice(0, 120) : null,
      regionSlug: e.regionSlug ? e.regionSlug.slice(0, 120) : null,
      pinSlug: e.pinSlug ? e.pinSlug.slice(0, 180) : null,
      routeId: e.routeId ? e.routeId.slice(0, 64) : null,
      durationMs:
        typeof e.durationMs === "number" && Number.isFinite(e.durationMs)
          ? Math.max(0, Math.round(e.durationMs))
          : null,
      x: typeof e.x === "number" && Number.isFinite(e.x) ? e.x : null,
      y: typeof e.y === "number" && Number.isFinite(e.y) ? e.y : null,
      countryCode: input.countryCode ? input.countryCode.slice(0, 8).toUpperCase() : null,
      city: input.city ? input.city.slice(0, 100) : null,
      geoLat: typeof input.geoLat === "number" && Number.isFinite(input.geoLat) ? input.geoLat : null,
      geoLon: typeof input.geoLon === "number" && Number.isFinite(input.geoLon) ? input.geoLon : null,
      deviceType,
      language: e.language ? e.language.slice(0, 16) : null,
      pagePath: e.pagePath ? e.pagePath.slice(0, 255) : null,
      metadata: e.metadata ?? {},
      createdAt:
        typeof e.createdAt === "number" && e.createdAt > 1_700_000_000_000
          ? e.createdAt
          : now,
    }));

    const accepted = await this.repo.insertEventsBatch(normalized);
    return { accepted };
  }

  public recordApiRequestNonBlocking(log: ApiRequestLogInput): void {
    void this.repo.insertApiRequestLog(log).catch(() => {
      /* Never block or fail API responses due to telemetry storage issues */
    });
  }

  public async pruneExpiredTelemetry(): Promise<{
    deletedAnalytics: number;
    deletedApiLogs: number;
  }> {
    if (!this.repo.pruneOldLogs) {
      return { deletedAnalytics: 0, deletedApiLogs: 0 };
    }
    const now = Date.now();
    const DAY_MS = 24 * 60 * 60 * 1000;
    return this.repo.pruneOldLogs({
      analyticsCutoffMs: now - 90 * DAY_MS,
      apiLogsCutoffMs: now - 30 * DAY_MS,
    });
  }
}
