import { describe, expect, it } from "vitest";
import { createInMemoryAuthDeps } from "../test-utils/inMemoryRepos.js";
import { AuthService } from "./AuthService.js";
import { SessionService } from "./SessionService.js";
import { UserAccountService } from "./UserAccountService.js";

export { createInMemoryAuthDeps };

describe("AuthService, SessionService & UserAccountService", () => {
  it("registers incremental numeric user IDs, enforces unique @handle/email, logs in via handle or email, rotates jti on refresh, and revokes sessions cleanly", async () => {
    const deps = createInMemoryAuthDeps();
    const jwtSigner = {
      sign: (payload: { sub: string; jti: string }) =>
        `jwt.${payload.sub}.${payload.jti}`,
    };

    const authService = new AuthService({
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
      cache: deps.cache,
      jwtSigner,
      passwordHasher: deps.passwordHasher,
      defaultVersion: "1.0.0",
      defaultHours: 24,
      fastHours: 720,
    });
    const sessionService = new SessionService({
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
      cache: deps.cache,
      jwtSigner,
      sessionValidator: authService,
      defaultHours: 24,
      fastHours: 720,
    });
    const accountService = new UserAccountService({
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
      cache: deps.cache,
      passwordHasher: deps.passwordHasher,
    });

    const user1 = await authService.register(
      {
        username: "@LucasPlayer",
        email: "Lucas@GTA6Maps.com.br",
        password: "StrongPassword123!",
      },
      {
        ip: "187.10.20.30",
        proxy: "cf-gru",
        version: "1.0.0",
        platform: "web_desktop",
        userAgent: "Vitest",
      }
    );

    expect(user1.id).toBe(1);
    expect(user1.username).toBe("LucasPlayer");
    expect(user1.email).toBe("lucas@gta6maps.com.br");
    expect(user1.plan).toBe("free");

    /* Duplicate @handle case-insensitive */
    await expect(
      authService.register(
        {
          username: "lucasplayer",
          email: "other@gta6maps.com.br",
          password: "StrongPassword123!",
        },
        {
          ip: "187.10.20.31",
          proxy: null,
          version: "1.0.0",
          platform: "web_mobile",
          userAgent: "Vitest",
        }
      )
    ).rejects.toMatchObject({
      code: "CONFLICT",
      messageKey: "auth.error.username_taken",
    });

    /* Login using @handle */
    const loginByHandle = await authService.login(
      { login: "@lucasplayer", password: "StrongPassword123!" },
      {
        ip: "187.10.20.32",
        proxy: "cf-gig",
        version: "1.0.1",
        platform: "web_mobile",
        userAgent: "iPhone",
      }
    );

    expect(loginByHandle.user.id).toBe(1);
    expect(loginByHandle.user.lastPlatform).toBe("web_mobile");
    expect(loginByHandle.user.lastVersion).toBe("1.0.1");
    expect(loginByHandle.session.id).toBe(1);
    expect(
      deps.redisMap.has(`gta6maps:session:${loginByHandle.session.sessionUuid}`)
    ).toBe(true);

    /* Validate session falls back to Postgres if Redis key disappears */
    deps.redisMap.delete(`gta6maps:session:${loginByHandle.session.sessionUuid}`);
    const validatedFromPg = await authService.validateSession(
      loginByHandle.session.sessionUuid
    );
    expect(validatedFromPg?.username).toBe("LucasPlayer");
    expect(
      deps.redisMap.has(`gta6maps:session:${loginByHandle.session.sessionUuid}`)
    ).toBe(true);

    /* Refresh rotates jti while preserving original loginTime */
    const originalLoginTime = loginByHandle.session.loginTime;
    const oldUuid = loginByHandle.session.sessionUuid;
    const refreshed = await sessionService.refreshSession(oldUuid);
    const rotatedUuid = refreshed.token.split(".")[2]!;
    expect(rotatedUuid).not.toBe(oldUuid);
    expect(deps.redisMap.has(`gta6maps:session:${oldUuid}`)).toBe(false);
    expect(deps.redisMap.has(`gta6maps:session:${rotatedUuid}`)).toBe(true);
    expect(deps.sessionsData[0]?.loginTime).toBe(originalLoginTime);

    /* Expired temporary role triggers Redis eviction and Postgres recomputation */
    await deps.roleRepo.assignRoleToUser({
      userId: user1.id,
      roleId: 2,
      actorUserId: null,
      expiresAt: Date.now() - 1_000,
    });
    const stalePayload = JSON.parse(
      deps.redisMap.get(`gta6maps:session:${rotatedUuid}`)!
    ) as Record<string, unknown>;
    stalePayload.roleExpiresAt = Date.now() - 500;
    stalePayload.permissions = ["*", "temporary:perm"];
    deps.redisMap.set(
      `gta6maps:session:${rotatedUuid}`,
      JSON.stringify(stalePayload)
    );
    const revalidated = await authService.validateSession(rotatedUuid);
    expect(revalidated?.permissions).not.toContain("temporary:perm");

    /* Login using email */
    const loginByEmail = await authService.login(
      { login: "LUCAS@gta6maps.com.br", password: "StrongPassword123!" },
      {
        ip: "187.10.20.32",
        proxy: null,
        version: "1.0.1",
        platform: "ios",
        userAgent: "iOS",
      }
    );
    expect(loginByEmail.session.id).toBe(2);

    /* Logout revokes Redis + sets logout_time & duration */
    await authService.logout(rotatedUuid);
    expect(deps.sessionsData[0]?.status).toBe("revoked");
    expect(deps.sessionsData[0]?.duration).toBeGreaterThanOrEqual(0);
    expect(await authService.validateSession(rotatedUuid)).toBeNull();

    /* LGPD Art. 18: ipHistory is capped at 10 entries, export strips passwordHash, deleteAccount removes user */
    const storedUser = deps.usersData.find((u) => u.id === user1.id)!;
    storedUser.ipHistory = Array.from({ length: 9 }, (_, i) => ({
      ip: `187.10.20.${101 + i}`,
      lastSeenAt: Date.now() - (20 - i) * 1000,
    }));
    for (let i = 10; i <= 11; i++) {
      await authService.login(
        { login: "@lucasplayer", password: "StrongPassword123!" },
        {
          ip: `187.10.20.${101 + i}`,
          proxy: null,
          version: "1.0.2",
          platform: "web_desktop",
          userAgent: "Vitest",
        }
      );
    }
    const exported = await accountService.exportPersonalData(user1.id);
    expect(exported.user.ipHistory.length).toBe(10);
    expect(exported.user.ipHistory[0]?.ip).toBe("187.10.20.112");
    expect("passwordHash" in exported.user).toBe(false);

    deps.redisMap.set(`gta6maps:user:${user1.id}:checklist`, "[1,2,3]");

    await expect(
      accountService.deleteAccount(user1.id, {
        username: "@lucasplayer",
        email: "lucas@gta6maps.com.br",
        password: "WrongPassword!",
      })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    await accountService.deleteAccount(user1.id, {
      username: "@lucasplayer",
      email: "lucas@gta6maps.com.br",
      password: "StrongPassword123!",
    });
    expect(deps.usersData.length).toBe(0);
    expect(deps.sessionsData.length).toBe(0);
    expect(deps.redisMap.has(`gta6maps:user:${user1.id}:checklist`)).toBe(false);
  });
});
