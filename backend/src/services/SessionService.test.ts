import { describe, expect, it } from "vitest";
import { NotFoundError, UnauthorizedError } from "../domain/errors/AppError.js";
import { createInMemoryAuthDeps } from "../test-utils/inMemoryRepos.js";
import { AuthService } from "./AuthService.js";
import { SessionService } from "./SessionService.js";

describe("SessionService", () => {
  it("lists paginated sessions, revokes single or other sessions, and marks expired ones", async () => {
    const deps = createInMemoryAuthDeps();
    const jwtSigner = {
      sign: (payload: { sub: string; jti: string }) =>
        `jwt.${payload.sub}.${payload.jti}`,
    };

    const authService = new AuthService({
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
      verificationCodeRepo: deps.verificationCodeRepo,
      cache: deps.cache,
      jwtSigner,
      passwordHasher: deps.passwordHasher,
      mailService: deps.mailService,
      emailTemplateRenderer: deps.emailTemplateRenderer,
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

    const { user } = await authService.register(
      {
        username: "SessUser",
        email: "sess@gta6maps.com.br",
        password: "StrongPassword123!",
      },
      { ip: "187.1.1.1", proxy: null, version: "1.0.0", platform: "web_desktop", userAgent: "vitest" }
    );
    await deps.userRepo.updateUserStatus(user.id, "active");

    const login1 = await authService.login(
      { login: "SessUser", password: "StrongPassword123!" },
      { ip: "187.1.1.1", proxy: null, version: "1.0.0", platform: "web_desktop", userAgent: "vitest" }
    );
    const login2 = await authService.login(
      { login: "SessUser", password: "StrongPassword123!" },
      { ip: "187.1.1.2", proxy: null, version: "1.0.0", platform: "web_mobile", userAgent: "vitest" }
    );

    const listed = await sessionService.listUserSessionsPaginated(user.id, {
      limit: 10,
      offset: 0,
    });
    expect(listed.total).toBe(2);

    const revokedOthers = await sessionService.revokeOtherSessions(
      user.id,
      login2.session.sessionUuid
    );
    expect(revokedOthers).toBe(1);
    expect(
      deps.redisMap.has(`gta6maps:session:${login1.session.sessionUuid}`)
    ).toBe(false);
    expect(
      deps.redisMap.has(`gta6maps:session:${login2.session.sessionUuid}`)
    ).toBe(true);

    await expect(
      sessionService.revokeUserSession(user.id, 99999)
    ).rejects.toBeInstanceOf(NotFoundError);

    await sessionService.revokeUserSession(user.id, login2.session.id);
    await expect(
      sessionService.refreshSession(login2.session.sessionUuid)
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
