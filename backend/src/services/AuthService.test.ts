import { describe, expect, it } from "vitest";
import { EmailNotVerifiedError } from "../domain/errors/AppError.js";
import { createInMemoryAuthDeps } from "../test-utils/inMemoryRepos.js";
import { AuthService } from "./AuthService.js";
import { SessionService } from "./SessionService.js";
import { UserAccountService } from "./UserAccountService.js";

export { createInMemoryAuthDeps };

function extractSixDigitCode(text: string): string {
  const match = /\b(\d{6})\b/.exec(text);
  if (!match) {
    throw new Error(`Could not extract 6-digit code from email text: ${text}`);
  }
  return match[1]!;
}

describe("AuthService, SessionService & UserAccountService", () => {
  it("registers incremental numeric user IDs as pending_verification, verifies email, logs in via handle or email, rotates jti, and revokes sessions cleanly", async () => {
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
      codeHmacSecret: "test_hmac_secret_32_characters_long",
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

    const reg1 = await authService.register(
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

    const user1 = reg1.user;
    expect(reg1.requiresVerification).toBe(true);
    expect(user1.id).toBe(1);
    expect(user1.username).toBe("LucasPlayer");
    expect(user1.email).toBe("lucas@gta6maps.com.br");
    expect(user1.plan).toBe("free");
    expect(user1.status).toBe("pending_verification");
    expect(deps.sentEmails).toHaveLength(1);
    expect(deps.sentEmails[0]?.html).toContain("#110d21");

    /* Login blocked before email verification */
    await expect(
      authService.login(
        { login: "@lucasplayer", password: "StrongPassword123!" },
        {
          ip: "187.10.20.32",
          proxy: null,
          version: "1.0.0",
          platform: "web_desktop",
          userAgent: "Vitest",
        }
      )
    ).rejects.toBeInstanceOf(EmailNotVerifiedError);

    /* Cooldown blocks immediate resend */
    await expect(
      authService.resendVerificationCode(
        { email: "lucas@gta6maps.com.br" },
        {
          ip: "187.10.20.32",
          proxy: null,
          version: "1.0.0",
          platform: "web_desktop",
          userAgent: "Vitest",
        }
      )
    ).rejects.toMatchObject({
      code: "RATE_LIMIT_EXCEEDED",
      messageKey: "auth.error.code_cooldown",
    });

    /* Wrong code increments attempts; verify with real code activates account + sends welcome email */
    const verificationCode = extractSixDigitCode(deps.sentEmails[0]!.text);
    const wrongCode = verificationCode === "000000" ? "111111" : "000000";
    await expect(
      authService.verifyEmail(
        { email: "lucas@gta6maps.com.br", code: wrongCode },
        {
          ip: "187.10.20.32",
          proxy: null,
          version: "1.0.0",
          platform: "web_desktop",
          userAgent: "Vitest",
        }
      )
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      messageKey: "auth.error.verification_code_invalid",
    });

    const verifiedLogin = await authService.verifyEmail(
      { email: "lucas@gta6maps.com.br", code: verificationCode },
      {
        ip: "187.10.20.32",
        proxy: "cf-gig",
        version: "1.0.0",
        platform: "web_desktop",
        userAgent: "Vitest",
      }
    );
    expect(verifiedLogin.user.status).toBe("active");
    expect(verifiedLogin.token).toBeTruthy();

    /* Allow async non-blocking welcome email to resolve */
    await new Promise((r) => setTimeout(r, 10));
    expect(deps.sentEmails.length).toBeGreaterThanOrEqual(2);
    expect(deps.sentEmails[1]?.subject).toContain("@LucasPlayer");
    expect(deps.sentEmails[1]?.html).toContain("Bem-vindo");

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
    expect(loginByHandle.session.id).toBe(2);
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
    expect(deps.sessionsData[1]?.loginTime).toBe(originalLoginTime);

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
    expect(loginByEmail.session.id).toBe(3);

    /* Logout revokes Redis + sets logout_time & duration */
    await authService.logout(rotatedUuid);
    expect(deps.sessionsData[1]?.status).toBe("revoked");
    expect(deps.sessionsData[1]?.duration).toBeGreaterThanOrEqual(0);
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

  it("enforces max 5 attempts, expired codes, forgot/reset password with session revocation, and account recovery", async () => {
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
      codeHmacSecret: "test_hmac_secret_32_characters_long",
      defaultVersion: "1.0.0",
      defaultHours: 24,
      fastHours: 720,
    });
    const meta = {
      ip: "187.10.20.50",
      proxy: null,
      version: "1.0.0",
      platform: "web_desktop" as const,
      userAgent: "Vitest",
    };

    await authService.register(
      {
        username: "JasonVC",
        email: "jason@vcguide.com.br",
        password: "OldPassword123!",
        preferredLanguage: "en-US",
      },
      meta
    );
    const code1 = extractSixDigitCode(deps.sentEmails[0]!.text);
    const wrong = code1 === "000000" ? "111111" : "000000";

    /* 5 wrong attempts lock the code */
    for (let i = 0; i < 4; i++) {
      await expect(
        authService.verifyEmail(
          { email: "jason@vcguide.com.br", code: wrong },
          meta
        )
      ).rejects.toMatchObject({
        messageKey: "auth.error.verification_code_invalid",
      });
    }
    await expect(
      authService.verifyEmail(
        { email: "jason@vcguide.com.br", code: wrong },
        meta
      )
    ).rejects.toMatchObject({
      messageKey: "auth.error.verification_code_max_attempts",
    });

    /* Clear cooldown key in test cache and request new code */
    deps.redisMap.clear();
    deps.verificationCodesData[0]!.createdAt = Date.now() - 120_000;
    await authService.resendVerificationCode(
      { email: "jason@vcguide.com.br", preferredLanguage: "en-US" },
      meta
    );
    const code2 = extractSixDigitCode(deps.sentEmails[1]!.text);

    /* Expired code is rejected */
    deps.verificationCodesData[1]!.expiresAt = Date.now() - 1000;
    await expect(
      authService.verifyEmail(
        { email: "jason@vcguide.com.br", code: code2 },
        meta
      )
    ).rejects.toMatchObject({
      messageKey: "auth.error.verification_code_expired",
    });

    /* Restore expiry and verify cleanly */
    deps.verificationCodesData[1]!.expiresAt = Date.now() + 300_000;
    const logged = await authService.verifyEmail(
      { email: "jason@vcguide.com.br", code: code2 },
      meta
    );
    expect(
      await authService.validateSession(logged.session.sessionUuid)
    ).not.toBeNull();

    /* Forgot password -> Reset password revokes existing session */
    deps.redisMap.delete(
      "gta6maps:auth:cooldown:password_reset:jason@vcguide.com.br"
    );
    await authService.requestPasswordReset(
      { email: "jason@vcguide.com.br", preferredLanguage: "pt-BR" },
      meta
    );
    const resetEmail = deps.sentEmails[deps.sentEmails.length - 1]!;
    const resetCode = extractSixDigitCode(resetEmail.text);

    const resetResult = await authService.resetPassword(
      {
        email: "jason@vcguide.com.br",
        code: resetCode,
        newPassword: "BrandNewPassword123!",
      },
      meta
    );
    expect(resetResult.reset).toBe(true);
    expect(resetResult.revokedSessionsCount).toBe(1);
    expect(
      await authService.validateSession(logged.session.sessionUuid)
    ).toBeNull();

    const relogin = await authService.login(
      { login: "JasonVC", password: "BrandNewPassword123!" },
      meta
    );

    /* Account recovery by @username sends username reminder and revokes prior sessions */
    await authService.requestAccountRecovery(
      { identifier: "@jasonvc", preferredLanguage: "en-US" },
      meta
    );
    const recEmail = deps.sentEmails[deps.sentEmails.length - 1]!;
    expect(recEmail.to).toBe("jason@vcguide.com.br");
    expect(recEmail.text).toContain("@JasonVC");
    const recCode = extractSixDigitCode(recEmail.text);

    const recovered = await authService.confirmAccountRecovery(
      {
        identifier: "@jasonvc",
        code: recCode,
        newPassword: "RecoveredPassword456!",
      },
      meta
    );
    expect(recovered.user.username).toBe("JasonVC");
    expect(
      await authService.validateSession(relogin.session.sessionUuid)
    ).toBeNull();
    expect(
      await authService.validateSession(recovered.session.sessionUuid)
    ).not.toBeNull();
  });
});
