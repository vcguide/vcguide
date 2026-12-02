import { CacheKeys } from "../config/CacheKeys.js";
import {
  ConflictError,
  ForbiddenError,
  RateLimitError,
  UnauthorizedError,
} from "../domain/errors/AppError.js";
import type {
  AuthenticatedUser,
  AuthLoginResult,
  CachedSessionPayload,
  IAuthService,
  ICacheService,
  IJwtSigner,
  IPasswordHasher,
  IRoleRepository,
  ISessionRepository,
  IUserRepository,
  RequestClientMeta,
  RoleRecord,
  SafeUserDto,
  UserRecord,
} from "../domain/interfaces/index.js";
import { extractPgErrorCode } from "../infrastructure/database/pgErrors.js";
import { BcryptPasswordHasher } from "../infrastructure/security/BcryptPasswordHasher.js";

export type { CachedSessionPayload, IJwtSigner, RequestClientMeta, SafeUserDto };

export function toSafeUserDto(
  user: UserRecord,
  role: RoleRecord | null,
  effectivePermissions?: string[]
): SafeUserDto {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    plan: user.plan,
    status: user.status,
    avatarUrl: user.avatarUrl,
    role: role
      ? {
          id: role.id,
          code: role.code,
          namePt: role.namePt,
          prefix: role.prefix,
          colorHex: role.colorHex,
          weight: role.weight,
          permissions: effectivePermissions ?? role.permissions,
        }
      : null,
    firstLogin: user.firstLogin,
    lastLogin: user.lastLogin,
    firstIp: user.firstIp,
    lastIp: user.lastIp,
    registeredIp: user.registeredIp,
    firstProxy: user.firstProxy,
    lastProxy: user.lastProxy,
    firstVersion: user.firstVersion,
    lastVersion: user.lastVersion,
    firstPlatform: user.firstPlatform,
    lastPlatform: user.lastPlatform,
    preferredLanguage: user.preferredLanguage,
    displayNameUpdatedAt: user.displayNameUpdatedAt ?? null,
    usernameUpdatedAt: user.usernameUpdatedAt ?? null,
    emailUpdatedAt: user.emailUpdatedAt ?? null,
    registeredAt: user.registeredAt,
  };
}

/**
 * Authentication & session validation service (`register`, `login`, `logout`, `validateSession`).
 * Account lifecycle/preferences and session listing/rotation live in
 * `UserAccountService` and `SessionService`.
 */
export class AuthService implements IAuthService {
  private readonly userRepo: IUserRepository;
  private readonly sessionRepo: ISessionRepository;
  private readonly roleRepo: IRoleRepository;
  private readonly cache: ICacheService;
  private readonly jwtSigner: IJwtSigner;
  private readonly passwordHasher: IPasswordHasher;
  private readonly defaultVersion: string;
  private readonly defaultHours: number;
  private readonly fastHours: number;

  constructor(deps: {
    userRepo: IUserRepository;
    sessionRepo: ISessionRepository;
    roleRepo: IRoleRepository;
    cache: ICacheService;
    jwtSigner: IJwtSigner;
    passwordHasher?: IPasswordHasher;
    defaultVersion: string;
    defaultHours: number;
    fastHours: number;
  }) {
    this.userRepo = deps.userRepo;
    this.sessionRepo = deps.sessionRepo;
    this.roleRepo = deps.roleRepo;
    this.cache = deps.cache;
    this.jwtSigner = deps.jwtSigner;
    this.passwordHasher = deps.passwordHasher ?? new BcryptPasswordHasher();
    this.defaultVersion = deps.defaultVersion;
    this.defaultHours = deps.defaultHours;
    this.fastHours = deps.fastHours;
  }

  public async register(
    input: {
      username: string;
      email: string;
      password: string;
      displayName?: string;
      preferredLanguage?: string;
      fastLogin?: boolean;
    },
    meta: RequestClientMeta
  ): Promise<SafeUserDto> {
    const regRate = await this.cache.checkRateLimit(
      "auth_register",
      meta.ip || "unknown",
      5,
      3600
    );
    if (!regRate.allowed) {
      throw new RateLimitError();
    }

    const cleanUsername = input.username.trim().replace(/^@+/, "");
    const cleanEmail = input.email.trim().toLowerCase();

    const existingUsername = await this.userRepo.findByUsernameLower(cleanUsername);
    if (existingUsername) {
      throw new ConflictError(
        "auth.error.username_taken",
        "Este @usuário já está em uso por outra conta."
      );
    }

    const existingEmail = await this.userRepo.findByEmailLower(cleanEmail);
    if (existingEmail) {
      throw new ConflictError(
        "auth.error.email_taken",
        "Este endereço de e-mail já está cadastrado."
      );
    }

    const defaultRole = await this.roleRepo.findDefaultRole();
    if (!defaultRole) {
      throw new Error("Default role is not configured in database.");
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    let created: UserRecord;
    try {
      created = await this.userRepo.createWithDefaults({
        username: cleanUsername,
        displayName: input.displayName?.trim() || cleanUsername,
        email: cleanEmail,
        passwordHash,
        roleId: defaultRole.id,
        plan: "free",
        status: "active",
        ip: meta.ip,
        proxy: meta.proxy,
        version: meta.version || this.defaultVersion,
        platform: meta.platform,
        preferredLanguage: input.preferredLanguage ?? "pt-BR",
        fastLogin: input.fastLogin ?? true,
      });
    } catch (err) {
      if (extractPgErrorCode(err) === "23505") {
        throw new ConflictError(
          "auth.error.username_taken",
          "Este @usuário ou e-mail já está em uso."
        );
      }
      throw err;
    }

    return toSafeUserDto(created, defaultRole);
  }

  public async login(
    input: {
      login: string;
      password: string;
      fastLogin?: boolean;
    },
    meta: RequestClientMeta
  ): Promise<AuthLoginResult> {
    const cleanIdentifier = input.login.trim().toLowerCase();
    const [ipLoginRate, accountLoginRate] = await Promise.all([
      this.cache.checkRateLimit(
        "auth_login_ip",
        meta.ip || "unknown",
        30,
        900
      ),
      this.cache.checkRateLimit(
        "auth_login_account",
        cleanIdentifier || "unknown",
        10,
        900
      ),
    ]);
    if (!ipLoginRate.allowed || !accountLoginRate.allowed) {
      throw new RateLimitError();
    }

    const user = await this.userRepo.findByUsernameOrEmail(input.login);
    if (!user) {
      await this.passwordHasher.compareDummy(input.password);
      throw new UnauthorizedError(
        "auth.error.invalid_credentials",
        "Usuário/e-mail ou senha incorretos."
      );
    }

    const validPassword = await this.passwordHasher.compare(
      input.password,
      user.passwordHash
    );
    if (!validPassword) {
      throw new UnauthorizedError(
        "auth.error.invalid_credentials",
        "Usuário/e-mail ou senha incorretos."
      );
    }

    if (user.status !== "active") {
      throw new ForbiddenError(
        "auth.error.account_inactive",
        "Sua conta está bloqueada, suspensa ou inativa."
      );
    }

    const fastLogin =
      input.fastLogin ?? (await this.userRepo.getFastLoginPreference(user.id));
    const durationHours = fastLogin ? this.fastHours : this.defaultHours;
    const ttlSeconds = durationHours * 3600;
    const now = Date.now();
    const expiresAt = now + ttlSeconds * 1000;
    const effectiveVersion = meta.version || this.defaultVersion;

    const { session, user: updatedUser } =
      await this.userRepo.createSessionAndRecordLogin({
        userId: user.id,
        proxyId: meta.proxy,
        ip: meta.ip,
        version: effectiveVersion,
        platform: meta.platform,
        userAgent: meta.userAgent,
        expiresAt,
        loginTime: now,
        fastLogin,
      });

    const effective = await this.roleRepo.getUserEffectivePermissions(user.id);
    const primaryRole = effective.primaryRole;
    const roleCode = primaryRole?.code ?? "member";
    const roleWeight = primaryRole?.weight ?? 10;

    await this.cache.setJson(
      CacheKeys.session(session.sessionUuid),
      {
        userId: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        plan: updatedUser.plan,
        roleId: updatedUser.roleId,
        roleCode,
        roleWeight,
        permissions: effective.permissions,
        roleExpiresAt: effective.nearestRoleExpiresAt ?? null,
        sessionId: session.id,
        sessionUuid: session.sessionUuid,
        expiresAt,
        loginTime: now,
      } satisfies CachedSessionPayload,
      ttlSeconds
    );

    const token = await this.jwtSigner.sign(
      {
        sub: String(updatedUser.id),
        jti: session.sessionUuid,
        username: updatedUser.username,
        role: roleCode,
      },
      ttlSeconds
    );

    return {
      token,
      expiresInSeconds: ttlSeconds,
      expiresAt,
      user: toSafeUserDto(updatedUser, primaryRole, effective.permissions),
      role: primaryRole
        ? {
            id: primaryRole.id,
            code: primaryRole.code,
            namePt: primaryRole.namePt,
            prefix: primaryRole.prefix,
            colorHex: primaryRole.colorHex,
            weight: primaryRole.weight,
            permissions: effective.permissions,
          }
        : null,
      session,
      permissions: effective.permissions,
    };
  }

  public async logout(sessionUuid: string): Promise<boolean> {
    const revoked = await this.sessionRepo.revokeByUuid(sessionUuid, Date.now());
    await this.cache.del(CacheKeys.session(sessionUuid));
    return revoked;
  }

  public async validateSession(
    sessionUuid: string
  ): Promise<AuthenticatedUser | null> {
    const cacheKey = CacheKeys.session(sessionUuid);
    const cached = await this.cache.getJson<CachedSessionPayload>(cacheKey);
    const now = Date.now();

    if (cached) {
      const roleExpired =
        typeof cached.roleExpiresAt === "number" && cached.roleExpiresAt <= now;
      if (cached.expiresAt > now && !roleExpired) {
        return {
          id: cached.userId,
          username: cached.username,
          email: cached.email,
          plan: cached.plan,
          roleId: cached.roleId,
          roleCode: cached.roleCode,
          roleWeight: cached.roleWeight,
          permissions: cached.permissions,
          sessionId: cached.sessionId,
          sessionUuid: cached.sessionUuid,
        };
      }
      await this.cache.del(cacheKey);
      if (cached.expiresAt <= now) {
        return null;
      }
    }

    const session = await this.sessionRepo.findByUuid(sessionUuid);
    if (!session || session.status !== "active" || session.expiresAt <= now) {
      return null;
    }

    const user = await this.userRepo.findById(session.userId);
    if (!user || user.status !== "active") {
      return null;
    }

    const effective = await this.roleRepo.getUserEffectivePermissions(user.id);
    const roleCode = effective.primaryRole?.code ?? "member";
    const roleWeight = effective.primaryRole?.weight ?? 10;
    const remainingTtl = Math.max(
      1,
      Math.floor((session.expiresAt - now) / 1000)
    );

    await this.cache.setJson(
      cacheKey,
      {
        userId: user.id,
        username: user.username,
        email: user.email,
        plan: user.plan,
        roleId: user.roleId,
        roleCode,
        roleWeight,
        permissions: effective.permissions,
        roleExpiresAt: effective.nearestRoleExpiresAt ?? null,
        sessionId: session.id,
        sessionUuid: session.sessionUuid,
        expiresAt: session.expiresAt,
        loginTime: session.loginTime,
      } satisfies CachedSessionPayload,
      remainingTtl
    );

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      plan: user.plan,
      roleId: user.roleId,
      roleCode,
      roleWeight,
      permissions: effective.permissions,
      sessionId: session.id,
      sessionUuid: session.sessionUuid,
    };
  }
}
