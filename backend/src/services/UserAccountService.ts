import { CacheKeys } from "../config/CacheKeys.js";
import { SafeUrlValidator } from "../domain/algorithms/SafeUrlValidator.js";
import {
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from "../domain/errors/AppError.js";
import type {
  CachedSessionPayload,
  ICacheService,
  IPasswordHasher,
  IRoleRepository,
  ISessionRepository,
  IUserAccountService,
  IUserRepository,
  SafeUserDto,
  UserPersonalDataExport,
  UserPreferencesRecord,
  UserProfileResult,
} from "../domain/interfaces/index.js";
import { BcryptPasswordHasher } from "../infrastructure/security/BcryptPasswordHasher.js";
import { toSafeUserDto } from "./AuthService.js";

/**
 * Manages authenticated account self-service: profile reading/editing,
 * user preferences, password changes, LGPD Art. 18 data export, and account deletion.
 */
export class UserAccountService implements IUserAccountService {
  private readonly userRepo: IUserRepository;
  private readonly sessionRepo: ISessionRepository;
  private readonly roleRepo: IRoleRepository;
  private readonly cache: ICacheService;
  private readonly passwordHasher: IPasswordHasher;

  constructor(deps: {
    userRepo: IUserRepository;
    sessionRepo: ISessionRepository;
    roleRepo: IRoleRepository;
    cache: ICacheService;
    passwordHasher?: IPasswordHasher;
  }) {
    this.userRepo = deps.userRepo;
    this.sessionRepo = deps.sessionRepo;
    this.roleRepo = deps.roleRepo;
    this.cache = deps.cache;
    this.passwordHasher = deps.passwordHasher ?? new BcryptPasswordHasher();
  }

  public async getProfile(
    userId: number,
    sessionUuid?: string
  ): Promise<UserProfileResult> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("user.error.not_found");
    }

    if (user.status !== "active") {
      if (sessionUuid) {
        await this.cache.del(CacheKeys.session(sessionUuid));
      }
      throw new ForbiddenError(
        "auth.error.account_inactive",
        "Sua conta está bloqueada, suspensa ou inativa."
      );
    }

    const [effective, preferences] = await Promise.all([
      this.roleRepo.getUserEffectivePermissions(user.id),
      this.userRepo.getUserPreferences(user.id),
    ]);

    /* Self-heal cached Redis session if user's role, weight, or permissions changed in PostgreSQL */
    if (sessionUuid) {
      const cacheKey = CacheKeys.session(sessionUuid);
      const cached = await this.cache.getJson<CachedSessionPayload>(cacheKey);
      const freshRoleCode = effective.primaryRole?.code ?? "member";
      const freshRoleWeight = effective.primaryRole?.weight ?? 10;
      const permsChanged =
        cached &&
        (cached.permissions.length !== effective.permissions.length ||
          cached.permissions.some((p, i) => p !== effective.permissions[i]));
      if (
        cached &&
        (cached.roleCode !== freshRoleCode ||
          cached.roleWeight !== freshRoleWeight ||
          permsChanged ||
          cached.roleExpiresAt !== (effective.nearestRoleExpiresAt ?? null))
      ) {
        const remainingTtl = Math.max(
          60,
          Math.floor((cached.expiresAt - Date.now()) / 1000)
        );
        await this.cache.setJson(
          cacheKey,
          {
            ...cached,
            roleId: user.roleId,
            roleCode: freshRoleCode,
            roleWeight: freshRoleWeight,
            permissions: effective.permissions,
            roleExpiresAt: effective.nearestRoleExpiresAt ?? null,
          } satisfies CachedSessionPayload,
          remainingTtl
        );
      }
    }

    return {
      user: toSafeUserDto(user, effective.primaryRole),
      roles: effective.roles,
      permissions: effective.permissions,
      preferences,
    };
  }

  public async getUserPreferences(
    userId: number
  ): Promise<UserPreferencesRecord> {
    const prefs = await this.userRepo.getUserPreferences(userId);
    if (!prefs) {
      throw new NotFoundError("user.error.not_found");
    }
    return prefs;
  }

  public async updateUserPreferences(
    userId: number,
    input: {
      preferredLanguage?: string;
      hideFoundPins?: boolean;
      fastLogin?: boolean;
      defaultMapLayer?: string;
    }
  ): Promise<SafeUserDto> {
    const existing = await this.userRepo.findById(userId);
    if (!existing) {
      throw new NotFoundError("user.error.not_found");
    }

    const updated = await this.userRepo.updatePreferences({
      userId,
      preferredLanguage: input.preferredLanguage,
      hideFoundPins: input.hideFoundPins,
      fastLogin: input.fastLogin,
      defaultMapLayer: input.defaultMapLayer,
      updatedAt: Date.now(),
    });
    const effective = await this.roleRepo.getUserEffectivePermissions(userId);
    return toSafeUserDto(updated, effective.primaryRole);
  }

  public async updateProfile(
    userId: number,
    input: { displayName?: string; avatarUrl?: string | null }
  ): Promise<SafeUserDto> {
    const existing = await this.userRepo.findById(userId);
    if (!existing) {
      throw new NotFoundError("user.error.not_found");
    }

    let safeAvatarUrl: string | null | undefined;
    if (input.avatarUrl !== undefined) {
      if (input.avatarUrl === null || input.avatarUrl.trim() === "") {
        safeAvatarUrl = null;
      } else {
        const trimmedAvatar = input.avatarUrl.trim();
        if (!SafeUrlValidator.isSafeHttpUrl(trimmedAvatar, { allowHttp: false })) {
          throw new ValidationError(undefined, [
            {
              name: "avatarUrl",
              reason: "Informe uma URL HTTPS pública válida para o avatar.",
            },
          ]);
        }
        safeAvatarUrl = trimmedAvatar;
      }
    }

    const cleanName =
      input.displayName !== undefined ? input.displayName.trim() : undefined;
    const updated = await this.userRepo.updateProfile({
      userId,
      displayName: cleanName,
      avatarUrl: safeAvatarUrl,
      updatedAt: Date.now(),
    });
    const effective = await this.roleRepo.getUserEffectivePermissions(userId);
    return toSafeUserDto(updated, effective.primaryRole);
  }

  public async changePassword(
    userId: number,
    input: { currentPassword: string; newPassword: string }
  ): Promise<void> {
    const rate = await this.cache.checkRateLimit(
      "auth_password_change",
      String(userId),
      5,
      900
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("user.error.not_found");
    }
    const valid = await this.passwordHasher.compare(
      input.currentPassword,
      user.passwordHash
    );
    if (!valid) {
      throw new UnauthorizedError(
        "auth.error.invalid_credentials",
        "Senha atual incorreta."
      );
    }

    const now = Date.now();
    const newHash = await this.passwordHasher.hash(input.newPassword);
    await this.userRepo.updatePasswordHash({
      userId,
      passwordHash: newHash,
      updatedAt: now,
    });

    const revokedUuids = await this.sessionRepo.revokeAllForUser(userId, now);
    await Promise.all(
      revokedUuids.map((uuid) => this.cache.del(CacheKeys.session(uuid)))
    );
  }

  public async exportPersonalData(
    userId: number
  ): Promise<UserPersonalDataExport> {
    const rate = await this.cache.checkRateLimit(
      "auth_data_export",
      String(userId),
      5,
      3600
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    const exported = await this.userRepo.exportUserData(userId);
    if (!exported) {
      throw new NotFoundError("user.error.not_found");
    }
    return exported;
  }

  public async deleteAccount(
    userId: number,
    currentPassword: string
  ): Promise<void> {
    const rate = await this.cache.checkRateLimit(
      "auth_account_delete",
      String(userId),
      3,
      3600
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("user.error.not_found");
    }

    const valid = await this.passwordHasher.compare(
      currentPassword,
      user.passwordHash
    );
    if (!valid) {
      throw new UnauthorizedError(
        "auth.error.invalid_credentials",
        "Senha atual incorreta."
      );
    }

    const sessionUuids = await this.sessionRepo.listActiveUuidsByUserId(userId);
    await Promise.all([
      ...sessionUuids.map((uuid) => this.cache.del(CacheKeys.session(uuid))),
      this.cache.del(CacheKeys.userChecklist(userId)),
    ]);

    await this.userRepo.deleteUserById(userId);
  }
}
