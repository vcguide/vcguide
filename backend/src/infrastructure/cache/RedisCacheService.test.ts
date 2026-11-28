import { afterEach, describe, expect, it, vi } from "vitest";

const { mockRedisClient } = vi.hoisted(() => ({
  mockRedisClient: {
    status: "ready",
    on: vi.fn(),
    once: vi.fn(),
    off: vi.fn(),
    connect: vi.fn(async () => {}),
    get: vi.fn(async () => null as string | null),
    set: vi.fn(async () => "OK"),
    del: vi.fn(async () => 1),
    scan: vi.fn(async () => ["0", [] as string[]]),
    pipeline: vi.fn(() => ({
      unlink: vi.fn(),
      del: vi.fn(),
      exec: vi.fn(async () => [[null, 0]]),
    })),
    eval: vi.fn(async () => [1, 60]),
    ping: vi.fn(async () => "PONG"),
    quit: vi.fn(async () => "OK"),
    disconnect: vi.fn(),
  },
}));

vi.mock("ioredis", () => ({
  Redis: vi.fn(function MockRedis() {
    return mockRedisClient;
  }),
}));

import { RedisCacheService } from "./RedisCacheService.js";

describe("RedisCacheService (Atomic Lua rate limit & circuit breaker)", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    mockRedisClient.status = "ready";
    mockRedisClient.get.mockResolvedValue(null);
    mockRedisClient.ping.mockResolvedValue("PONG");
  });

  it("evaluates atomic Lua rate limit script and blocks when limit exceeded", async () => {
    const cache = new RedisCacheService("redis://:secret@127.0.0.1:6379");

    mockRedisClient.eval.mockResolvedValueOnce([1, 60]);
    const first = await cache.checkRateLimit("login", "1.2.3.4", 2, 60);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    mockRedisClient.eval.mockResolvedValueOnce([3, 45]);
    const third = await cache.checkRateLimit("login", "1.2.3.4", 2, 60);
    expect(third.allowed).toBe(false);
    expect(third.remaining).toBe(0);
  });

  it("opens circuit breaker after 3 failures, transitions through HALF_OPEN, and uses local auth fallback", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-28T12:00:00Z"));

    const cache = new RedisCacheService("redis://:secret@127.0.0.1:6379");
    mockRedisClient.ping.mockRejectedValue(new Error("ECONNREFUSED"));

    expect(cache.isCircuitOpen()).toBe(false);
    await cache.ping();
    await cache.ping();
    expect(cache.isCircuitOpen()).toBe(false);
    await cache.ping();
    expect(cache.isCircuitOpen()).toBe(true);

    /* Non-auth scopes fail open */
    const rateRes = await cache.checkRateLimit("pins", "5.6.7.8", 10, 60);
    expect(rateRes.allowed).toBe(true);

    /* Auth scopes enforce local fallback limiter while breaker is open */
    const a1 = await cache.checkRateLimit("auth_login_ip", "5.6.7.8", 2, 60);
    const a2 = await cache.checkRateLimit("auth_login_ip", "5.6.7.8", 2, 60);
    const a3 = await cache.checkRateLimit("auth_login_ip", "5.6.7.8", 2, 60);
    expect(a1.allowed).toBe(true);
    expect(a2.allowed).toBe(true);
    expect(a3.allowed).toBe(false);

    /* After cooldown, single probe transitions HALF_OPEN -> CLOSED when healthy */
    vi.advanceTimersByTime(15_001);
    mockRedisClient.ping.mockResolvedValueOnce("PONG");
    const probe = await cache.ping();
    expect(probe.ok).toBe(true);
    expect(cache.isCircuitOpen()).toBe(false);
  });

  it("does not trip circuit breaker on malformed JSON and ignores non-positive TTLs", async () => {
    const cache = new RedisCacheService("redis://:secret@127.0.0.1:6379");
    mockRedisClient.get.mockResolvedValue("{invalid-json");

    expect(await cache.getJson("gta6maps:broken")).toBeNull();
    expect(await cache.getJson("gta6maps:broken")).toBeNull();
    expect(await cache.getJson("gta6maps:broken")).toBeNull();
    expect(cache.isCircuitOpen()).toBe(false);
    expect(mockRedisClient.del).toHaveBeenCalledWith("gta6maps:broken");

    await cache.setJson("gta6maps:zero", { ok: true }, 0);
    await cache.setJson("gta6maps:neg", { ok: true }, -5);
    expect(mockRedisClient.set).not.toHaveBeenCalled();
  });

  it("rejects deleteByPrefix outside gta6maps: namespace and uses UNLINK pipeline inside namespace", async () => {
    const cache = new RedisCacheService("redis://:secret@127.0.0.1:6379");

    expect(await cache.deleteByPrefix("")).toBe(0);
    expect(await cache.deleteByPrefix("pins:")).toBe(0);
    expect(mockRedisClient.scan).not.toHaveBeenCalled();

    const unlinkMock = vi.fn();
    mockRedisClient.scan.mockResolvedValueOnce([
      "0",
      ["gta6maps:pins:published:v5", "gta6maps:pin:a"],
    ]);
    mockRedisClient.pipeline.mockReturnValueOnce({
      unlink: unlinkMock,
      del: vi.fn(),
      exec: vi.fn(async () => [[null, 2]]),
    });

    const deleted = await cache.deleteByPrefix("gta6maps:pin");
    expect(deleted).toBe(2);
    expect(unlinkMock).toHaveBeenCalledWith(
      "gta6maps:pins:published:v5",
      "gta6maps:pin:a"
    );
  });
});
