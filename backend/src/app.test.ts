import path from "node:path";
import { describe, expect, it } from "vitest";
import { EnvConfig } from "./config/EnvConfig.js";
import { FastifyAppBuilder } from "./app.js";
import { createInMemoryAuthDeps } from "./services/AuthService.test.js";
import { createInMemoryMapDeps } from "./services/ChecklistService.test.js";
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
      queryRaw: async () => { },
      close: async () => { },
    };
  }

  it("serves public config, enums, assets and JSON-only translations", async () => {
    const deps = createInMemoryAuthDeps();
    const mapDeps = createInMemoryMapDeps(env.values.CONFIG_DIR);
    const { app } = await new FastifyAppBuilder({
      env,
      database: createFakeDb(true),
      cache: deps.cache,
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
      pinRepo: mapDeps.pinRepo,
      checklistRepo: mapDeps.checklistRepo,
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
    const mapDeps = createInMemoryMapDeps(env.values.CONFIG_DIR);
    const { app } = await new FastifyAppBuilder({
      env,
      database: createFakeDb(true),
      cache: deps.cache,
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
      pinRepo: mapDeps.pinRepo,
      checklistRepo: mapDeps.checklistRepo,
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
    const mapDeps = createInMemoryMapDeps(env.values.CONFIG_DIR);
    const { app } = await new FastifyAppBuilder({
      env,
      database: createFakeDb(false),
      cache: deps.cache,
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
      pinRepo: mapDeps.pinRepo,
      checklistRepo: mapDeps.checklistRepo,
    }).build();

    const res = await app.inject({
      method: "GET",
      url: "/v1/public/health?strict=1",
    });
    expect(res.statusCode).toBe(503);
    expect(res.json().status).toBe("degraded");

    await app.close();
  });

  it("serves public Leonida pins catalog and authenticated checklist cloud sync", async () => {
    const deps = createInMemoryAuthDeps();
    const mapDeps = createInMemoryMapDeps(env.values.CONFIG_DIR);
    const { app } = await new FastifyAppBuilder({
      env,
      database: createFakeDb(true),
      cache: deps.cache,
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
      pinRepo: mapDeps.pinRepo,
      checklistRepo: mapDeps.checklistRepo,
    }).build();

    const pinsRes = await app.inject({ method: "GET", url: "/v1/public/pins" });
    expect(pinsRes.statusCode).toBe(200);
    expect(pinsRes.json().data.totalCount).toBe(2836);

    const detailRes = await app.inject({
      method: "GET",
      url: "/v1/public/pins/gps-ammu-nation-1",
    });
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.json().data.pin.videos.length).toBeGreaterThanOrEqual(1);

    const missingPinRes = await app.inject({
      method: "GET",
      url: "/v1/public/pins/non-existent-pin-slug",
    });
    expect(missingPinRes.statusCode).toBe(404);
    expect(missingPinRes.json().code).toBe("NOT_FOUND");

    /* Checklist requires auth */
    const unauthChecklist = await app.inject({
      method: "GET",
      url: "/v1/checklist",
    });
    expect(unauthChecklist.statusCode).toBe(401);

    await app.inject({
      method: "POST",
      url: "/v1/public/auth/register",
      payload: {
        username: "MapperBR",
        email: "mapper@gta6maps.com.br",
        password: "StrongPassword123!",
      },
    });
    const loginRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/login",
      payload: {
        login: "mapper@gta6maps.com.br",
        password: "StrongPassword123!",
      },
    });
    const token = loginRes.json().data.token as string;

    const syncRes = await app.inject({
      method: "POST",
      url: "/v1/checklist/sync",
      headers: { authorization: `Bearer ${token}` },
      payload: { localPinIds: [1, 2, 3], mode: "merge" },
    });
    expect(syncRes.statusCode).toBe(200);
    expect(syncRes.json().data.pinIds).toEqual([1, 2, 3]);

    const toggleOnRes = await app.inject({
      method: "PUT",
      url: "/v1/checklist/4",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(toggleOnRes.statusCode).toBe(200);
    expect(toggleOnRes.json().data.pinIds).toEqual([1, 2, 3, 4]);

    const toggleOffRes = await app.inject({
      method: "DELETE",
      url: "/v1/checklist/2",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(toggleOffRes.statusCode).toBe(200);
    expect(toggleOffRes.json().data.pinIds).toEqual([1, 3, 4]);

    /* Route Optimization (2-opt + Street Graph) */
    const routeRes = await app.inject({
      method: "POST",
      url: "/v1/public/routes/optimize",
      payload: {
        categorySlug: "ammu-nation",
        excludePinIds: [1],
        maxStops: 10,
      },
    });
    expect(routeRes.statusCode).toBe(200);
    expect(routeRes.json().data.stopsCount).toBe(10);
    expect(routeRes.json().data.lineCoordinates.length).toBeGreaterThanOrEqual(10);

    /* Street Route Planner with manual order & nearby corridor suggestions */
    const planRes = await app.inject({
      method: "POST",
      url: "/v1/public/routes/plan",
      payload: {
        pinIds: [2, 3, 4],
        optimizeOrder: false,
      },
    });
    expect(planRes.statusCode).toBe(200);
    expect(planRes.json().data.stopsCount).toBe(3);
    expect(planRes.json().data.estimatedDriveSeconds).toBeGreaterThan(0);
    expect(Array.isArray(planRes.json().data.nearbySuggestions)).toBe(true);

    /* Persist user preferred language */
    const prefRes = await app.inject({
      method: "PATCH",
      url: "/v1/me/preferences",
      headers: { authorization: `Bearer ${token}` },
      payload: { preferredLanguage: "en-US" },
    });
    expect(prefRes.statusCode).toBe(200);
    expect(prefRes.json().data.user.preferredLanguage).toBe("en-US");

    /* Public Cheat Codes */
    const cheatsRes = await app.inject({
      method: "GET",
      url: "/v1/public/cheats?category=player",
    });
    expect(cheatsRes.statusCode).toBe(200);
    expect(cheatsRes.json().data.totalCount).toBeGreaterThanOrEqual(3);

    /* Community Video Guide Submission & Vote */
    const submitVideoRes = await app.inject({
      method: "POST",
      url: "/v1/pins/gps-ammu-nation-1/videos",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        url: "https://www.youtube.com/watch?v=QdBZY2fkU-0&t=30",
        titlePt: "Como chegar na loja Woodhatch",
        creatorName: "Canal GTA Brasil",
      },
    });
    expect(submitVideoRes.statusCode).toBe(201);
    expect(submitVideoRes.json().data.status).toBe("pending");

    const voteRes = await app.inject({
      method: "POST",
      url: "/v1/videos/999/vote",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(voteRes.statusCode).toBe(200);
    expect(voteRes.json().data.votesCount).toBe(2);

    /* RBAC: normal member cannot globally overwrite pin media */
    const mediaForbiddenRes = await app.inject({
      method: "PATCH",
      url: "/v1/pins/gps-ammu-nation-1/media",
      headers: { authorization: `Bearer ${token}` },
      payload: { gamePhotoUrl: "https://example.com/hd.jpg" },
    });
    expect(mediaForbiddenRes.statusCode).toBe(403);

    /* Community photo submission for approval */
    const photoSubmitRes = await app.inject({
      method: "POST",
      url: "/v1/pins/gps-ammu-nation-1/photos",
      headers: { authorization: `Bearer ${token}` },
      payload: { kind: "game", photoUrl: "https://example.com/woodhatch-hd.jpg" },
    });
    expect(photoSubmitRes.statusCode).toBe(201);
    expect(photoSubmitRes.json().data.status).toBe("pending");

    /* Community new pin suggestion for moderation */
    const newPinRes = await app.inject({
      method: "POST",
      url: "/v1/pins/submissions",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        titlePt: "Novo Bar Vice Beach",
        categorySlug: "bars",
        regionSlug: "vice-beach",
        descriptionPt: "Bar na esquina da Ocean Dr.",
        x: 2600,
        y: 1200,
      },
    });
    expect(newPinRes.statusCode).toBe(201);
    expect(newPinRes.json().data.status).toBe("pending");

    /* Paginated pins & X-API-Version header (REST API Best Practices) */
    const pagedRes = await app.inject({
      method: "GET",
      url: "/v1/public/pins?page=1&limit=20",
    });
    expect(pagedRes.statusCode).toBe(200);
    expect(pagedRes.headers["x-api-version"]).toBe("1.0");
    expect(pagedRes.json().data.features.length).toBe(20);
    expect(pagedRes.json().data.pagination.hasNext).toBe(true);

    /* Batch telemetry ingestion for Grafana analytics */
    const telRes = await app.inject({
      method: "POST",
      url: "/v1/public/telemetry/events",
      payload: {
        sessionKey: "sess-test-1234",
        events: [
          {
            eventType: "route_started",
            categorySlug: "bars",
            regionSlug: "vice-city",
            routeId: "rt-1",
          },
        ],
      },
    });
    expect(telRes.statusCode).toBe(202);
    expect(telRes.json().data.accepted).toBe(1);

    /* Public user profile endpoint */
    const profileRes = await app.inject({
      method: "GET",
      url: "/v1/public/users/MapperBR",
    });
    expect(profileRes.statusCode).toBe(200);
    expect(profileRes.json().data.profile.username).toBe("MapperBR");

    /* LGPD Art. 18 Self-service export & permanent account deletion */
    const exportRes = await app.inject({
      method: "GET",
      url: "/v1/me/export",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(exportRes.statusCode).toBe(200);
    expect(exportRes.json().data.exportData.user.username).toBe("MapperBR");
    expect(exportRes.json().data.exportData.user.passwordHash).toBeUndefined();

    const badDeleteRes = await app.inject({
      method: "DELETE",
      url: "/v1/me",
      headers: { authorization: `Bearer ${token}` },
      payload: { password: "WrongPassword!" },
    });
    expect(badDeleteRes.statusCode).toBe(401);

    const deleteRes = await app.inject({
      method: "DELETE",
      url: "/v1/me",
      headers: { authorization: `Bearer ${token}` },
      payload: { password: "StrongPassword123!" },
    });
    expect(deleteRes.statusCode).toBe(200);
    expect(deleteRes.json().data.deleted).toBe(true);

    const afterDeleteMe = await app.inject({
      method: "GET",
      url: "/v1/me",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(afterDeleteMe.statusCode).toBe(401);

    /* Catalog summary returns pinsHash for lightweight realtime polling */
    const summaryRes = await app.inject({
      method: "GET",
      url: "/v1/public/catalog/summary",
    });
    expect(summaryRes.statusCode).toBe(200);
    expect(typeof summaryRes.json().data.pinsHash).toBe("string");
    expect(summaryRes.json().data.pinsHash.length).toBeGreaterThan(8);
    expect(summaryRes.json().data.totalPins).toBeGreaterThan(0);

    /* Unknown route returns RFC 9457 application/problem+json 404 */
    const notFoundRes = await app.inject({
      method: "GET",
      url: "/v1/public/unknown-endpoint-xyz",
    });
    expect(notFoundRes.statusCode).toBe(404);
    expect(notFoundRes.headers["content-type"]).toContain("application/problem+json");
    expect(notFoundRes.json().code).toBe("NOT_FOUND");
    expect(notFoundRes.json().incidentId).toBeDefined();

    await app.close();
  });
});
