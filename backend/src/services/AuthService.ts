import bcrypt from "bcryptjs";
import { extractPgErrorCode } from "../domain/algorithms/SafeUrlValidator.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
} from "../domain/errors/AppError.js";
import type {
  AuthenticatedUser,
  ICacheService,
  IpHistoryEntry,
  IRoleRepository,
  ISessionRepository,
  IUserRepository,
  RoleRecord,
  SessionRecord,
  UserPersonalDataExport,
  UserRecord,
} from "../domain/interfaces/index.js";

export interface IJwtSigner {
  sign(
    payload: { sub: string; jti: string; username: string; role: string },
    expiresInSeconds: number
  ): Promise<string> | string;
}

export interface RequestClientMeta {
  ip: string;
  proxy: string | null;
  version: string;
  platform: string;
  userAgent: string | null;
}

export interface SafeUserDto {
  id: number;
  username: string;
  displayName: string | null;
  email: string;
  plan: string;
  status: string;
  role: {
    id: number;
    code: string;
    namePt: string;
    prefix: string;
    colorHex: string;
    weight: number;
  } | null;
  firstLogin: number | null;
  lastLogin: number | null;
  firstIp: string;
  lastIp: string;
  registeredIp: string;
  firstProxy: string | null;
  lastProxy: string | null;
  firstVersion: string;
  lastVersion: string;
  firstPlatform: string;
  lastPlatform: string;
  preferredLanguage: string;
  registeredAt: number;
}

export interface CachedSessionPayload {
  userId: number;
  username: string;
  email: string;
  plan: string;
  roleId: number;
  roleCode: string;
  roleWeight?: number;
  permissions: string[];
  sessionId: number;
  sessionUuid: string;
  expiresAt: number;
  loginTime: number;
}

export class AuthService {
  private readonly userRepo: IUserRepository;
  private readonly sessionRepo: ISessionRepository;
  private readonly roleRepo: IRoleRepository;
  private readonly cache: ICacheService;
  private readonly jwtSigner: IJwtSigner;
  private readonly defaultVersion: string;
  private readonly defaultHours: number;
  private readonly fastHours: number;

  constructor(deps: {
    userRepo: IUserRepository;
    sessionRepo: ISessionRepository;
    roleRepo: IRoleRepository;
    cache: ICacheService;
    jwtSigner: IJwtSigner;
    defaultVersion: string;
    defaultHours: number;
    fastHours: number;
  }) {
    this.userRepo = deps.userRepo;
    this.sessionRepo = deps.sessionRepo;
    this.roleRepo = deps.roleRepo;
    this.cache = deps.cache;
    this.jwtSigner = deps.jwtSigner;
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

    const passwordHash = await bcrypt.hash(input.password, 12);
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

    return this.toSafeUserDto(created, defaultRole);
  }

  public async login(
    input: {
      login: string;
      password: string;
      fastLogin?: boolean;
    },
    meta: RequestClientMeta
  ): Promise<{
    token: string;
    expiresInSeconds: number;
    expiresAt: number;
    user: SafeUserDto;
    role: {
      id: number;
      code: string;
      namePt: string;
      prefix: string;
      colorHex: string;
      weight: number;
      permissions: string[];
    } | null;
    session: SessionRecord;
    permissions: string[];
  }> {
    const loginRate = await this.cache.checkRateLimit(
      "auth_login",
      `${meta.ip || "unknown"}:${input.login.trim().toLowerCase()}`,
      10,
      900
    );
    if (!loginRate.allowed) {
      throw new RateLimitError();
    }

    const user = await this.userRepo.findByUsernameOrEmail(input.login);
    if (!user) {
      throw new UnauthorizedError(
        "auth.error.invalid_credentials",
        "Usuário/e-mail ou senha incorretos."
      );
    }

    const validPassword = await bcrypt.compare(input.password, user.passwordHash);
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

    const session = await this.sessionRepo.create({
      userId: user.id,
      proxyId: meta.proxy,
      ip: meta.ip,
      version: effectiveVersion,
      platform: meta.platform,
      userAgent: meta.userAgent,
      expiresAt,
      loginTime: now,
    });

    const nextHistory = this.mergeIpHistory(user.ipHistory, meta.ip, now);
    let updatedUser: UserRecord;
    try {
      updatedUser = await this.userRepo.recordLoginActivity({
        userId: user.id,
        sessionId: session.id,
        ip: meta.ip,
        proxy: meta.proxy,
        version: effectiveVersion,
        platform: meta.platform,
        ipHistory: nextHistory,
        loginAt: now,
        fastLogin,
      });
    } catch (err) {
      await this.sessionRepo.revokeByUuid(session.sessionUuid, Date.now()).catch(() => {});
      throw err;
    }

    const effective = await this.roleRepo.getUserEffectivePermissions(user.id);
    const primaryRole = effective.primaryRole;
    const roleCode = primaryRole?.code ?? "member";
    const roleWeight = primaryRole?.weight ?? 10;

    await this.cacheSession(
      {
        userId: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        plan: updatedUser.plan,
        roleId: updatedUser.roleId,
        roleCode,
        roleWeight,
        permissions: effective.permissions,
        sessionId: session.id,
        sessionUuid: session.sessionUuid,
        expiresAt,
        loginTime: now,
      },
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
      user: this.toSafeUserDto(updatedUser, primaryRole),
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
    await this.cache.del(this.cache.key("session", sessionUuid));
    return revoked;
  }

  public async refreshSession(sessionUuid: string): Promise<{
    token: string;
    expiresInSeconds: number;
    expiresAt: number;
  }> {
    const authUser = await this.validateSession(sessionUuid);
    if (!authUser) {
      throw new UnauthorizedError(
        "auth.error.invalid_token",
        "Token de acesso inválido ou sessão revogada."
      );
    }

    const fastLogin = await this.userRepo.getFastLoginPreference(authUser.id);
    const durationHours = fastLogin ? this.fastHours : this.defaultHours;
    const ttlSeconds = durationHours * 3600;
    const now = Date.now();
    const newExpiresAt = now + ttlSeconds * 1000;

    const extended = await this.sessionRepo.extendExpiration(
      sessionUuid,
      newExpiresAt,
      now
    );
    if (!extended) {
      throw new UnauthorizedError("auth.error.invalid_token");
    }

    await this.cacheSession(
      {
        userId: authUser.id,
        username: authUser.username,
        email: authUser.email,
        plan: authUser.plan,
        roleId: authUser.roleId,
        roleCode: authUser.roleCode,
        roleWeight: authUser.roleWeight,
        permissions: authUser.permissions,
        sessionId: authUser.sessionId,
        sessionUuid: authUser.sessionUuid,
        expiresAt: newExpiresAt,
        loginTime: now,
      },
      ttlSeconds
    );

    const token = await this.jwtSigner.sign(
      {
        sub: String(authUser.id),
        jti: authUser.sessionUuid,
        username: authUser.username,
        role: authUser.roleCode,
      },
      ttlSeconds
    );

    return { token, expiresInSeconds: ttlSeconds, expiresAt: newExpiresAt };
  }

  public async validateSession(
    sessionUuid: string
  ): Promise<AuthenticatedUser | null> {
    const cacheKey = this.cache.key("session", sessionUuid);
    const cached = await this.cache.getJson<CachedSessionPayload>(cacheKey);

    if (cached) {
      if (cached.expiresAt > Date.now()) {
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
      return null;
    }

    const session = await this.sessionRepo.findByUuid(sessionUuid);
    if (!session || session.status !== "active" || session.expiresAt <= Date.now()) {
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
      Math.floor((session.expiresAt - Date.now()) / 1000)
    );

    await this.cacheSession(
      {
        userId: user.id,
        username: user.username,
        email: user.email,
        plan: user.plan,
        roleId: user.roleId,
        roleCode,
        roleWeight,
        permissions: effective.permissions,
        sessionId: session.id,
        sessionUuid: session.sessionUuid,
        expiresAt: session.expiresAt,
        loginTime: session.loginTime,
      },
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

  public async getProfile(
    userId: number,
    sessionUuid?: string
  ): Promise<{
    user: SafeUserDto;
    roles: RoleRecord[];
    permissions: string[];
  }> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("user.error.not_found");
    }

    if (user.status !== "active") {
      if (sessionUuid) {
        await this.cache.del(this.cache.key("session", sessionUuid));
      }
      throw new ForbiddenError(
        "auth.error.account_inactive",
        "Sua conta está bloqueada, suspensa ou inativa."
      );
    }

    const effective = await this.roleRepo.getUserEffectivePermissions(user.id);

    /* Self-heal cached Redis session if user's role, weight, or permissions changed in PostgreSQL */
    if (sessionUuid) {
      const cacheKey = this.cache.key("session", sessionUuid);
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
          permsChanged)
      ) {
        const remainingTtl = Math.max(
          60,
          Math.floor((cached.expiresAt - Date.now()) / 1000)
        );
        await this.cacheSession(
          {
            ...cached,
            roleId: user.roleId,
            roleCode: freshRoleCode,
            roleWeight: freshRoleWeight,
            permissions: effective.permissions,
          },
          remainingTtl
        );
      }
    }

    return {
      user: this.toSafeUserDto(user, effective.primaryRole),
      roles: effective.roles,
      permissions: effective.permissions,
    };
  }

  public async updateUserPreferences(
    userId: number,
    input: {
      preferredLanguage?: string;
      hideFoundPins?: boolean;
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
      updatedAt: Date.now(),
    });
    const effective = await this.roleRepo.getUserEffectivePermissions(userId);
    return this.toSafeUserDto(updated, effective.primaryRole);
  }

  public async updateProfile(
    userId: number,
    input: { displayName: string }
  ): Promise<SafeUserDto> {
    const existing = await this.userRepo.findById(userId);
    if (!existing) {
      throw new NotFoundError("user.error.not_found");
    }
    const cleanName = input.displayName.trim();
    const updated = this.userRepo.updateProfile
      ? await this.userRepo.updateProfile({
          userId,
          displayName: cleanName,
          updatedAt: Date.now(),
        })
      : existing;
    const effective = await this.roleRepo.getUserEffectivePermissions(userId);
    return this.toSafeUserDto(updated, effective.primaryRole);
  }

  public async changePassword(
    userId: number,
    input: { currentPassword: string; newPassword: string }
  ): Promise<void> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("user.error.not_found");
    }
    const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError(
        "auth.error.invalid_credentials",
        "Senha atual incorreta."
      );
    }
    const now = Date.now();
    const newHash = await bcrypt.hash(input.newPassword, 12);
    if (this.userRepo.updatePasswordHash) {
      await this.userRepo.updatePasswordHash({
        userId,
        passwordHash: newHash,
        updatedAt: now,
      });
    }
    if (this.sessionRepo.revokeAllForUser) {
      const revokedUuids = await this.sessionRepo.revokeAllForUser(userId, now);
      await Promise.all(
        revokedUuids.map((uuid) =>
          this.cache.del(this.cache.key("session", uuid))
        )
      );
    }
  }

  public async listUserSessions(userId: number): Promise<SessionRecord[]> {
    return this.sessionRepo.listByUserId(userId, 25);
  }

  public async revokeUserSession(
    userId: number,
    sessionId: number
  ): Promise<void> {
    const revokedUuid = await this.sessionRepo.revokeByIdForUser(
      sessionId,
      userId,
      Date.now()
    );
    if (!revokedUuid) {
      throw new NotFoundError("session.error.not_found");
    }
    await this.cache.del(this.cache.key("session", revokedUuid));
  }

  public async exportPersonalData(
    userId: number
  ): Promise<UserPersonalDataExport> {
    if (this.userRepo.exportUserData) {
      const exported = await this.userRepo.exportUserData(userId);
      if (!exported) {
        throw new NotFoundError("user.error.not_found");
      }
      return exported;
    }

    const existing = await this.userRepo.findById(userId);
    if (!existing) {
      throw new NotFoundError("user.error.not_found");
    }
    const { passwordHash: _omitted, ...safeUser } = existing;
    void _omitted;
    const sessions = await this.sessionRepo.listByUserId(userId, 100);
    return {
      exportedAt: Date.now(),
      user: safeUser,
      preferences: null,
      sessions: sessions.map((s) => ({
        id: s.id,
        status: s.status,
        ip: s.ip,
        platform: s.platform,
        version: s.version,
        loginTime: s.loginTime,
        logoutTime: s.logoutTime,
        expiresAt: s.expiresAt,
      })),
      checklistPinIds: [],
      submissionsCount: 0,
    };
  }

  public async deleteAccount(
    userId: number,
    currentPassword: string
  ): Promise<void> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("user.error.not_found");
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError(
        "auth.error.invalid_credentials",
        "Senha atual incorreta."
      );
    }

    const sessionUuids = this.sessionRepo.listActiveUuidsByUserId
      ? await this.sessionRepo.listActiveUuidsByUserId(userId)
      : (await this.sessionRepo.listByUserId(userId, 100))
          .filter((s) => s.status === "active")
          .map((s) => s.sessionUuid);

    await Promise.all([
      ...sessionUuids.map((uuid) =>
        this.cache.del(this.cache.key("session", uuid))
      ),
      this.cache.del(this.cache.key("user", String(userId), "fast_login")),
    ]);

    if (this.userRepo.deleteUserById) {
      await this.userRepo.deleteUserById(userId);
    }
  }

  private async cacheSession(
    payload: CachedSessionPayload,
    ttlSeconds: number
  ): Promise<void> {
    await this.cache.setJson(
      this.cache.key("session", payload.sessionUuid),
      payload,
      ttlSeconds
    );
  }

  private mergeIpHistory(
    existing: readonly IpHistoryEntry[],
    ip: string,
    now: number
  ): IpHistoryEntry[] {
    const map = new Map<string, number>();
    for (const item of existing) {
      map.set(item.ip, item.lastSeenAt);
    }
    map.set(ip, now);
    return [...map.entries()]
      .map(([entryIp, lastSeenAt]) => ({
        ip: entryIp,
        lastSeenAt,
      }))
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
      .slice(0, 10);
  }

  private toSafeUserDto(user: UserRecord, role: RoleRecord | null): SafeUserDto {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      plan: user.plan,
      status: user.status,
      role: role
        ? {
            id: role.id,
            code: role.code,
            namePt: role.namePt,
            prefix: role.prefix,
            colorHex: role.colorHex,
            weight: role.weight,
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
      registeredAt: user.registeredAt,
    };
  }
}
