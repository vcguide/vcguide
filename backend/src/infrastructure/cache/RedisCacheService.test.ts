import { describe, expect, it, vi } from "vitest";

const { mockRedisClient } = vi.hoisted(() => ({
  mockRedisClient: {
    status: "ready",
    on: vi.fn(),
    connect: vi.fn(async () => {}),
    get: vi.fn(async () => null),
    set: vi.fn(async () => "OK"),
    del: vi.fn(async () => 1),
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
  it("evaluates atomic Lua rate limit script and blocks when limit exceeded", async () => {
    const cache = new RedisCacheService("redis://:secret@127.0.0.1:6379");

    mockRedisClient.status = "ready";
    mockRedisClient.eval.mockResolvedValueOnce([1, 60]);
    const first = await cache.checkRateLimit("login", "1.2.3.4", 2, 60);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    mockRedisClient.eval.mockResolvedValueOnce([3, 45]);
    const third = await cache.checkRateLimit("login", "1.2.3.4", 2, 60);
    expect(third.allowed).toBe(false);
    expect(third.remaining).toBe(0);
  });

  it("opens circuit breaker after 3 failures and fails open cleanly without throwing", async () => {
    const cache = new RedisCacheService("redis://:secret@127.0.0.1:6379");
    mockRedisClient.status = "ready";
    mockRedisClient.ping.mockRejectedValue(new Error("ECONNREFUSED"));

    expect(cache.isCircuitOpen()).toBe(false);
    await cache.ping();
    await cache.ping();
    expect(cache.isCircuitOpen()).toBe(false);
    await cache.ping();
    expect(cache.isCircuitOpen()).toBe(true);

    const rateRes = await cache.checkRateLimit("pins", "5.6.7.8", 10, 60);
    expect(rateRes.allowed).toBe(true);
  });
});
