import path from "node:path";
import { describe, expect, it } from "vitest";
import { EnvConfig } from "./config/EnvConfig.js";
import { FastifyAppBuilder } from "./app.js";
import {
  createInMemoryAdminOpsRepo,
  createInMemoryAuthDeps,
  createInMemoryCheatRepo,
  createInMemoryCommunityRepo,
  createInMemoryDatabase,
  createInMemoryEasterEggRepo,
  createInMemoryFashionRepo,
  createInMemoryMapDeps,
  createInMemoryPersonalNoteRepo,
  createInMemoryProgressRepo,
  createInMemoryTelemetryRepo,
  createInMemoryVehicleRepo,
} from "./test-utils/inMemoryRepos.js";

describe("FastifyAppBuilder REST API (Users, Sessions, Roles, Translates, RFC 9457)", () => {
  const env = new EnvConfig({
    NODE_ENV: "test",
    AUTO_MIGRATE: "false",
    CONFIG_DIR: path.resolve(import.meta.dirname, "../../config"),
    JWT_SECRET: "vitest_super_secret_key_32_characters_long",
  });

  function extractLastOtp(
    sentEmails: ReturnType<typeof createInMemoryAuthDeps>["sentEmails"]
  ): string {
    const last = sentEmails[sentEmails.length - 1];
    const match = /\b(\d{6})\b/.exec(last?.text ?? "");
    if (!match) {
      throw new Error(`No 6-digit OTP found in email: ${last?.text}`);
    }
    return match[1]!;
  }

  async function buildTestApp(dbOk = true) {
    const authDeps = createInMemoryAuthDeps();
    const mapDeps = createInMemoryMapDeps(env.values.CONFIG_DIR);
    const built = await new FastifyAppBuilder({
      env,
      database: createInMemoryDatabase(dbOk),
      cache: authDeps.cache,
      passwordHasher: authDeps.passwordHasher,
      userRepo: authDeps.userRepo,
      sessionRepo: authDeps.sessionRepo,
      roleRepo: authDeps.roleRepo,
      authVerificationCodeRepo: authDeps.verificationCodeRepo,
      mailService: authDeps.mailService,
      pinRepo: mapDeps.pinRepo,
      checklistRepo: mapDeps.checklistRepo,
      cheatRepo: createInMemoryCheatRepo(mapDeps.registry),
      communityRepo: createInMemoryCommunityRepo(),
      fashionRepo: createInMemoryFashionRepo(mapDeps.registry),
      vehicleRepo: createInMemoryVehicleRepo(mapDeps.registry),
      easterEggRepo: createInMemoryEasterEggRepo(mapDeps.registry),
      personalNoteRepo: createInMemoryPersonalNoteRepo(),
      progressRepo: createInMemoryProgressRepo(),
      telemetryRepo: createInMemoryTelemetryRepo(),
      adminOpsRepo: createInMemoryAdminOpsRepo(),
    }).build();
    return { ...built, authDeps };
  }

  it("serves public config, enums, assets and JSON-only translations", async () => {
    const { app } = await buildTestApp(true);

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
    const { app, authDeps } = await buildTestApp(true);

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
    expect(regRes.json().data.requiresVerification).toBe(true);

    const verifyRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/verify-email",
      payload: {
        email: "player@gta6maps.com.br",
        code: extractLastOtp(authDeps.sentEmails),
      },
    });
    expect(verifyRes.statusCode).toBe(200);

    /* 3. Login via email (API platform to obtain Bearer token) */
    const loginRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/login",
      payload: {
        login: "player@gta6maps.com.br",
        password: "Password123!",
        platform: "api",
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
    expect(Array.isArray(meRes.json().data.user.role.permissions)).toBe(true);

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
    const { app } = await buildTestApp(false);

    const res = await app.inject({
      method: "GET",
      url: "/v1/public/health?strict=1",
    });
    expect(res.statusCode).toBe(503);
    expect(res.json().status).toBe("degraded");

    await app.close();
  });

  it("serves public Leonida pins catalog and authenticated checklist cloud sync", async () => {
    const { app, authDeps } = await buildTestApp(true);

    const pinsRes = await app.inject({ method: "GET", url: "/v1/public/pins" });
    expect(pinsRes.statusCode).toBe(200);
    expect(pinsRes.json().data.totalCount).toBe(7954);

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
    await app.inject({
      method: "POST",
      url: "/v1/public/auth/verify-email",
      payload: {
        email: "mapper@gta6maps.com.br",
        code: extractLastOtp(authDeps.sentEmails),
      },
    });
    const loginRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/login",
      payload: {
        login: "mapper@gta6maps.com.br",
        password: "StrongPassword123!",
        platform: "api",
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
      payload: {
        username: "MapperBR",
        email: "mapper@gta6maps.com.br",
        password: "WrongPassword!",
      },
    });
    expect(badDeleteRes.statusCode).toBe(401);

    const deleteRes = await app.inject({
      method: "DELETE",
      url: "/v1/me",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        username: "@mapperbr",
        email: "mapper@gta6maps.com.br",
        password: "StrongPassword123!",
      },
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

  it("exposes OpenAPI spec, Wave 4 public/private CRUD routes, Accept-Language q-weighting, and Idempotency-Key", async () => {
    const authDeps = createInMemoryAuthDeps();
    const mapDeps = createInMemoryMapDeps(env.values.CONFIG_DIR);
    const { app } = await new FastifyAppBuilder({
      env,
      database: createInMemoryDatabase(true),
      cache: authDeps.cache,
      passwordHasher: authDeps.passwordHasher,
      userRepo: authDeps.userRepo,
      sessionRepo: authDeps.sessionRepo,
      roleRepo: authDeps.roleRepo,
      authVerificationCodeRepo: authDeps.verificationCodeRepo,
      mailService: authDeps.mailService,
      pinRepo: mapDeps.pinRepo,
      checklistRepo: mapDeps.checklistRepo,
      cheatRepo: createInMemoryCheatRepo(mapDeps.registry),
      communityRepo: createInMemoryCommunityRepo(),
      fashionRepo: createInMemoryFashionRepo(mapDeps.registry),
      vehicleRepo: createInMemoryVehicleRepo(mapDeps.registry),
      easterEggRepo: createInMemoryEasterEggRepo(mapDeps.registry),
      personalNoteRepo: createInMemoryPersonalNoteRepo(),
      progressRepo: createInMemoryProgressRepo(),
      telemetryRepo: createInMemoryTelemetryRepo(),
      adminOpsRepo: createInMemoryAdminOpsRepo(),
    }).build();

    const swaggerRes = await app.inject({ method: "GET", url: "/docs/json" });
    expect(swaggerRes.statusCode).toBe(200);
    const swaggerSpec = swaggerRes.json();
    expect(swaggerSpec.paths["/v1/public/categories"]).toBeDefined();
    expect(swaggerSpec.paths["/v1/admin/pins"]).toBeDefined();
    expect(swaggerSpec.paths["/v1/public/outfits"]).toBeDefined();
    expect(swaggerSpec.paths["/v1/public/vehicles/by-pin/{pinSlug}"]).toBeDefined();
    expect(swaggerSpec.paths["/v1/public/easter-eggs/{slug}"]).toBeDefined();

    const [catRes, regRes, cheatRes] = await Promise.all([
      app.inject({ method: "GET", url: "/v1/public/categories" }),
      app.inject({ method: "GET", url: "/v1/public/regions" }),
      app.inject({ method: "GET", url: "/v1/public/cheats" }),
    ]);
    expect(catRes.statusCode).toBe(200);
    expect(regRes.statusCode).toBe(200);
    const firstCheatSlug = cheatRes.json().data.cheats[0]?.slug as string;
    const cheatDetail = await app.inject({
      method: "GET",
      url: `/v1/public/cheats/${firstCheatSlug}`,
    });
    expect(cheatDetail.statusCode).toBe(200);

    /* Accept-Language q-weight priority */
    const weighted401 = await app.inject({
      method: "GET",
      url: "/v1/me",
      headers: { "accept-language": "pt-BR;q=0.4, en-US;q=0.9" },
    });
    expect(weighted401.statusCode).toBe(401);
    expect(weighted401.json().title).toBe("Unauthorized");

    /* Register user & elevate to admin directly via inMemory roleRepo for CRUD verification */
    await app.inject({
      method: "POST",
      url: "/v1/public/auth/register",
      payload: {
        username: "CrudAdmin",
        email: "crud@gta6maps.com.br",
        password: "StrongPassword123!",
      },
    });
    await app.inject({
      method: "POST",
      url: "/v1/public/auth/verify-email",
      payload: {
        email: "crud@gta6maps.com.br",
        code: extractLastOtp(authDeps.sentEmails),
      },
    });
    await authDeps.roleRepo.assignRoleToUser({
      userId: 1,
      roleId: 2,
      actorUserId: null,
      makePrimary: true,
    });
    const loginRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/login",
      payload: { login: "CrudAdmin", password: "StrongPassword123!", platform: "api" },
    });
    const token = loginRes.json().data.token as string;

    /* Preferences GET, checklist DELETE, Tip CRUD, Idempotency-Key replay/conflict */
    const prefsGet = await app.inject({
      method: "GET",
      url: "/v1/me/preferences",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(prefsGet.statusCode).toBe(200);

    const tip1 = await app.inject({
      method: "POST",
      url: "/v1/pins/gps-ammu-nation-1/tips",
      headers: {
        authorization: `Bearer ${token}`,
        "idempotency-key": "idem-tip-001",
      },
      payload: { content: "Dica idempotente!" },
    });
    expect(tip1.statusCode).toBe(201);
    const tipId = tip1.json().data.tip.id as number;

    const tipReplay = await app.inject({
      method: "POST",
      url: "/v1/pins/gps-ammu-nation-1/tips",
      headers: {
        authorization: `Bearer ${token}`,
        "idempotency-key": "idem-tip-001",
      },
      payload: { content: "Dica idempotente!" },
    });
    expect(tipReplay.statusCode).toBe(201);
    expect(tipReplay.headers["idempotency-replayed"]).toBe("true");

    const tipConflict = await app.inject({
      method: "POST",
      url: "/v1/pins/gps-ammu-nation-1/tips",
      headers: {
        authorization: `Bearer ${token}`,
        "idempotency-key": "idem-tip-001",
      },
      payload: { content: "Payload diferente!" },
    });
    expect(tipConflict.statusCode).toBe(422);

    const tipPatch = await app.inject({
      method: "PATCH",
      url: `/v1/tips/${tipId}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { content: "Dica editada com sucesso" },
    });
    expect(tipPatch.statusCode).toBe(200);

    const tipDel = await app.inject({
      method: "DELETE",
      url: `/v1/tips/${tipId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(tipDel.statusCode).toBe(200);

    const clearChecklist = await app.inject({
      method: "DELETE",
      url: "/v1/checklist",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(clearChecklist.statusCode).toBe(200);
    expect(clearChecklist.json().data.pinIds).toEqual([]);

    /* Admin Pin CRUD */
    const createdPin = await app.inject({
      method: "POST",
      url: "/v1/admin/pins",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        slug: "admin-api-pin-1",
        titlePt: "Pino API Admin",
        categorySlug: "bars",
        regionSlug: "vice-city",
        x: 350,
        y: 450,
        verified: true,
      },
    });
    expect(createdPin.statusCode).toBe(201);

    await app.close();
  });

  it("serves public and private Fashion, Outfits, Vehicles, and Easter Eggs HTTP routes", async () => {
    const authDeps = createInMemoryAuthDeps();
    const mapDeps = createInMemoryMapDeps(env.values.CONFIG_DIR);
    const { app } = await new FastifyAppBuilder({
      env,
      database: createInMemoryDatabase(true),
      cache: authDeps.cache,
      passwordHasher: authDeps.passwordHasher,
      userRepo: authDeps.userRepo,
      sessionRepo: authDeps.sessionRepo,
      roleRepo: authDeps.roleRepo,
      authVerificationCodeRepo: authDeps.verificationCodeRepo,
      mailService: authDeps.mailService,
      pinRepo: mapDeps.pinRepo,
      checklistRepo: mapDeps.checklistRepo,
      cheatRepo: createInMemoryCheatRepo(mapDeps.registry),
      communityRepo: createInMemoryCommunityRepo(),
      fashionRepo: createInMemoryFashionRepo(mapDeps.registry),
      vehicleRepo: createInMemoryVehicleRepo(mapDeps.registry),
      easterEggRepo: createInMemoryEasterEggRepo(mapDeps.registry),
      personalNoteRepo: createInMemoryPersonalNoteRepo(),
      progressRepo: createInMemoryProgressRepo(),
      telemetryRepo: createInMemoryTelemetryRepo(),
      adminOpsRepo: createInMemoryAdminOpsRepo(),
    }).build();

    const [
      fashionCfgRes,
      storeItemsRes,
      outfitsRes,
      outfitDetailRes,
      vehiclesRes,
      vehiclesPinRes,
      guidesRes,
      guidePinRes,
    ] = await Promise.all([
      app.inject({ method: "GET", url: "/v1/public/fashion/config" }),
      app.inject({
        method: "GET",
        url: "/v1/public/fashion/stores/gps-clothing-3/items",
      }),
      app.inject({ method: "GET", url: "/v1/public/outfits" }),
      app.inject({
        method: "GET",
        url: "/v1/public/outfits/lucia-vice-beach-sunset",
      }),
      app.inject({ method: "GET", url: "/v1/public/vehicles?waink=true" }),
      app.inject({
        method: "GET",
        url: "/v1/public/vehicles/by-pin/gps-gamersky-916915",
      }),
      app.inject({ method: "GET", url: "/v1/public/easter-eggs" }),
      app.inject({
        method: "GET",
        url: "/v1/public/easter-eggs/by-pin/gps-gamersky-917858",
      }),
    ]);

    expect(fashionCfgRes.statusCode).toBe(200);
    expect(storeItemsRes.statusCode).toBe(200);
    expect(storeItemsRes.json().data.items.length).toBeGreaterThanOrEqual(2);
    expect(outfitsRes.statusCode).toBe(200);
    expect(outfitDetailRes.statusCode).toBe(200);
    expect(outfitDetailRes.json().data.outfit.shoppingStops.length).toBe(4);
    expect(vehiclesRes.statusCode).toBe(200);
    expect(vehiclesRes.json().data.vehicles.length).toBeGreaterThanOrEqual(3);
    expect(vehiclesPinRes.statusCode).toBe(200);
    expect(vehiclesPinRes.json().data.vehicles[0].slug).toBe(
      "declasse-cousin-carlos-akane"
    );
    expect(guidesRes.statusCode).toBe(200);
    expect(guidePinRes.statusCode).toBe(200);
    expect(guidePinRes.json().data.guide.slug).toBe("torre-sinal-vice");

    const missingOutfit = await app.inject({
      method: "GET",
      url: "/v1/public/outfits/missing-outfit-slug",
    });
    expect(missingOutfit.statusCode).toBe(404);
    expect(missingOutfit.headers["content-type"]).toContain(
      "application/problem+json"
    );

    const multiFilterOutfits = await app.inject({
      method: "GET",
      url: "/v1/public/outfits?character=lucia,jason&style=beachwear,luxury",
    });
    expect(multiFilterOutfits.statusCode).toBe(200);
    const multiOutfitsBody = multiFilterOutfits.json().data.outfits as Array<{
      characterCode: string;
      styleTag: string;
    }>;
    expect(multiOutfitsBody.length).toBeGreaterThan(0);
    expect(
      multiOutfitsBody.every(
        (o) =>
          (o.characterCode === "lucia" || o.characterCode === "jason") &&
          (o.styleTag === "beachwear" || o.styleTag === "luxury")
      )
    ).toBe(true);

    const invalidCharOutfits = await app.inject({
      method: "GET",
      url: "/v1/public/outfits?character=lucia,invalid_char",
    });
    expect(invalidCharOutfits.statusCode).toBe(400);

    const unauthGarage = await app.inject({
      method: "GET",
      url: "/v1/me/garage",
    });
    expect(unauthGarage.statusCode).toBe(401);

    await app.inject({
      method: "POST",
      url: "/v1/public/auth/register",
      payload: {
        username: "Wave2Explorer",
        email: "wave2@gta6maps.com.br",
        password: "StrongPassword123!",
      },
    });
    await app.inject({
      method: "POST",
      url: "/v1/public/auth/verify-email",
      payload: {
        email: "wave2@gta6maps.com.br",
        code: extractLastOtp(authDeps.sentEmails),
      },
    });
    const loginRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/login",
      payload: {
        login: "Wave2Explorer",
        password: "StrongPassword123!",
        platform: "api",
      },
    });
    const token = loginRes.json().data.token as string;
    const authHeaders = { authorization: `Bearer ${token}` };

    const firstStoreItemId = storeItemsRes.json().data.items[0].id as number;
    const createOutfitRes = await app.inject({
      method: "POST",
      url: "/v1/outfits",
      headers: authHeaders,
      payload: {
        characterCode: "lucia",
        titlePt: "Look API Wave 2",
        styleTag: "streetwear",
        items: [{ storeItemId: firstStoreItemId }],
        customItems: [
          {
            storePinSlug: "gps-clothing-3",
            slotCode: "eyewear",
            namePt: "Óculos Neon Ocean",
            priceUsd: 180,
          },
        ],
      },
    });
    expect(createOutfitRes.statusCode).toBe(201);
    const createdOutfit = createOutfitRes.json().data.outfit;
    expect(createdOutfit.status).toBe("pending");
    const createdOutfitSlug = createdOutfit.slug as string;

    // Regular member also submits a Vehicle and Easter Egg -> pending queue
    const memberVehicleRes = await app.inject({
      method: "POST",
      url: "/v1/vehicles",
      headers: authHeaders,
      payload: {
        manufacturer: "Grotti",
        modelName: "Stinger Vice",
        vehicleClass: "sports",
        acquisitionMethod: "street_steal",
        priceUsd: 320000,
        keyClonerRequired: false,
        wainkCompatible: true,
        imageUrl: "https://cdn.gta6maps.com.br/stinger.webp",
        descriptionPt: "Aparece estacionado na Ocean Drive à noite.",
        locations: [{ pinSlug: "gps-gamersky-916915", spawnType: "fixed" }],
      },
    });
    expect(memberVehicleRes.statusCode).toBe(201);
    const memberVehicle = memberVehicleRes.json().data.vehicle;
    expect(memberVehicle.status).toBe("pending");

    const memberGuideRes = await app.inject({
      method: "POST",
      url: "/v1/easter-eggs",
      headers: authHeaders,
      payload: {
        pinSlug: "gps-gamersky-917858",
        categoryCode: "myth",
        difficulty: "hard",
        titlePt: "Sinal Secreto da Torre",
        summaryPt: "Transmissão escondida captada na torre de rádio.",
        steps: [
          {
            titlePt: "Suba até a antena",
            instructionPt: "Aguarde o pulso verde surgir no topo.",
            actionVerb: "visit",
          },
        ],
      },
    });
    expect(memberGuideRes.statusCode).toBe(201);
    const memberGuide = memberGuideRes.json().data.guide;
    expect(memberGuide.status).toBe("pending");

    // Promote user to admin and verify staff auto-approve + moderation endpoints
    const adminRegRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/register",
      payload: {
        username: "SocialAdmin",
        email: "social-admin@gta6maps.com.br",
        password: "StrongPassword123!",
      },
    });
    await app.inject({
      method: "POST",
      url: "/v1/public/auth/verify-email",
      payload: {
        email: "social-admin@gta6maps.com.br",
        code: extractLastOtp(authDeps.sentEmails),
      },
    });
    const adminUserId = adminRegRes.json().data.user.id as number;
    await authDeps.roleRepo.assignRoleToUser({
      userId: adminUserId,
      roleId: 2,
      actorUserId: null,
      makePrimary: true,
    });
    const adminLoginRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/login",
      payload: { login: "SocialAdmin", password: "StrongPassword123!", platform: "api" },
    });
    const adminHeaders = {
      authorization: `Bearer ${adminLoginRes.json().data.token as string}`,
    };

    const approveOutfitRes = await app.inject({
      method: "POST",
      url: `/v1/admin/outfits/${createdOutfit.id}/review`,
      headers: adminHeaders,
      payload: { decision: "approved" },
    });
    expect(approveOutfitRes.statusCode).toBe(200);
    expect(approveOutfitRes.json().data.outfit.status).toBe("approved");

    const approveVehicleRes = await app.inject({
      method: "POST",
      url: `/v1/admin/vehicles/${memberVehicle.id}/review`,
      headers: adminHeaders,
      payload: { decision: "approved" },
    });
    expect(approveVehicleRes.statusCode).toBe(200);

    const approveGuideRes = await app.inject({
      method: "POST",
      url: `/v1/admin/easter-eggs/${memberGuide.id}/review`,
      headers: adminHeaders,
      payload: { decision: "approved" },
    });
    expect(approveGuideRes.statusCode).toBe(200);

    // Staff post publishes immediately without moderation
    const staffVehicleRes = await app.inject({
      method: "POST",
      url: "/v1/vehicles",
      headers: adminHeaders,
      payload: {
        manufacturer: "Dewbauchee",
        modelName: "Staff Special GT",
        vehicleClass: "super",
        acquisitionMethod: "dealership",
        descriptionPt: "Veículo catalogado diretamente por um administrador.",
        locations: [{ pinSlug: "gps-gamersky-916915", spawnType: "dealership" }],
      },
    });
    expect(staffVehicleRes.statusCode).toBe(201);
    expect(staffVehicleRes.json().data.vehicle.status).toBe("approved");

    const voteRes = await app.inject({
      method: "POST",
      url: `/v1/outfits/${createdOutfitSlug}/vote`,
      headers: authHeaders,
    });
    expect(voteRes.statusCode).toBe(200);
    expect(voteRes.json().data.voted).toBe(true);

    const saveRes = await app.inject({
      method: "PUT",
      url: `/v1/outfits/${createdOutfitSlug}/save`,
      headers: authHeaders,
    });
    expect(saveRes.statusCode).toBe(200);

    const firstVehicleId = vehiclesRes.json().data.vehicles[0].id as number;
    const addGarageRes = await app.inject({
      method: "PUT",
      url: `/v1/garage/${firstVehicleId}`,
      headers: authHeaders,
      payload: { nickname: "Meu Interceptor" },
    });
    expect(addGarageRes.statusCode).toBe(200);

    const guide = guidePinRes.json().data.guide;
    const completeStepRes = await app.inject({
      method: "PUT",
      url: `/v1/easter-eggs/${guide.id}/steps/${guide.steps[0].id}`,
      headers: authHeaders,
    });
    expect(completeStepRes.statusCode).toBe(200);
    expect(completeStepRes.json().data.summary.completedCount).toBe(1);

    // Multi-media (5 images + 1 video) on Easter Eggs & rejection of 6 images
    const tooManyImagesRes = await app.inject({
      method: "POST",
      url: "/v1/vehicles",
      headers: adminHeaders,
      payload: {
        manufacturer: "Pegassi",
        modelName: "Over Limit",
        vehicleClass: "super",
        acquisitionMethod: "dealership",
        imageUrls: [
          "https://cdn.example.com/1.webp",
          "https://cdn.example.com/2.webp",
          "https://cdn.example.com/3.webp",
          "https://cdn.example.com/4.webp",
          "https://cdn.example.com/5.webp",
          "https://cdn.example.com/6.webp",
        ],
        descriptionPt: "Teste com seis imagens que deve ser rejeitado.",
        locations: [{ pinSlug: "gps-gamersky-916915", spawnType: "dealership" }],
      },
    });
    expect(tooManyImagesRes.statusCode).toBe(400);

    const mediaGuideRes = await app.inject({
      method: "POST",
      url: "/v1/easter-eggs",
      headers: adminHeaders,
      payload: {
        pinSlug: "gps-gamersky-916915",
        categoryCode: "ufo",
        difficulty: "hard",
        titlePt: "Guia Multimídia Completo",
        summaryPt: "Guia com cinco fotos e vídeo no YouTube incorporado.",
        imageUrls: [
          "https://cdn.example.com/ee1.webp",
          "https://cdn.example.com/ee2.webp",
          "https://cdn.example.com/ee3.webp",
          "https://cdn.example.com/ee4.webp",
          "https://cdn.example.com/ee5.webp",
        ],
        videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        steps: [
          {
            titlePt: "Observe o céu",
            instructionPt: "Aguarde as luzes piscarem sobre Ocean Beach.",
            actionVerb: "wait",
          },
        ],
      },
    });
    expect(mediaGuideRes.statusCode).toBe(201);
    const createdMediaGuide = mediaGuideRes.json().data.guide;
    expect(createdMediaGuide.imageUrls).toHaveLength(5);
    expect(createdMediaGuide.videoUrl).toBe(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
    );

    // Admin full edit & delete on third-party outfit/vehicle/easter-egg
    const editOutfitRes = await app.inject({
      method: "PATCH",
      url: `/v1/admin/outfits/${createdOutfit.id}`,
      headers: adminHeaders,
      payload: {
        titlePt: "Outfit Editado pelo Admin",
        imageUrls: ["https://cdn.example.com/edited-outfit.webp"],
        videoUrl: "https://youtu.be/dQw4w9WgXcQ",
      },
    });
    expect(editOutfitRes.statusCode).toBe(200);
    expect(editOutfitRes.json().data.outfit.titlePt).toBe(
      "Outfit Editado pelo Admin"
    );
    expect(editOutfitRes.json().data.outfit.imageUrls).toEqual([
      "https://cdn.example.com/edited-outfit.webp",
    ]);

    const delVehicleRes = await app.inject({
      method: "DELETE",
      url: `/v1/admin/vehicles/${staffVehicleRes.json().data.vehicle.id as number}`,
      headers: adminHeaders,
    });
    expect(delVehicleRes.statusCode).toBe(200);

    // Private personal notes CRUD isolated by user
    const saveNoteRes = await app.inject({
      method: "PUT",
      url: `/v1/me/notes/easter_egg/${encodeURIComponent(createdMediaGuide.slug as string)}`,
      headers: authHeaders,
      payload: {
        targetTitle: "Guia Multimídia Completo",
        content: "Ir às 03:00 com helicóptero.",
      },
    });
    expect(saveNoteRes.statusCode).toBe(200);
    expect(saveNoteRes.json().data.note.content).toBe(
      "Ir às 03:00 com helicóptero."
    );

    const myNotesRes = await app.inject({
      method: "GET",
      url: "/v1/me/notes?targetType=easter_egg",
      headers: authHeaders,
    });
    expect(myNotesRes.statusCode).toBe(200);
    expect(myNotesRes.json().data.notes).toHaveLength(1);

    const adminNotesRes = await app.inject({
      method: "GET",
      url: "/v1/me/notes",
      headers: adminHeaders,
    });
    expect(adminNotesRes.statusCode).toBe(200);
    expect(adminNotesRes.json().data.notes).toHaveLength(0);

    const delNoteRes = await app.inject({
      method: "DELETE",
      url: `/v1/me/notes/easter_egg/${encodeURIComponent(createdMediaGuide.slug as string)}`,
      headers: authHeaders,
    });
    expect(delNoteRes.statusCode).toBe(200);

    await app.close();
  });

  it("validates matching passwordConfirmation on /v1/public/auth/register", async () => {
    const { app } = await buildTestApp(true);

    const mismatchRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/register",
      payload: {
        username: "lucas_confirm_err",
        email: "lucas_confirm_err@example.com",
        password: "StrongPassword123!",
        passwordConfirmation: "DifferentPassword123!",
      },
    });
    expect(mismatchRes.statusCode).toBe(400);

    const matchRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/register",
      payload: {
        username: "lucas_confirm_ok",
        email: "lucas_confirm_ok@example.com",
        password: "StrongPassword123!",
        passwordConfirmation: "StrongPassword123!",
      },
    });
    expect(matchRes.statusCode).toBe(201);

    const botTrapRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/register",
      payload: {
        username: "bot_trap_user",
        email: "bot_trap@example.com",
        password: "StrongPassword123!",
        passwordConfirmation: "StrongPassword123!",
        website: "https://spam-bot.invalid",
      },
    });
    expect(botTrapRes.statusCode).toBe(403);

    await app.close();
  });

  it("serves neighborhoods GeoJSON, pin rarity, and authenticated multi-save 100% progress routes", async () => {
    const { app, authDeps } = await buildTestApp(true);

    const nbhRes = await app.inject({ method: "GET", url: "/v1/public/neighborhoods" });
    expect(nbhRes.statusCode).toBe(200);
    expect(nbhRes.json().data.totalCount).toBe(49);

    const catalogRes = await app.inject({ method: "GET", url: "/v1/public/progress/catalog" });
    expect(catalogRes.statusCode).toBe(200);
    expect(catalogRes.json().data.summary.totalRequiredFor100).toBe(35);

    const regRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/register",
      payload: {
        username: "progress_tester",
        email: "progress_tester@example.com",
        password: "StrongPassword123!",
      },
    });
    expect(regRes.statusCode).toBe(201);
    await app.inject({
      method: "POST",
      url: "/v1/public/auth/verify-email",
      payload: {
        email: "progress_tester@example.com",
        code: extractLastOtp(authDeps.sentEmails),
      },
    });

    const loginRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/login",
      payload: {
        login: "progress_tester",
        password: "StrongPassword123!",
        platform: "api",
      },
    });
    expect(loginRes.statusCode).toBe(200);
    const token = loginRes.json().data.token as string;
    const headers = { authorization: `Bearer ${token}` };

    const meRes = await app.inject({ method: "GET", url: "/v1/progress/me", headers });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json().data.activeSaveSlot.name).toBe("Main Save");

    const entryRes = await app.inject({
      method: "PUT",
      url: "/v1/progress/entry",
      headers,
      payload: {
        domainType: "trophy",
        itemSlug: "vice-got-a-price",
        completedCount: 1,
        completed: true,
      },
    });
    expect(entryRes.statusCode).toBe(200);
    expect(entryRes.json().data.entries).toHaveLength(1);

    await app.close();
  });

  it("enforces email verification, resend cooldown, forgot/reset password session revocation, and account recovery endpoints", async () => {
    const { app, authDeps } = await buildTestApp(true);

    const regRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/register",
      headers: { "x-language": "pt-BR" },
      payload: {
        username: "MailFlowUser",
        email: "mailflow@vcguide.com.br",
        password: "StrongPassword123!",
        passwordConfirmation: "StrongPassword123!",
      },
    });
    expect(regRes.statusCode).toBe(201);
    expect(regRes.json().data.requiresVerification).toBe(true);
    expect(regRes.json().data.user.status).toBe("pending_verification");
    expect(authDeps.sentEmails).toHaveLength(1);

    /* Login while unverified returns 403 EMAIL_NOT_VERIFIED with email context */
    const blockedLogin = await app.inject({
      method: "POST",
      url: "/v1/public/auth/login",
      payload: {
        login: "MailFlowUser",
        password: "StrongPassword123!",
      },
    });
    expect(blockedLogin.statusCode).toBe(403);
    expect(blockedLogin.json().code).toBe("EMAIL_NOT_VERIFIED");
    expect(blockedLogin.json().context).toMatchObject({
      email: "mailflow@vcguide.com.br",
      requiresVerification: true,
    });

    /* Immediate resend returns 429 cooldown with seconds */
    const resendCooldown = await app.inject({
      method: "POST",
      url: "/v1/public/auth/resend-verification",
      payload: { email: "mailflow@vcguide.com.br" },
    });
    expect(resendCooldown.statusCode).toBe(429);
    expect(resendCooldown.json().messageKey).toBe("auth.error.code_cooldown");
    expect(resendCooldown.json().context.seconds).toBeGreaterThan(0);

    /* Verify email with 6-digit code -> activates account, returns JWT, sends welcome email */
    const verifyCode = extractLastOtp(authDeps.sentEmails);
    const verifyRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/verify-email",
      payload: {
        email: "mailflow@vcguide.com.br",
        code: verifyCode,
        platform: "api",
      },
    });
    expect(verifyRes.statusCode).toBe(200);
    const token1 = verifyRes.json().data.token as string;
    expect(verifyRes.json().data.user.status).toBe("active");

    await new Promise((r) => setTimeout(r, 15));
    expect(authDeps.sentEmails.length).toBeGreaterThanOrEqual(2);
    expect(authDeps.sentEmails[1]?.html).toContain("Bem-vindo(a)");

    /* Forgot password -> Reset password revokes token1 */
    const forgotRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/forgot-password",
      headers: { "x-language": "en-US" },
      payload: { email: "mailflow@vcguide.com.br" },
    });
    expect(forgotRes.statusCode).toBe(200);
    const resetCode = extractLastOtp(authDeps.sentEmails);

    const resetRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/reset-password",
      payload: {
        email: "mailflow@vcguide.com.br",
        code: resetCode,
        newPassword: "ResetPassword999!",
        newPasswordConfirmation: "ResetPassword999!",
      },
    });
    expect(resetRes.statusCode).toBe(200);
    expect(resetRes.json().data.revokedSessionsCount).toBe(1);

    const oldTokenCheck = await app.inject({
      method: "GET",
      url: "/v1/me",
      headers: { authorization: `Bearer ${token1}` },
    });
    expect(oldTokenCheck.statusCode).toBe(401);

    /* Account recovery request + confirm */
    const recReq = await app.inject({
      method: "POST",
      url: "/v1/public/auth/recover-account/request",
      payload: { identifier: "@mailflowuser" },
    });
    expect(recReq.statusCode).toBe(200);
    const recCode = extractLastOtp(authDeps.sentEmails);

    const recConfirm = await app.inject({
      method: "POST",
      url: "/v1/public/auth/recover-account/confirm",
      payload: {
        identifier: "@mailflowuser",
        code: recCode,
        newPassword: "RecoveredPassword777!",
        newPasswordConfirmation: "RecoveredPassword777!",
        platform: "api",
      },
    });
    expect(recConfirm.statusCode).toBe(200);
    const token2 = recConfirm.json().data.token as string;
    const meOk = await app.inject({
      method: "GET",
      url: "/v1/me",
      headers: { authorization: `Bearer ${token2}` },
    });
    expect(meOk.statusCode).toBe(200);

    await app.close();
  });

  it("hardens browser sessions via HttpOnly + __Host- cookies, omits token from JSON, enforces CsrfGuard, and supports authenticated /v1/me/email verification", async () => {
    const { app, authDeps } = await buildTestApp(true);

    const defaultRole = await authDeps.roleRepo.findDefaultRole();
    const passwordHash = await authDeps.passwordHasher.hash("ExistingUser123!");
    /* Legacy existing user: status='active' with emailVerifiedAt=null */
    await authDeps.userRepo.createWithDefaults({
      username: "LegacyHero",
      displayName: "Legacy Hero",
      email: "legacy@vcguide.com.br",
      passwordHash,
      roleId: defaultRole!.id,
      plan: "free",
      status: "active",
      ip: "127.0.0.1",
      proxy: null,
      version: "1.0.0",
      platform: "web_desktop",
      preferredLanguage: "pt-BR",
      fastLogin: true,
    });

    /* 1. HTTPS browser login sets __Host-vcg_session HttpOnly Secure cookie & omits token */
    const loginRes = await app.inject({
      method: "POST",
      url: "/v1/public/auth/login",
      headers: { "x-forwarded-proto": "https", host: "vcguide.com.br" },
      payload: {
        login: "LegacyHero",
        password: "ExistingUser123!",
      },
    });
    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.json().data.token).toBeUndefined();
    expect(loginRes.json().data.user.emailVerified).toBe(false);
    expect(loginRes.headers["cache-control"]).toContain("no-store");
    expect(loginRes.headers["vary"]).toContain("Cookie");

    const setCookies = loginRes.cookies;
    const sessionCookie = setCookies.find((c) => c.name === "__Host-vcg_session");
    const csrfCookie = setCookies.find((c) => c.name === "__Host-vcg_csrf");
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie?.httpOnly).toBe(true);
    expect(sessionCookie?.secure).toBe(true);
    expect(sessionCookie?.sameSite).toBe("Lax");
    expect(csrfCookie).toBeDefined();
    expect(csrfCookie?.httpOnly).toBeFalsy();

    const cookieMap = {
      "__Host-vcg_session": sessionCookie!.value,
      "__Host-vcg_csrf": csrfCookie!.value,
    };

    /* 2. Cookie-authenticated GET /v1/me succeeds without Authorization header */
    const meRes = await app.inject({
      method: "GET",
      url: "/v1/me",
      cookies: cookieMap,
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json().data.user.username).toBe("LegacyHero");
    expect(meRes.json().data.user.emailVerified).toBe(false);
    expect(meRes.headers["cache-control"]).toContain("no-store");

    /* 3. Cookie-authenticated mutation without CSRF headers is blocked with 403 */
    const blockedPref = await app.inject({
      method: "PATCH",
      url: "/v1/me/preferences",
      cookies: cookieMap,
      payload: { hideFoundPins: true },
    });
    expect(blockedPref.statusCode).toBe(403);
    expect(blockedPref.json().code).toBe("FORBIDDEN");

    /* 4. With X-Requested-With + X-CSRF-Token + allowed Origin, mutation succeeds */
    const okPref = await app.inject({
      method: "PATCH",
      url: "/v1/me/preferences",
      headers: {
        origin: "https://vcguide.com.br",
        host: "vcguide.com.br",
        "x-requested-with": "VCGuide",
        "x-csrf-token": csrfCookie!.value,
      },
      cookies: cookieMap,
      payload: { hideFoundPins: true },
    });
    expect(okPref.statusCode).toBe(200);

    /* 5. Authenticated /v1/me/email request -> confirm sets emailVerified=true & sends Welcome */
    const reqVerifyRes = await app.inject({
      method: "POST",
      url: "/v1/me/email/request-verification",
      headers: {
        origin: "https://vcguide.com.br",
        host: "vcguide.com.br",
        "x-requested-with": "VCGuide",
        "x-csrf-token": csrfCookie!.value,
      },
      cookies: cookieMap,
      payload: { preferredLanguage: "pt-BR" },
    });
    expect(reqVerifyRes.statusCode).toBe(200);
    const otpCode = extractLastOtp(authDeps.sentEmails);

    const confirmVerifyRes = await app.inject({
      method: "POST",
      url: "/v1/me/email/confirm-verification",
      headers: {
        origin: "https://vcguide.com.br",
        host: "vcguide.com.br",
        "x-requested-with": "VCGuide",
        "x-csrf-token": csrfCookie!.value,
      },
      cookies: cookieMap,
      payload: { code: otpCode },
    });
    expect(confirmVerifyRes.statusCode).toBe(200);
    expect(confirmVerifyRes.json().data.user.emailVerified).toBe(true);
    expect(confirmVerifyRes.json().data.welcomeEmailSent).toBe(true);
    expect(authDeps.sentEmails.length).toBe(2);
    expect(authDeps.sentEmails[1]?.html).toContain("Bem-vindo(a)");

    /* 6. Changing email via PATCH /v1/me/profile resets emailVerified=false */
    const changeEmailRes = await app.inject({
      method: "PATCH",
      url: "/v1/me/profile",
      headers: {
        origin: "https://vcguide.com.br",
        host: "vcguide.com.br",
        "x-requested-with": "VCGuide",
        "x-csrf-token": csrfCookie!.value,
      },
      cookies: cookieMap,
      payload: { email: "legacy-new@vcguide.com.br" },
    });
    expect(changeEmailRes.statusCode).toBe(200);
    expect(changeEmailRes.json().data.user.email).toBe("legacy-new@vcguide.com.br");
    expect(changeEmailRes.json().data.user.emailVerified).toBe(false);

    /* 7. Logout clears HttpOnly session cookie */
    const logoutRes = await app.inject({
      method: "POST",
      url: "/v1/auth/logout",
      headers: {
        "x-forwarded-proto": "https",
        origin: "https://vcguide.com.br",
        host: "vcguide.com.br",
        "x-requested-with": "VCGuide",
        "x-csrf-token": csrfCookie!.value,
      },
      cookies: cookieMap,
    });
    expect(logoutRes.statusCode).toBe(200);
    const clearedSessionCookie = logoutRes.cookies.find(
      (c) => c.name === "__Host-vcg_session"
    );
    expect(clearedSessionCookie?.value).toBe("");

    const meAfterLogout = await app.inject({
      method: "GET",
      url: "/v1/me",
      cookies: cookieMap,
    });
    expect(meAfterLogout.statusCode).toBe(401);

    await app.close();
  });
});
