import path from "node:path";
import { describe, expect, it } from "vitest";
import { EnvConfig } from "./config/EnvConfig.js";
import { FastifyAppBuilder } from "./app.js";
import { createInMemoryAuthDeps } from "./services/AuthService.test.js";
import type { IDatabaseClient } from "./domain/interfaces/index.js";

describe("FastifyAppBuilder REST API (Users, Sessions, Roles, Translates, RFC 9457)", () => {
  const env = new EnvConfig({
    NODE_ENV: "test",
    AUTO_MIGRATE: "false",
    CONFIG_DIR: path.resolve(import.meta.dirname, "../../config"),
    JWT_SECRET: "vitest_super_secret_key_32_characters_long",
  });

  function createFakeDb(ok = true): IDatabaseClient {
    return {
      ping: async () =>
        ok
          ? { ok: true, latencyMs: 1 }
          : { ok: false, latencyMs: 2, error: "DB offline" },
      queryRaw: async () => {},
      close: async () => {},
    };
  }

  it("serves public config, enums, assets and JSON-only translations", async () => {
    const deps = createInMemoryAuthDeps();
    const { app } = await new FastifyAppBuilder({
      env,
      database: createFakeDb(true),
      cache: deps.cache,
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
    }).build();

    const healthRes = await app.inject({ method: "GET", url: "/v1/public/health" });
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.json().status).toBe("ok");

    const statusRes = await app.inject({ method: "GET", url: "/v1/public/status" });
    expect(statusRes.statusCode).toBe(200);
    expect(statusRes.json().languages).toContain("pt-BR");
    expect(statusRes.json().languages).toContain("en-US");

    const trListRes = await app.inject({
      method: "GET",
      url: "/v1/public/translations",
    });
    expect(trListRes.statusCode).toBe(200);
    expect(trListRes.json().languages).toContain("pt-BR");

    const trEnRes = await app.inject({
      method: "GET",
      url: "/v1/public/translations/en-US",
    });
    expect(trEnRes.statusCode).toBe(200);
    expect(trEnRes.json().messages["auth.logout.success"]).toBe(
      "Session closed securely."
    );

    const assetsRes = await app.inject({ method: "GET", url: "/v1/public/assets" });
    expect(assetsRes.statusCode).toBe(200);
    expect(assetsRes.json().icons["weapon-shop"]).toBeDefined();

    await app.close();
  });

  it("supports register -> login -> /v1/me -> RBAC 403 -> logout & localized RFC 9457", async () => {
    const deps = createInMemoryAuthDeps();
    const { app } = await new FastifyAppBuilder({
      env,
      database: createFakeDb(true),
      cache: deps.cache,
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
    }).build();

    /* 1. Unauthenticated /v1/me returns localized RFC 9457 401 */
    const unauthEn = await app.inject({
      method: "GET",
      url: "/v1/me",
      headers: { "x-language": "en-US" },
    });
    expect(unauthEn.statusCode).toBe(401);
    expect(unauthEn.headers["content-type"]).toContain("application/problem+json");
    expect(unauthEn.json().title).toBe("Unauthorized");
    expect(unauthEn.json().incidentId).toBeDefined();

    /* 2. Register user with numeric ID=1, required email & unique @handle */
    const regRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/register",
      payload: {
        username: "@VicePlayer",
        email: "player@gta6maps.com.br",
        password: "Password123!",
      },
    });
    expect(regRes.statusCode).toBe(201);
    expect(regRes.json().ok).toBe(true);
    expect(regRes.json().data.user.id).toBe(1);
    expect(regRes.json().data.user.username).toBe("VicePlayer");

    /* 3. Login via email */
    const loginRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/login",
      payload: {
        login: "player@gta6maps.com.br",
        password: "Password123!",
      },
    });
    expect(loginRes.statusCode).toBe(200);
    const token = loginRes.json().data.token as string;
    expect(token).toBeTruthy();

    /* 4. Access private /v1/me */
    const meRes = await app.inject({
      method: "GET",
      url: "/v1/me",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json().data.user.username).toBe("VicePlayer");
    expect(meRes.json().data.user.lastLogin).toBeTypeOf("number");

    /* 5. Member accessing /v1/admin/roles gets 403 Forbidden RFC 9457 */
    const adminForbidden = await app.inject({
      method: "GET",
      url: "/v1/admin/roles",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(adminForbidden.statusCode).toBe(403);
    expect(adminForbidden.json().code).toBe("FORBIDDEN");

    /* 6. Logout revokes session so subsequent /v1/me returns 401 */
    const logoutRes = await app.inject({
      method: "POST",
      url: "/v1/auth/logout",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(logoutRes.statusCode).toBe(200);

    const meAfterLogout = await app.inject({
      method: "GET",
      url: "/v1/me",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(meAfterLogout.statusCode).toBe(401);

    await app.close();
  });

  it("returns 503 on /v1/public/health?strict=1 when DB is degraded", async () => {
    const deps = createInMemoryAuthDeps();
    const { app } = await new FastifyAppBuilder({
      env,
      database: createFakeDb(false),
      cache: deps.cache,
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
    }).build();

    const res = await app.inject({
      method: "GET",
      url: "/v1/public/health?strict=1",
    });
    expect(res.statusCode).toBe(503);
    expect(res.json().status).toBe("degraded");

    await app.close();
  });
});
