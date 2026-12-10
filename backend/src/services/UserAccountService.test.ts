import { describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "../domain/errors/AppError.js";
import { createInMemoryAuthDeps } from "../test-utils/inMemoryRepos.js";
import { AuthService } from "./AuthService.js";
import { UserAccountService } from "./UserAccountService.js";

describe("UserAccountService", () => {
  it("manages preferences, safe HTTPS avatar profile updates, and password changes", async () => {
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
    const service = new UserAccountService({
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
      cache: deps.cache,
      passwordHasher: deps.passwordHasher,
    });

    const { user } = await authService.register(
      {
        username: "AccountUser",
        email: "acc@gta6maps.com.br",
        password: "OldPassword123!",
      },
      { ip: "187.1.1.1", proxy: null, version: "1.0.0", platform: "web_desktop", userAgent: "vitest" }
    );
    await deps.userRepo.updateUserStatus(user.id, "active");

    const prefs = await service.getUserPreferences(user.id);
    expect(prefs.defaultMapLayer).toBe("satellite");

    const updatedPrefUser = await service.updateUserPreferences(user.id, {
      preferredLanguage: "en-US",
      hideFoundPins: true,
    });
    expect(updatedPrefUser.preferredLanguage).toBe("en-US");

    await expect(
      service.updateProfile(user.id, {
        avatarUrl: "http://127.0.0.1/avatar.png",
      })
    ).rejects.toBeInstanceOf(ValidationError);

    const updatedProfile = await service.updateProfile(user.id, {
      displayName: "Jason Duval",
      avatarUrl: "https://cdn.example.com/jason.png",
    });
    expect(updatedProfile.displayName).toBe("Jason Duval");
    expect(updatedProfile.avatarUrl).toBe("https://cdn.example.com/jason.png");

    await service.changePassword(user.id, {
      currentPassword: "OldPassword123!",
      newPassword: "NewStrongPassword456!",
    });

    const lgpdExport = await service.exportPersonalData(user.id);
    expect(lgpdExport.submittedStoreItems).toEqual([]);
    expect(lgpdExport.submittedVehicles).toEqual([]);
    expect(lgpdExport.submittedEasterEggGuides).toEqual([]);

    await expect(service.getProfile(999999)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("enforces 7d displayName, 30d @username & email cooldowns, uniqueness, and 3-field deleteAccount", async () => {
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
    const service = new UserAccountService({
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
      cache: deps.cache,
      passwordHasher: deps.passwordHasher,
    });

    const { user: user1 } = await authService.register(
      {
        username: "PlayerOne",
        email: "one@vcguide.com.br",
        password: "Password123!",
      },
      { ip: "187.1.1.2", proxy: null, version: "1.0.0", platform: "web_desktop", userAgent: "vitest" }
    );
    await deps.userRepo.updateUserStatus(user1.id, "active");
    await authService.register(
      {
        username: "PlayerTwo",
        email: "two@vcguide.com.br",
        password: "Password123!",
      },
      { ip: "187.1.1.3", proxy: null, version: "1.0.0", platform: "web_desktop", userAgent: "vitest" }
    );

    const updated1 = await service.updateProfile(user1.id, {
      displayName: "First Alias",
    });
    expect(updated1.displayNameUpdatedAt).toBeTypeOf("number");
    await expect(
      service.updateProfile(user1.id, { displayName: "Second Alias" })
    ).rejects.toMatchObject({ messageKey: "user.profile.display_name_cooldown" });

    await expect(
      service.updateProfile(user1.id, { username: "playertwo" })
    ).rejects.toMatchObject({ messageKey: "auth.register.username_taken" });

    await expect(
      service.updateProfile(user1.id, { email: "TWO@vcguide.com.br" })
    ).rejects.toMatchObject({ messageKey: "auth.register.email_taken" });

    const renamed = await service.updateProfile(user1.id, {
      username: "@LuciaVice",
      email: "lucia@vcguide.com.br",
    });
    expect(renamed.username).toBe("LuciaVice");
    expect(renamed.email).toBe("lucia@vcguide.com.br");
    expect(renamed.usernameUpdatedAt).toBeTypeOf("number");
    expect(renamed.emailUpdatedAt).toBeTypeOf("number");

    await expect(
      service.updateProfile(user1.id, { username: "AnotherHandle" })
    ).rejects.toMatchObject({ messageKey: "user.profile.username_cooldown" });

    await expect(
      service.updateProfile(user1.id, { email: "other@vcguide.com.br" })
    ).rejects.toMatchObject({ messageKey: "user.profile.email_cooldown" });

    await expect(
      service.deleteAccount(user1.id, {
        username: "WrongHandle",
        email: "lucia@vcguide.com.br",
        password: "Password123!",
      })
    ).rejects.toMatchObject({
      messageKey: "user.account.delete_confirmation_mismatch",
    });

    await expect(
      service.deleteAccount(user1.id, {
        username: "LuciaVice",
        email: "wrong@vcguide.com.br",
        password: "Password123!",
      })
    ).rejects.toMatchObject({
      messageKey: "user.account.delete_confirmation_mismatch",
    });

    await service.deleteAccount(user1.id, {
      username: "@luciavice",
      email: "LUCIA@vcguide.com.br",
      password: "Password123!",
    });
    expect(await deps.userRepo.findById(user1.id)).toBeNull();
  });
});
