import { CacheKeys } from "../config/CacheKeys.js";
import { NotFoundError, UnauthorizedError } from "../domain/errors/AppError.js";
import type {
  CachedSessionPayload,
  IAuthService,
  ICacheService,
  IJwtSigner,
  IRoleRepository,
  ISessionRepository,
  ISessionService,
  IUserRepository,
  PaginatedResult,
  SessionRecord,
} from "../domain/interfaces/index.js";

/**
 * Manages active user sessions: `jti` rotation on token refresh,
 * session listing, targeted/other revocation, and batch expiration cleanup.
 */
export class SessionService implements ISessionService {
  private readonly userRepo: IUserRepository;
  private readonly sessionRepo: ISessionRepository;
  private readonly roleRepo: IRoleRepository;
  private readonly cache: ICacheService;
  private readonly jwtSigner: IJwtSigner;
  private readonly sessionValidator: Pick<IAuthService, "validateSession">;
  private readonly defaultHours: number;
  private readonly fastHours: number;

  constructor(deps: {
    userRepo: IUserRepository;
    sessionRepo: ISessionRepository;
    roleRepo: IRoleRepository;
    cache: ICacheService;
    jwtSigner: IJwtSigner;
    sessionValidator: Pick<IAuthService, "validateSession">;
    defaultHours: number;
    fastHours: number;
  }) {
    this.userRepo = deps.userRepo;
    this.sessionRepo = deps.sessionRepo;
    this.roleRepo = deps.roleRepo;
    this.cache = deps.cache;
    this.jwtSigner = deps.jwtSigner;
    this.sessionValidator = deps.sessionValidator;
    this.defaultHours = deps.defaultHours;
    this.fastHours = deps.fastHours;
  }

  public async refreshSession(sessionUuid: string): Promise<{
    token: string;
    expiresInSeconds: number;
    expiresAt: number;
  }> {
    const authUser = await this.sessionValidator.validateSession(sessionUuid);
    if (!authUser) {
      throw new UnauthorizedError(
        "auth.error.invalid_token",
        "Token de acesso inválido ou sessão revogada."
      );
    }

    const [fastLogin, effective] = await Promise.all([
      this.userRepo.getFastLoginPreference(authUser.id),
      this.roleRepo.getUserEffectivePermissions(authUser.id),
    ]);
    const durationHours = fastLogin ? this.fastHours : this.defaultHours;
    const ttlSeconds = durationHours * 3600;
    const now = Date.now();
    const newExpiresAt = now + ttlSeconds * 1000;

    const rotated = await this.sessionRepo.rotateSessionUuid(
      sessionUuid,
      now,
      newExpiresAt
    );
    if (!rotated) {
      throw new UnauthorizedError(
        "auth.error.invalid_token",
        "Token de acesso inválido ou sessão revogada."
      );
    }

    await this.cache.del(CacheKeys.session(sessionUuid));

    const roleCode = effective.primaryRole?.code ?? authUser.roleCode;
    const roleWeight = effective.primaryRole?.weight ?? authUser.roleWeight;

    await this.cache.setJson(
      CacheKeys.session(rotated.sessionUuid),
      {
        userId: authUser.id,
        username: authUser.username,
        email: authUser.email,
        plan: authUser.plan,
        roleId: effective.primaryRole?.id ?? authUser.roleId,
        roleCode,
        roleWeight,
        permissions: effective.permissions,
        roleExpiresAt: effective.nearestRoleExpiresAt ?? null,
        sessionId: rotated.id,
        sessionUuid: rotated.sessionUuid,
        expiresAt: rotated.expiresAt,
        loginTime: rotated.loginTime,
      } satisfies CachedSessionPayload,
      ttlSeconds
    );

    const token = await this.jwtSigner.sign(
      {
        sub: String(authUser.id),
        jti: rotated.sessionUuid,
        username: authUser.username,
        role: roleCode,
      },
      ttlSeconds
    );

    return {
      token,
      expiresInSeconds: ttlSeconds,
      expiresAt: rotated.expiresAt,
    };
  }

  public async listUserSessions(userId: number): Promise<SessionRecord[]> {
    return this.sessionRepo.listByUserId(userId, 25);
  }

  public async listUserSessionsPaginated(
    userId: number,
    options?: { limit?: number; offset?: number }
  ): Promise<PaginatedResult<SessionRecord>> {
    return this.sessionRepo.listByUserIdPaginated(userId, options);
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
    await this.cache.del(CacheKeys.session(revokedUuid));
  }

  public async revokeOtherSessions(
    userId: number,
    currentSessionUuid: string
  ): Promise<number> {
    const revokedUuids = await this.sessionRepo.revokeAllForUser(
      userId,
      Date.now(),
      currentSessionUuid
    );
    await Promise.all(
      revokedUuids.map((uuid) => this.cache.del(CacheKeys.session(uuid)))
    );
    return revokedUuids.length;
  }

  public async markExpiredSessions(): Promise<number> {
    return this.sessionRepo.markExpiredSessions(Date.now());
  }
}
