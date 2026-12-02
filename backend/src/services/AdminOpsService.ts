import { CacheKeys } from "../config/CacheKeys.js";
import { NotFoundError, ValidationError } from "../domain/errors/AppError.js";
import type {
  AdminDatabaseDiagnostics,
  AdminErrorLogItem,
  AdminOverviewCounts,
  AdminUserDetailRecord,
  AdminUserItem,
  IAdminOpsRepository,
  IAdminOpsService,
  ICacheService,
  IDatabaseClient,
  IRedisInspector,
  ISessionRepository,
  IUserRepository,
  PaginatedResult,
} from "../domain/interfaces/index.js";

export class AdminOpsService implements IAdminOpsService {
  private readonly repo: IAdminOpsRepository | null;
  private readonly database: IDatabaseClient;
  private readonly cache: ICacheService;
  private readonly redisInspector: IRedisInspector | null;
  private readonly userRepo: IUserRepository | null;
  private readonly sessionRepo: ISessionRepository | null;

  constructor(
    repo: IAdminOpsRepository | null,
    database: IDatabaseClient,
    cache: ICacheService,
    redisInspector: IRedisInspector | null = null,
    userRepo: IUserRepository | null = null,
    sessionRepo: ISessionRepository | null = null
  ) {
    this.repo = repo;
    this.database = database;
    this.cache = cache;
    this.redisInspector = redisInspector;
    this.userRepo = userRepo;
    this.sessionRepo = sessionRepo;
  }

  public async getOverview(): Promise<{
    uptimeSeconds: number;
    memoryRssMb: number;
    postgres: { ok: boolean; latencyMs: number; error?: string };
    redis: {
      ok: boolean;
      latencyMs: number;
      circuitOpen: boolean;
      error?: string;
    };
    counts: AdminOverviewCounts;
  }> {
    const [pgPing, redisPing, counts] = await Promise.all([
      this.database.ping(),
      this.cache.ping(),
      this.repo
        ? this.repo.getOverviewCounts()
        : Promise.resolve<AdminOverviewCounts>({
            usersCount: 0,
            activeSessionsCount: 0,
            onlineSessionsCount: 0,
            publishedPinsCount: 0,
            pendingSubmissionsCount: 0,
            openErrorsCount: 0,
            tipsCount: 0,
            analyticsEvents24h: 0,
          }),
    ]);

    return {
      uptimeSeconds: Math.floor(process.uptime()),
      memoryRssMb: Math.round((process.memoryUsage().rss / 1024 / 1024) * 10) / 10,
      postgres: pgPing,
      redis: {
        ...redisPing,
        circuitOpen: this.cache.isCircuitOpen(),
      },
      counts,
    };
  }

  public async getRedisInspector(pattern?: string) {
    const cleanPattern = pattern?.trim();
    if (cleanPattern && !cleanPattern.startsWith("gta6maps:")) {
      throw new ValidationError(undefined, [
        {
          name: "pattern",
          reason: "O padrão de busca deve iniciar com o prefixo gta6maps:.",
        },
      ]);
    }
    if (this.redisInspector) {
      const [stats, keys] = await Promise.all([
        this.redisInspector.getAdminStats(),
        this.redisInspector.scanKeys(cleanPattern || "gta6maps:*", 80),
      ]);
      return { stats, keys };
    }
    return {
      stats: {
        connected: !this.cache.isCircuitOpen(),
        circuitOpen: this.cache.isCircuitOpen(),
        latencyMs: 0,
        version: "mock",
        uptimeSeconds: 0,
        usedMemoryHuman: "0B",
        usedMemoryPeakHuman: "0B",
        connectedClients: 0,
        totalKeys: 0,
        keyspaceHits: 0,
        keyspaceMisses: 0,
        hitRatePercent: 100,
      },
      keys: [] as Array<{ key: string; ttlSeconds: number; type: string }>,
    };
  }

  public async deleteRedisKey(key: string): Promise<void> {
    if (!key.startsWith("gta6maps:")) {
      throw new ValidationError(undefined, [
        { name: "key", reason: "A chave deve iniciar com o prefixo gta6maps:." },
      ]);
    }
    await this.cache.del(key);
  }

  public async flushRedisPrefix(prefix: string): Promise<{ deletedCount: number }> {
    if (!prefix.startsWith("gta6maps:")) {
      throw new ValidationError(undefined, [
        { name: "prefix", reason: "O prefixo deve iniciar com gta6maps:." },
      ]);
    }
    const deletedCount = await this.cache.deleteByPrefix(prefix);
    return { deletedCount };
  }

  public async getDatabaseDiagnostics(): Promise<AdminDatabaseDiagnostics> {
    if (!this.repo) {
      return {
        databaseName: "mock",
        databaseSizeBytes: 0,
        databaseSizePretty: "0 bytes",
        postgresVersion: "16",
        activeConnections: 0,
        idleConnections: 0,
        pool: { totalCount: 0, idleCount: 0, waitingCount: 0 },
        tables: [],
      };
    }
    return this.repo.getDatabaseDiagnostics();
  }

  public async listErrorLogs(status?: string): Promise<AdminErrorLogItem[]> {
    if (!this.repo) return [];
    return this.repo.listErrorLogs(status, 80);
  }

  public async listErrorLogsPaginated(options?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<AdminErrorLogItem>> {
    if (!this.repo) {
      return {
        items: [],
        total: 0,
        limit: options?.limit ?? 50,
        offset: options?.offset ?? 0,
      };
    }
    return this.repo.listErrorLogsPaginated(options);
  }

  public async resolveErrorLog(id: number): Promise<void> {
    await this.updateErrorLogStatus(id, "RESOLVED");
  }

  public async updateErrorLogStatus(
    id: number,
    status: "OPEN" | "RESOLVED" | "IGNORED"
  ): Promise<void> {
    if (!this.repo) return;
    const ok = await this.repo.updateErrorLogStatus(id, status);
    if (!ok) {
      throw new NotFoundError("error.log.not_found");
    }
  }

  public async listUsers(query?: string): Promise<AdminUserItem[]> {
    if (!this.repo) return [];
    return this.repo.listUsers(query, 60);
  }

  public async listUsersPaginated(options?: {
    query?: string;
    status?: string;
    plan?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<AdminUserItem>> {
    if (!this.repo) {
      return {
        items: [],
        total: 0,
        limit: options?.limit ?? 50,
        offset: options?.offset ?? 0,
      };
    }
    return this.repo.listUsersPaginated(options);
  }

  public async getUserDetail(userId: number): Promise<AdminUserDetailRecord> {
    if (!this.userRepo) {
      throw new NotFoundError("user.error.not_found");
    }
    const detail = await this.userRepo.getAdminUserDetail(userId);
    if (!detail) {
      throw new NotFoundError("user.error.not_found");
    }
    return detail;
  }

  public async updateUserStatus(
    userId: number,
    status: "active" | "pending_verification" | "suspended" | "banned" | "deleted"
  ): Promise<void> {
    if (!this.userRepo) {
      throw new NotFoundError("user.error.not_found");
    }
    const ok = await this.userRepo.updateUserStatus(userId, status);
    if (!ok) {
      throw new NotFoundError("user.error.not_found");
    }
    if (
      this.sessionRepo &&
      (status === "suspended" || status === "banned" || status === "deleted")
    ) {
      const revoked = await this.sessionRepo.revokeAllForUser(
        userId,
        Date.now()
      );
      await Promise.all(
        revoked.map((uuid) => this.cache.del(CacheKeys.session(uuid)))
      );
    }
  }

  public async updateUserPlan(
    userId: number,
    plan: "free" | "vip" | "administration"
  ): Promise<void> {
    if (!this.userRepo) {
      throw new NotFoundError("user.error.not_found");
    }
    const ok = await this.userRepo.updateUserPlan(userId, plan);
    if (!ok) {
      throw new NotFoundError("user.error.not_found");
    }
  }
}
