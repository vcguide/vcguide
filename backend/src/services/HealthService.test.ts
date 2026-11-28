import { describe, expect, it } from "vitest";
import { HealthService } from "./HealthService.js";

describe("HealthService", () => {
  it("returns ok when both Postgres and Redis are healthy, or degraded otherwise", async () => {
    const okService = new HealthService({
      checkDependencies: async () => ({
        postgres: { ok: true, latencyMs: 1 },
        redis: { ok: true, latencyMs: 1 },
      }),
    });
    const okReport = await okService.getHealthReport();
    expect(okReport.status).toBe("ok");

    const degradedService = new HealthService({
      checkDependencies: async () => ({
        postgres: { ok: true, latencyMs: 1 },
        redis: { ok: false, latencyMs: 5, error: "timeout" },
      }),
    });
    const degradedReport = await degradedService.getHealthReport();
    expect(degradedReport.status).toBe("degraded");
  });
});
