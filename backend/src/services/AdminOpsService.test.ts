import { describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "../domain/errors/AppError.js";
import {
  createInMemoryAdminOpsRepo,
  createInMemoryAuthDeps,
  createInMemoryDatabase,
} from "../test-utils/inMemoryRepos.js";
import { AdminOpsService } from "./AdminOpsService.js";

describe("AdminOpsService", () => {
  it("validates Redis namespace prefixes, updates user status/plan with session revocation, and checks overview/errors", async () => {
    const authDeps = createInMemoryAuthDeps();
    const adminRepo = createInMemoryAdminOpsRepo();
    const service = new AdminOpsService(
      adminRepo,
      createInMemoryDatabase(true),
      authDeps.cache,
      null,
      authDeps.userRepo,
      authDeps.sessionRepo
    );

    const overview = await service.getOverview();
    expect(overview.postgres.ok).toBe(true);
    expect(overview.redis.ok).toBe(true);

    await expect(
      service.getRedisInspector("otherapp:*")
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(service.deleteRedisKey("bad-key")).rejects.toBeInstanceOf(
      ValidationError
    );

    await authDeps.cache.setJson("gta6maps:temp:1", { ok: true }, 60);
    await service.deleteRedisKey("gta6maps:temp:1");
    expect(authDeps.redisMap.has("gta6maps:temp:1")).toBe(false);

    const createdUser = await authDeps.userRepo.createWithDefaults({
      username: "TargetUser",
      email: "target@gta6maps.com.br",
      passwordHash: "hash",
      roleId: 1,
      plan: "free",
      status: "active",
      ip: "127.0.0.1",
      proxy: null,
      platform: "web_desktop",
      version: "1.0.0",
      preferredLanguage: "pt-BR",
      fastLogin: true,
    });
    const sess = await authDeps.sessionRepo.create({
      userId: createdUser.id,
      proxyId: null,
      ip: "127.0.0.1",
      version: "1.0.0",
      platform: "web_desktop",
      userAgent: "vitest",
      expiresAt: Date.now() + 60_000,
      loginTime: Date.now(),
    });
    await authDeps.cache.setJson(`gta6maps:session:${sess.sessionUuid}`, { id: 1 }, 60);

    const detail = await service.getUserDetail(createdUser.id);
    expect(detail.username).toBe("TargetUser");

    await service.updateUserStatus(createdUser.id, "suspended");
    expect(authDeps.redisMap.has(`gta6maps:session:${sess.sessionUuid}`)).toBe(false);

    await service.updateUserPlan(createdUser.id, "vip");
    expect((await authDeps.userRepo.findById(createdUser.id))?.plan).toBe("vip");

    await expect(
      service.updateErrorLogStatus(999, "RESOLVED")
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
