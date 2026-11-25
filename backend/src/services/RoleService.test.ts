import { describe, expect, it } from "vitest";
import { ForbiddenError } from "../domain/errors/AppError.js";
import { createInMemoryAuthDeps } from "./AuthService.test.js";
import { RoleService } from "./RoleService.js";

describe("RoleService (RBAC escalation guard & Redis session invalidation)", () => {
  it("prevents creating or assigning roles equal or higher than actor weight or permissions", async () => {
    const deps = createInMemoryAuthDeps();
    const roleService = new RoleService(
      deps.roleRepo,
      deps.userRepo,
      deps.sessionRepo,
      deps.cache
    );

    const moderatorActor = {
      id: 10,
      roleCode: "moderator",
      roleWeight: 60,
      permissions: ["moderation:review", "roles:manage"],
    };

    await expect(
      roleService.createRole({
        code: "supermod",
        namePt: "SuperMod",
        weight: 60,
        permissions: ["moderation:review"],
        actor: moderatorActor,
      })
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      roleService.createRole({
        code: "sneaky",
        namePt: "Sneaky",
        weight: 20,
        permissions: ["pins:delete"],
        actor: moderatorActor,
      })
    ).rejects.toBeInstanceOf(ForbiddenError);

    const safeRole = await roleService.createRole({
      code: "scout",
      namePt: "Olheiro",
      weight: 20,
      permissions: ["moderation:review"],
      actor: moderatorActor,
    });
    expect(safeRole.code).toBe("scout");
  });

  it("invalidates active Redis session keys when assigning a new role", async () => {
    const deps = createInMemoryAuthDeps();
    const createdUser = await deps.userRepo.createWithDefaults({
      username: "player1",
      email: "p1@example.com",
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
    const session = await deps.sessionRepo.create({
      userId: createdUser.id,
      proxyId: null,
      loginTime: Date.now(),
      ip: "127.0.0.1",
      version: "1.0.0",
      platform: "web_desktop",
      userAgent: "vitest",
      expiresAt: Date.now() + 60_000,
    });

    await deps.cache.setJson(
      deps.cache.key("session", session.sessionUuid),
      { userId: createdUser.id },
      60
    );

    const deletedKeys: string[] = [];
    const roleService = new RoleService(
      deps.roleRepo,
      deps.userRepo,
      {
        ...deps.sessionRepo,
        listActiveUuidsByUserId: async () => [session.sessionUuid],
      },
      {
        ...deps.cache,
        del: async (key) => {
          deletedKeys.push(key);
          await deps.cache.del(key);
        },
      }
    );

    await roleService.assignRoleToUser({
      userId: createdUser.id,
      roleCode: "admin",
      actorUserId: 99,
      makePrimary: true,
      actor: {
        id: 99,
        roleCode: "owner",
        roleWeight: 100,
        permissions: ["*"],
      },
    });

    expect(deletedKeys).toContain(`gta6maps:session:${session.sessionUuid}`);
    expect(
      await deps.cache.getJson(deps.cache.key("session", session.sessionUuid))
    ).toBeNull();
  });
});
