import path from "node:path";
import { describe, expect, it } from "vitest";
import { EnvConfig } from "./config/EnvConfig.js";
import { FastifyAppBuilder } from "./app.js";
import type {
  ICacheService,
  IDatabaseClient,
  ITokenVerifier,
} from "./domain/interfaces/index.js";

function createFakeInfra(opts: { dbOk?: boolean; redisOk?: boolean } = {}) {
  const memoryCache = new Map<string, string>();
  const dbOk = opts.dbOk ?? true;
  const redisOk = opts.redisOk ?? true;

  const database: IDatabaseClient = {
    ping: async () =>
      dbOk
        ? { ok: true, latencyMs: 1 }
        : { ok: false, latencyMs: 2, error: "DB offline" },
    close: async () => {},
  };

  const cache: ICacheService = {
    key: (...parts) => `gta6maps:${parts.join(":")}`,
    isCircuitOpen: () => false,
    getJson: async <T>(k: string) => {
      const v = memoryCache.get(k);
      return v ? (JSON.parse(v) as T) : null;
    },
    setJson: async (k, val) => {
      memoryCache.set(k, JSON.stringify(val));
    },
    del: async (k) => {
      memoryCache.delete(k);
    },
    deleteByPrefix: async () => 0,
    checkRateLimit: async (_s, _id, limit) => ({
      allowed: true,
      remaining: limit - 1,
      resetAtEpochMs: Date.now() + 60_000,
    }),
    ping: async () =>
      redisOk
        ? { ok: true, latencyMs: 1 }
        : { ok: false, latencyMs: 2, error: "Redis offline" },
    close: async () => {},
  };

  return { database, cache };
}

describe("FastifyAppBuilder REST API", () => {
  const env = new EnvConfig({
    NODE_ENV: "test",
    CONFIG_DIR: path.resolve(import.meta.dirname, "../../config"),
  });

  it("serves /v1/public/health, /v1/public/status, /v1/public/config, /v1/public/enums, and /v1/public/assets", async () => {
    const { database, cache } = createFakeInfra();
    const { app } = await new FastifyAppBuilder({ env, database, cache }).build();

    const healthRes = await app.inject({ method: "GET", url: "/v1/public/health" });
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.json().status).toBe("ok");

    const statusRes = await app.inject({ method: "GET", url: "/v1/public/status" });
    expect(statusRes.statusCode).toBe(200);
    expect(statusRes.json().brand).toBe("GTA6Maps Brasil");

    const configRes = await app.inject({ method: "GET", url: "/v1/public/config" });
    expect(configRes.statusCode).toBe(200);
    expect(configRes.json().regions.regions.length).toBeGreaterThanOrEqual(5);
    expect(configRes.json().categories.categories.length).toBeGreaterThanOrEqual(10);

    const enumsRes = await app.inject({ method: "GET", url: "/v1/public/enums" });
    expect(enumsRes.statusCode).toBe(200);
    expect(enumsRes.json().enums.pin_status).toBeDefined();

    const assetsRes = await app.inject({ method: "GET", url: "/v1/public/assets" });
    expect(assetsRes.statusCode).toBe(200);
    expect(assetsRes.json().icons["weapon-shop"]).toBeDefined();

    await app.close();
  });

  it("returns 503 on /v1/public/health?strict=1 when dependency is degraded", async () => {
    const { database, cache } = createFakeInfra({ redisOk: false });
    const { app } = await new FastifyAppBuilder({ env, database, cache }).build();

    const res = await app.inject({
      method: "GET",
      url: "/v1/public/health?strict=1",
    });
    expect(res.statusCode).toBe(503);
    expect(res.json().status).toBe("degraded");
    expect(res.json().checks.redis.ok).toBe(false);

    await app.close();
  });

  it("enforces AuthGuard with RFC 9457 Problem Details on private /v1/me route", async () => {
    const { database, cache } = createFakeInfra();
    const tokenVerifier: ITokenVerifier = {
      verifyRequest: async (authHeader) =>
        authHeader === "Bearer valid-token"
          ? { id: "user_1", role: "user", name: "Lucas" }
          : null,
    };

    const { app } = await new FastifyAppBuilder({
      env,
      database,
      cache,
      tokenVerifier,
    }).build();

    const unauthRes = await app.inject({ method: "GET", url: "/v1/me" });
    expect(unauthRes.statusCode).toBe(401);
    expect(unauthRes.headers["content-type"]).toContain("application/problem+json");
    expect(unauthRes.json().code).toBe("UNAUTHORIZED");

    const authRes = await app.inject({
      method: "GET",
      url: "/v1/me",
      headers: { authorization: "Bearer valid-token" },
    });
    expect(authRes.statusCode).toBe(200);
    expect(authRes.json().user.id).toBe("user_1");

    await app.close();
  });
});
