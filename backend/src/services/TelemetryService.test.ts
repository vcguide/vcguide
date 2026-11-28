import { describe, expect, it } from "vitest";
import type {
  AnalyticsEventInput,
  ApiRequestLogInput,
  ITelemetryRepository,
} from "../domain/interfaces/index.js";
import { TelemetryService } from "./TelemetryService.js";

describe("TelemetryService", () => {
  it("normalizes telemetry batches, classifies devices, and flushes API request logs", async () => {
    const storedEvents: AnalyticsEventInput[] = [];
    const storedLogs: ApiRequestLogInput[] = [];
    let prunedCutoff: { analyticsCutoffMs: number; apiLogsCutoffMs: number } | null =
      null;

    const repo: ITelemetryRepository = {
      insertEventsBatch: async (events) => {
        storedEvents.push(...events);
        return events.length;
      },
      insertApiRequestLog: async (log) => {
        storedLogs.push(log);
      },
      insertApiRequestLogsBatch: async (logs) => {
        storedLogs.push(...logs);
      },
      pruneOldLogs: async (cutoffs) => {
        prunedCutoff = cutoffs;
        return { deletedAnalytics: 2, deletedApiLogs: 5 };
      },
    };

    const service = new TelemetryService(repo);
    expect(TelemetryService.classifyDevice("Mozilla/5.0 (iPhone)")).toBe("mobile");

    const res = await service.ingestEvents({
      sessionKey: "sess-abc",
      countryCode: "br",
      userAgent: "Mozilla/5.0 (Macintosh)",
      events: [
        {
          eventType: "pin_view",
          pinSlug: "gps-ammu-nation-1",
          durationMs: 120.7,
        },
      ],
    });
    expect(res.accepted).toBe(1);
    expect(storedEvents[0]?.countryCode).toBe("BR");
    expect(storedEvents[0]?.durationMs).toBe(121);
    expect(storedEvents[0]?.deviceType).toBe("desktop");

    service.recordApiRequestNonBlocking({
      method: "GET",
      route: "/v1/public/pins",
      statusCode: 200,
      latencyMs: 4,
      createdAt: Date.now(),
    });
    await service.flushApiRequestLogs();
    expect(storedLogs.length).toBe(1);

    const pruned = await service.pruneExpiredTelemetry();
    expect(pruned.deletedAnalytics).toBe(2);
    expect(prunedCutoff).not.toBeNull();
  });
});
