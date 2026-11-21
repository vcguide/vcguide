import { describe, expect, it, vi } from "vitest";
import { GET } from "./route";

vi.mock("@/server/db", () => ({
  pingPostgres: vi.fn(async () => ({ ok: true, latencyMs: 2 })),
}));

vi.mock("@/server/cache/redis", () => ({
  pingRedis: vi.fn(async () => ({ ok: true, latencyMs: 1 })),
}));

describe("GET /api/health", () => {
  it("returns ok payload when dependencies are healthy", async () => {
    const response = await GET(new Request("http://localhost:3400/api/health"));
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("gta6maps");
    expect(typeof body.timestamp).toBe("number");
    expect(body.checks.postgres.ok).toBe(true);
    expect(body.checks.redis.ok).toBe(true);
  });

  it("returns 503 in strict mode when a dependency fails", async () => {
    const { pingRedis } = await import("@/server/cache/redis");
    vi.mocked(pingRedis).mockResolvedValueOnce({
      ok: false,
      latencyMs: 5,
      error: "Connection refused",
    });

    const response = await GET(
      new Request("http://localhost:3400/api/health?strict=1")
    );
    expect(response.status).toBe(503);

    const body = await response.json();
    expect(body.status).toBe("degraded");
    expect(body.checks.redis.ok).toBe(false);
  });
});
