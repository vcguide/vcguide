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
      cache: deps.cache,
      jwtSigner,
      passwordHasher: deps.passwordHasher,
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

    const user = await authService.register(
      {
        username: "AccountUser",
        email: "acc@gta6maps.com.br",
        password: "OldPassword123!",
      },
      { ip: "187.1.1.1", proxy: null, version: "1.0.0", platform: "web_desktop", userAgent: "vitest" }
    );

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
});
