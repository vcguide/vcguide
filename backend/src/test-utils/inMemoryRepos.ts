import { randomUUID } from "node:crypto";
import path from "node:path";
import bcrypt from "bcryptjs";
import { ConfigRegistry } from "../config/ConfigRegistry.js";
import type {
  AdminDatabaseDiagnostics,
  AdminErrorLogItem,
  AdminOverviewCounts,
  AdminPinRecord,
  AdminUserDetailRecord,
  AdminUserItem,
  AnalyticsEventInput,
  CategoryCountRecord,
  CheatCodeRecord,
  CreateUserRepoInput,
  IAdminOpsRepository,
  ICacheService,
  ICheatRepository,
  IChecklistRepository,
  ICommunityRepository,
  IDatabaseClient,
  IPasswordHasher,
  IPinRepository,
  IRoleRepository,
  ISessionRepository,
  ITelemetryRepository,
  IUserRepository,
  PaginatedResult,
  PinDetailRecord,
  PinSubmissionRecord,
  PinSummaryRecord,
  PinTipRecord,
  RegionCountRecord,
  RoleHistoryRecord,
  RoleRecord,
  SessionRecord,
  UserPersonalDataExport,
  UserPreferencesRecord,
  UserRecord,
} from "../domain/interfaces/index.js";

export function createInMemoryCache(): {
  cache: ICacheService;
  redisMap: Map<string, string>;
} {
  const redisMap = new Map<string, string>();
  const cache: ICacheService = {
    key: (...parts) => `gta6maps:${parts.join(":")}`,
    isCircuitOpen: () => false,
    getJson: async <T>(k: string) => {
      const v = redisMap.get(k);
      return v ? (JSON.parse(v) as T) : null;
    },
    setJson: async (k, val) => {
      redisMap.set(k, JSON.stringify(val));
    },
    setIfNotExists: async (k, val) => {
      if (redisMap.has(k)) return false;
      redisMap.set(k, JSON.stringify(val));
      return true;
    },
    del: async (k) => {
      redisMap.delete(k);
    },
    deleteByPrefix: async (prefix) => {
      let deleted = 0;
      for (const k of [...redisMap.keys()]) {
        if (k.startsWith(prefix)) {
          redisMap.delete(k);
          deleted += 1;
        }
      }
      return deleted;
    },
    checkRateLimit: async (_s, _id, limit) => ({
      allowed: true,
      remaining: limit - 1,
      resetAtEpochMs: Date.now() + 60_000,
    }),
    ping: async () => ({ ok: true, latencyMs: 1 }),
    close: async () => {},
  };
  return { cache, redisMap };
}

export function createInMemoryDatabase(ok = true): IDatabaseClient {
  return {
    ping: async () =>
      ok
        ? { ok: true, latencyMs: 1 }
        : { ok: false, latencyMs: 2, error: "DB offline" },
    queryRaw: async () => {},
    close: async () => {},
  };
}

export function createRealPasswordHasher(): IPasswordHasher {
  const dummyHash = bcrypt.hashSync("dummy_password_for_tests", 4);
  return {
    hash: async (plain) => bcrypt.hash(plain, 4),
    compare: async (plain, hashed) => bcrypt.compare(plain, hashed),
    compareDummy: async (plain) => {
      await bcrypt.compare(plain, dummyHash);
    },
  };
}

export function createInMemoryAuthDeps() {
  const now = Date.now();
  const rolesData: RoleRecord[] = [
    {
      id: 1,
      code: "member",
      namePt: "Membro",
      nameEn: "Member",
      prefix: "",
      colorHex: "#94a3b8",
      weight: 10,
      permissions: ["pins:read", "checklist:own"],
      isSystem: true,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 2,
      code: "admin",
      namePt: "Administrador",
      nameEn: "Administrator",
      prefix: "[ADMIN]",
      colorHex: "#ef4444",
      weight: 90,
      permissions: ["*"],
      isSystem: true,
      isDefault: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
  const usersData: UserRecord[] = [];
  const sessionsData: SessionRecord[] = [];
  const prefsMap = new Map<number, UserPreferencesRecord>();
  const userRolesMap = new Map<
    number,
    Array<{ roleId: number; status: string; expiresAt: number | null }>
  >();
  const roleHistoryData: RoleHistoryRecord[] = [];
  const { cache, redisMap } = createInMemoryCache();

  let nextUserId = 1;
  let nextSessionId = 1;
  let nextRoleId = 3;
  let nextRoleHistoryId = 1;

  const mergeIpHistory = (
    existing: UserRecord["ipHistory"],
    ip: string,
    at: number
  ) => {
    const clean = ip.trim();
    const filtered = existing.filter((e) => e.ip !== clean);
    return [{ ip: clean, lastSeenAt: at }, ...filtered].slice(0, 10);
  };

  const roleRepo: IRoleRepository = {
    findByCode: async (code) => rolesData.find((r) => r.code === code) ?? null,
    findById: async (id) => rolesData.find((r) => r.id === id) ?? null,
    findDefaultRole: async () =>
      rolesData.find((r) => r.isDefault) ?? rolesData[0] ?? null,
    listAll: async () => [...rolesData].sort((a, b) => b.weight - a.weight),
    create: async (input) => {
      const created: RoleRecord = {
        id: nextRoleId++,
        code: input.code,
        namePt: input.namePt,
        nameEn: input.nameEn ?? null,
        prefix: input.prefix ?? "",
        colorHex: input.colorHex ?? "#94a3b8",
        weight: input.weight,
        permissions: input.permissions,
        isSystem: input.isSystem ?? false,
        isDefault: input.isDefault ?? false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      rolesData.push(created);
      return created;
    },
    updateRole: async (id, input) => {
      const r = rolesData.find((item) => item.id === id);
      if (!r) return null;
      if (input.namePt !== undefined) r.namePt = input.namePt;
      if (input.nameEn !== undefined) r.nameEn = input.nameEn;
      if (input.prefix !== undefined) r.prefix = input.prefix;
      if (input.colorHex !== undefined) r.colorHex = input.colorHex;
      if (input.weight !== undefined) r.weight = input.weight;
      if (input.permissions !== undefined) r.permissions = input.permissions;
      if (input.isDefault !== undefined) r.isDefault = input.isDefault;
      r.updatedAt = Date.now();
      return r;
    },
    deleteCustomRole: async (id) => {
      const idx = rolesData.findIndex((r) => r.id === id && !r.isSystem);
      if (idx === -1) return false;
      if (usersData.some((u) => u.roleId === id)) return false;
      rolesData.splice(idx, 1);
      return true;
    },
    getUserEffectivePermissions: async (userId) => {
      const currentNow = Date.now();
      const user = usersData.find((u) => u.id === userId);
      const primary = user
        ? rolesData.find((r) => r.id === user.roleId) ?? null
        : null;
      const assignments = (userRolesMap.get(userId) ?? []).filter(
        (a) =>
          a.status === "active" &&
          (a.expiresAt === null || a.expiresAt > currentNow)
      );
      const set = new Map<number, RoleRecord>();
      if (primary) set.set(primary.id, primary);
      let nearestRoleExpiresAt: number | null = null;
      for (const a of assignments) {
        const found = rolesData.find((r) => r.id === a.roleId);
        if (found) set.set(found.id, found);
        if (
          a.expiresAt !== null &&
          a.expiresAt > currentNow &&
          (nearestRoleExpiresAt === null || a.expiresAt < nearestRoleExpiresAt)
        ) {
          nearestRoleExpiresAt = a.expiresAt;
        }
      }
      const activeRoles = [...set.values()].sort((a, b) => b.weight - a.weight);
      const perms = [...new Set(activeRoles.flatMap((r) => r.permissions))];
      return {
        primaryRole: primary,
        roles: activeRoles,
        permissions: perms,
        nearestRoleExpiresAt,
      };
    },
    assignRoleToUser: async ({
      userId,
      roleId,
      actorUserId,
      reason,
      expiresAt,
      makePrimary,
    }) => {
      const list = userRolesMap.get(userId) ?? [];
      const existing = list.find((a) => a.roleId === roleId);
      if (existing) {
        existing.status = "active";
        existing.expiresAt = expiresAt ?? null;
      } else {
        list.push({ roleId, status: "active", expiresAt: expiresAt ?? null });
      }
      userRolesMap.set(userId, list);
      if (makePrimary) {
        const u = usersData.find((x) => x.id === userId);
        if (u) u.roleId = roleId;
      }
      const role = rolesData.find((r) => r.id === roleId);
      const user = usersData.find((u) => u.id === userId);
      roleHistoryData.unshift({
        id: nextRoleHistoryId++,
        userId,
        username: user?.username ?? null,
        roleId,
        roleCode: role?.code ?? "",
        roleNamePt: role?.namePt ?? "",
        action: "granted",
        actorUserId,
        actorUsername: null,
        reason: reason ?? null,
        createdAt: Date.now(),
      });
    },
    revokeRoleFromUser: async ({ userId, roleId, actorUserId, reason }) => {
      const list = userRolesMap.get(userId) ?? [];
      const target = list.find((a) => a.roleId === roleId && a.status === "active");
      let changed = false;
      if (target) {
        target.status = "revoked";
        changed = true;
      }
      const user = usersData.find((u) => u.id === userId);
      if (user && user.roleId === roleId) {
        const defaultRole =
          rolesData.find((r) => r.isDefault && r.id !== roleId) ?? rolesData[0];
        if (defaultRole) {
          user.roleId = defaultRole.id;
          changed = true;
        }
      }
      if (!changed) return false;
      const role = rolesData.find((r) => r.id === roleId);
      roleHistoryData.unshift({
        id: nextRoleHistoryId++,
        userId,
        username: user?.username ?? null,
        roleId,
        roleCode: role?.code ?? "",
        roleNamePt: role?.namePt ?? "",
        action: "revoked",
        actorUserId,
        actorUsername: null,
        reason: reason ?? null,
        createdAt: Date.now(),
      });
      return true;
    },
    listRoleHistory: async (options) => {
      const limit = options?.limit ?? 50;
      const offset = options?.offset ?? 0;
      const filtered = options?.userId
        ? roleHistoryData.filter((h) => h.userId === options.userId)
        : roleHistoryData;
      return {
        items: filtered.slice(offset, offset + limit),
        total: filtered.length,
        limit,
        offset,
      };
    },
  };

  const sessionRepo: ISessionRepository = {
    create: async (input) => {
      const record: SessionRecord = {
        id: nextSessionId++,
        sessionUuid: randomUUID(),
        userId: input.userId,
        proxyId: input.proxyId,
        loginTime: input.loginTime,
        logoutTime: null,
        duration: null,
        status: "active",
        ip: input.ip,
        version: input.version,
        platform: input.platform,
        userAgent: input.userAgent,
        expiresAt: input.expiresAt,
        createdAt: input.loginTime,
        updatedAt: input.loginTime,
      };
      sessionsData.push(record);
      return record;
    },
    findByUuid: async (uuid) =>
      sessionsData.find((s) => s.sessionUuid === uuid) ?? null,
    listByUserId: async (userId, limit = 20) =>
      sessionsData
        .filter((s) => s.userId === userId)
        .sort((a, b) => b.loginTime - a.loginTime)
        .slice(0, limit),
    listByUserIdPaginated: async (userId, options) => {
      const limit = options?.limit ?? 20;
      const offset = options?.offset ?? 0;
      const all = sessionsData
        .filter((s) => s.userId === userId)
        .sort((a, b) => b.loginTime - a.loginTime);
      return {
        items: all.slice(offset, offset + limit),
        total: all.length,
        limit,
        offset,
      };
    },
    revokeByUuid: async (uuid, logoutTime) => {
      const s = sessionsData.find(
        (x) => x.sessionUuid === uuid && x.status === "active"
      );
      if (!s) return false;
      s.logoutTime = logoutTime;
      s.duration = logoutTime - s.loginTime;
      s.status = "revoked";
      s.updatedAt = logoutTime;
      return true;
    },
    revokeByIdForUser: async (sessionId, userId, logoutTime) => {
      const s = sessionsData.find(
        (x) => x.id === sessionId && x.userId === userId && x.status === "active"
      );
      if (!s) return null;
      s.logoutTime = logoutTime;
      s.duration = logoutTime - s.loginTime;
      s.status = "revoked";
      s.updatedAt = logoutTime;
      return s.sessionUuid;
    },
    listActiveUuidsByUserId: async (userId) => {
      const currentNow = Date.now();
      return sessionsData
        .filter(
          (s) =>
            s.userId === userId &&
            s.status === "active" &&
            s.expiresAt > currentNow
        )
        .map((s) => s.sessionUuid);
    },
    revokeAllForUser: async (userId, logoutTime, excludeSessionUuid) => {
      const uuids: string[] = [];
      for (const s of sessionsData) {
        if (
          s.userId === userId &&
          s.status === "active" &&
          s.sessionUuid !== excludeSessionUuid
        ) {
          s.logoutTime = logoutTime;
          s.duration = logoutTime - s.loginTime;
          s.status = "revoked";
          s.updatedAt = logoutTime;
          uuids.push(s.sessionUuid);
        }
      }
      return uuids;
    },
    rotateSessionUuid: async (sessionUuid, currentNow, newExpiresAt) => {
      const s = sessionsData.find(
        (x) =>
          x.sessionUuid === sessionUuid &&
          x.status === "active" &&
          x.expiresAt > currentNow
      );
      if (!s) return null;
      s.sessionUuid = randomUUID();
      s.expiresAt = newExpiresAt;
      s.updatedAt = currentNow;
      return { ...s };
    },
    markExpiredSessions: async (currentNow) => {
      let count = 0;
      for (const s of sessionsData) {
        if (s.status === "active" && s.expiresAt <= currentNow) {
          s.status = "expired";
          s.updatedAt = currentNow;
          count += 1;
        }
      }
      return count;
    },
    extendExpiration: async (uuid, newExpiresAt, ts) => {
      const s = sessionsData.find(
        (x) => x.sessionUuid === uuid && x.status === "active"
      );
      if (!s) return false;
      s.expiresAt = newExpiresAt;
      s.updatedAt = ts;
      return true;
    },
  };

  const userRepo: IUserRepository = {
    findById: async (id) => usersData.find((u) => u.id === id) ?? null,
    findByUsernameLower: async (username) => {
      const clean = username.trim().replace(/^@+/, "").toLowerCase();
      return usersData.find((u) => u.username.toLowerCase() === clean) ?? null;
    },
    findByEmailLower: async (email) => {
      const clean = email.trim().toLowerCase();
      return usersData.find((u) => u.email.toLowerCase() === clean) ?? null;
    },
    findByUsernameOrEmail: async (identifier) => {
      const clean = identifier.trim().replace(/^@+/, "").toLowerCase();
      return (
        usersData.find(
          (u) =>
            u.username.toLowerCase() === clean || u.email.toLowerCase() === clean
        ) ?? null
      );
    },
    createWithDefaults: async (input: CreateUserRepoInput) => {
      const ts = Date.now();
      const record: UserRecord = {
        id: nextUserId++,
        username: input.username,
        displayName: input.displayName ?? input.username,
        email: input.email.toLowerCase(),
        passwordHash: input.passwordHash,
        roleId: input.roleId,
        plan: input.plan,
        status: input.status,
        firstLogin: null,
        lastLogin: null,
        firstIp: input.ip,
        lastIp: input.ip,
        registeredIp: input.ip,
        ipHistory: [{ ip: input.ip, lastSeenAt: ts }],
        firstProxy: input.proxy,
        lastProxy: input.proxy,
        firstVersion: input.version,
        lastVersion: input.version,
        firstPlatform: input.platform,
        lastPlatform: input.platform,
        lastSessionId: null,
        preferredLanguage: input.preferredLanguage,
        avatarUrl: null,
        registeredAt: ts,
        createdAt: ts,
        updatedAt: ts,
      };
      usersData.push(record);
      userRolesMap.set(record.id, [
        { roleId: input.roleId, status: "active", expiresAt: null },
      ]);
      prefsMap.set(record.id, {
        userId: record.id,
        fastLogin: input.fastLogin,
        hideFoundPins: false,
        defaultMapLayer: "satellite",
        updatedAt: ts,
      });
      return record;
    },
    recordLoginActivity: async (input) => {
      const u = usersData.find((item) => item.id === input.userId)!;
      u.firstLogin = u.firstLogin ?? input.loginAt;
      u.lastLogin = input.loginAt;
      u.lastIp = input.ip;
      u.ipHistory = mergeIpHistory(u.ipHistory, input.ip, input.loginAt);
      u.firstProxy = u.firstProxy ?? input.proxy;
      u.lastProxy = input.proxy;
      u.lastVersion = input.version;
      u.lastPlatform = input.platform;
      u.lastSessionId = input.sessionId;
      u.updatedAt = input.loginAt;
      if (input.fastLogin !== undefined) {
        const pref = prefsMap.get(input.userId);
        if (pref) pref.fastLogin = input.fastLogin;
      }
      return u;
    },
    createSessionAndRecordLogin: async (input) => {
      const u = usersData.find((item) => item.id === input.userId);
      if (!u) {
        throw new Error(`User ${input.userId} not found during login.`);
      }
      const session = await sessionRepo.create({
        userId: input.userId,
        proxyId: input.proxyId,
        ip: input.ip,
        version: input.version,
        platform: input.platform,
        userAgent: input.userAgent,
        expiresAt: input.expiresAt,
        loginTime: input.loginTime,
      });
      u.firstLogin = u.firstLogin ?? input.loginTime;
      u.lastLogin = input.loginTime;
      u.lastIp = input.ip;
      u.ipHistory = mergeIpHistory(u.ipHistory, input.ip, input.loginTime);
      u.firstProxy = u.firstProxy ?? input.proxyId;
      u.lastProxy = input.proxyId;
      u.lastVersion = input.version;
      u.lastPlatform = input.platform;
      u.lastSessionId = session.id;
      u.updatedAt = input.loginTime;
      if (input.fastLogin !== undefined) {
        const pref = prefsMap.get(input.userId);
        if (pref) pref.fastLogin = input.fastLogin;
      }
      return { session, user: u };
    },
    getFastLoginPreference: async (userId) =>
      prefsMap.get(userId)?.fastLogin ?? true,
    getUserPreferences: async (userId) => prefsMap.get(userId) ?? null,
    updatePreferences: async (input) => {
      const u = usersData.find((item) => item.id === input.userId)!;
      if (input.preferredLanguage !== undefined) {
        u.preferredLanguage = input.preferredLanguage;
      }
      const pref = prefsMap.get(input.userId);
      if (pref) {
        if (input.hideFoundPins !== undefined)
          pref.hideFoundPins = input.hideFoundPins;
        if (input.fastLogin !== undefined) pref.fastLogin = input.fastLogin;
        if (input.defaultMapLayer !== undefined)
          pref.defaultMapLayer = input.defaultMapLayer;
        pref.updatedAt = input.updatedAt;
      }
      u.updatedAt = input.updatedAt;
      return u;
    },
    updateProfile: async (input) => {
      const u = usersData.find((item) => item.id === input.userId)!;
      if (input.displayName !== undefined) u.displayName = input.displayName;
      if (input.avatarUrl !== undefined) u.avatarUrl = input.avatarUrl;
      u.updatedAt = input.updatedAt;
      return u;
    },
    updatePasswordHash: async (input) => {
      const u = usersData.find((item) => item.id === input.userId);
      if (u) {
        u.passwordHash = input.passwordHash;
        u.updatedAt = input.updatedAt;
      }
    },
    exportUserData: async (userId): Promise<UserPersonalDataExport | null> => {
      const u = usersData.find((item) => item.id === userId);
      if (!u) return null;
      const { passwordHash: _omitted, ...safeUser } = u;
      void _omitted;
      const prefs = prefsMap.get(userId) ?? null;
      return {
        exportedAt: Date.now(),
        user: safeUser,
        preferences: prefs
          ? {
              fastLogin: prefs.fastLogin,
              hideFoundPins: prefs.hideFoundPins,
              defaultMapLayer: prefs.defaultMapLayer,
              updatedAt: prefs.updatedAt,
            }
          : null,
        sessions: sessionsData
          .filter((s) => s.userId === userId)
          .map((s) => ({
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
        pinTips: [],
        videoVotes: [],
        tipVotes: [],
        oauthAccounts: [],
        roleHistory: [],
        createdOutfits: [],
        savedOutfitIds: [],
        outfitVotes: [],
        garageVehicleIds: [],
        easterEggProgress: [],
      };
    },
    deleteUserById: async (userId) => {
      const idx = usersData.findIndex((item) => item.id === userId);
      if (idx === -1) return false;
      usersData.splice(idx, 1);
      prefsMap.delete(userId);
      for (let i = sessionsData.length - 1; i >= 0; i--) {
        if (sessionsData[i]?.userId === userId) {
          sessionsData.splice(i, 1);
        }
      }
      return true;
    },
    getAdminUserDetail: async (
      userId
    ): Promise<AdminUserDetailRecord | null> => {
      const u = usersData.find((item) => item.id === userId);
      if (!u) return null;
      const role = rolesData.find((r) => r.id === u.roleId);
      return {
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        email: u.email,
        status: u.status,
        plan: u.plan,
        roleCode: role?.code ?? "member",
        roleNamePt: role?.namePt ?? "Membro",
        roleColorHex: role?.colorHex ?? "#94a3b8",
        firstLogin: u.firstLogin,
        lastLogin: u.lastLogin,
        firstIp: u.firstIp,
        lastIp: u.lastIp,
        registeredIp: u.registeredIp,
        ipHistory: u.ipHistory,
        firstPlatform: u.firstPlatform,
        lastPlatform: u.lastPlatform,
        firstVersion: u.firstVersion,
        lastVersion: u.lastVersion,
        preferredLanguage: u.preferredLanguage,
        avatarUrl: u.avatarUrl,
        registeredAt: u.registeredAt,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
        roles: [],
        stats: {
          activeSessionsCount: sessionsData.filter(
            (s) => s.userId === userId && s.status === "active"
          ).length,
          checklistCount: 0,
          submissionsCount: 0,
        },
      };
    },
    updateUserStatus: async (userId, status) => {
      const u = usersData.find((item) => item.id === userId);
      if (!u) return false;
      u.status = status;
      u.updatedAt = Date.now();
      return true;
    },
    updateUserPlan: async (userId, plan) => {
      const u = usersData.find((item) => item.id === userId);
      if (!u) return false;
      u.plan = plan;
      u.updatedAt = Date.now();
      return true;
    },
  };

  return {
    userRepo,
    sessionRepo,
    roleRepo,
    cache,
    redisMap,
    usersData,
    sessionsData,
    rolesData,
    passwordHasher: createRealPasswordHasher(),
  };
}

export function createInMemoryMapDeps(configDir?: string) {
  const resolvedDir =
    configDir ?? path.resolve(import.meta.dirname, "../../../config");
  const registry = new ConfigRegistry(resolvedDir);
  const categoriesBySlug = new Map(
    registry.getCategoriesConfig().categories.map((c) => [c.slug, c])
  );
  const regionsBySlug = new Map(
    registry.getRegionsConfig().regions.map((r) => [r.slug, r])
  );

  const now = Date.now();
  const detailRecords: Array<PinDetailRecord & { status: string }> = registry
    .getPinsSeedConfig()
    .pins.map((item, idx) => {
      const cat = categoriesBySlug.get(item.categorySlug);
      const reg = regionsBySlug.get(item.regionSlug);
      const videos = (item.videos ?? []).map((v, vIdx) => ({
        id: idx * 10 + vIdx + 1,
        provider: v.provider,
        videoId: v.videoId,
        originalUrl: v.originalUrl,
        startSeconds: v.startSeconds,
        titlePt: v.titlePt,
        creatorName: v.creatorName,
        creatorChannelUrl: v.creatorChannelUrl ?? null,
        thumbnailUrl: null,
        votesCount: 1,
      }));
      return {
        id: idx + 1,
        slug: item.slug,
        titlePt: item.titlePt,
        titleEn: item.titleEn ?? null,
        descriptionPt: item.descriptionPt,
        howToReachPt: item.howToReachPt ?? null,
        floridaRefPt: item.floridaRefPt ?? null,
        screenshotUrl: item.screenshotUrl ?? null,
        gamePhotoUrl: item.gamePhotoUrl ?? null,
        realPhotoUrl: item.realPhotoUrl ?? null,
        categorySlug: item.categorySlug,
        categoryNamePt: cat?.namePt ?? item.categorySlug,
        iconKey: cat?.iconKey ?? "landmark",
        colorHex: cat?.colorHex ?? "#ec4899",
        regionSlug: item.regionSlug,
        regionNamePt: reg?.namePt ?? item.regionSlug,
        x: item.x,
        y: item.y,
        elevationHint: item.elevationHint,
        verified: item.verified,
        status: "published",
        hasVideo: videos.length > 0,
        videoCount: videos.length,
        createdAt: now,
        updatedAt: now,
        videos,
      };
    });

  const userChecklistsMap = new Map<number, Set<number>>();
  const { cache, redisMap } = createInMemoryCache();
  let nextPinId = detailRecords.length + 1;

  const toSummary = (item: PinDetailRecord): PinSummaryRecord => ({
    id: item.id,
    slug: item.slug,
    titlePt: item.titlePt,
    titleEn: item.titleEn,
    descriptionPt: item.descriptionPt,
    categorySlug: item.categorySlug,
    categoryNamePt: item.categoryNamePt,
    iconKey: item.iconKey,
    colorHex: item.colorHex,
    regionSlug: item.regionSlug,
    regionNamePt: item.regionNamePt,
    x: item.x,
    y: item.y,
    elevationHint: item.elevationHint,
    verified: item.verified,
    hasVideo: item.hasVideo,
    videoCount: item.videoCount,
  });

  const pinRepo: IPinRepository = {
    listPublishedPins: async (): Promise<PinSummaryRecord[]> =>
      detailRecords
        .filter((item) => item.status === "published")
        .map(toSummary),
    findPublishedIdBySlug: async (slug) =>
      detailRecords.find((item) => item.slug === slug && item.status === "published")
        ?.id ?? null,
    findPublishedBySlug: async (slug) =>
      detailRecords.find(
        (item) => item.slug === slug && item.status === "published"
      ) ?? null,
    findExistingPinIds: async (ids) => {
      const valid = new Set(
        detailRecords
          .filter((item) => item.status === "published")
          .map((item) => item.id)
      );
      return ids.filter((id) => valid.has(id));
    },
    listCategoryCounts: async (): Promise<CategoryCountRecord[]> => {
      const counts = new Map<string, number>();
      for (const item of detailRecords) {
        if (item.status !== "published") continue;
        counts.set(item.categorySlug, (counts.get(item.categorySlug) ?? 0) + 1);
      }
      return registry.getCategoriesConfig().categories.map((cat) => ({
        slug: cat.slug,
        count: counts.get(cat.slug) ?? 0,
      }));
    },
    listRegionCounts: async (): Promise<RegionCountRecord[]> => {
      const counts = new Map<string, number>();
      for (const item of detailRecords) {
        if (item.status !== "published" || !item.regionSlug) continue;
        counts.set(item.regionSlug, (counts.get(item.regionSlug) ?? 0) + 1);
      }
      return registry.getRegionsConfig().regions.map((reg) => ({
        slug: reg.slug,
        count: counts.get(reg.slug) ?? 0,
      }));
    },
    updatePinMedia: async (input) => {
      const target = detailRecords.find((item) => item.slug === input.slug);
      if (!target) return null;
      if (input.gamePhotoUrl !== undefined)
        target.gamePhotoUrl = input.gamePhotoUrl;
      if (input.realPhotoUrl !== undefined)
        target.realPhotoUrl = input.realPhotoUrl;
      if (input.screenshotUrl !== undefined)
        target.screenshotUrl = input.screenshotUrl;
      target.updatedAt = Date.now();
      return target;
    },
    listAdminPins: async (filter): Promise<PaginatedResult<AdminPinRecord>> => {
      const limit = filter?.limit ?? 50;
      const offset = filter?.offset ?? 0;
      const filtered = detailRecords.filter((p) => {
        if (filter?.status && filter.status !== "ALL" && p.status !== filter.status)
          return false;
        if (filter?.categorySlug && p.categorySlug !== filter.categorySlug)
          return false;
        if (filter?.regionSlug && p.regionSlug !== filter.regionSlug)
          return false;
        return true;
      });
      return {
        items: filtered.slice(offset, offset + limit).map((p) => ({
          ...toSummary(p),
          status: p.status,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
        })),
        total: filtered.length,
        limit,
        offset,
      };
    },
    createPin: async (input) => {
      const cat = categoriesBySlug.get(input.categorySlug);
      const reg = input.regionSlug ? regionsBySlug.get(input.regionSlug) : null;
      const ts = Date.now();
      const created: PinDetailRecord & { status: string } = {
        id: nextPinId++,
        slug: input.slug,
        titlePt: input.titlePt,
        titleEn: input.titleEn ?? null,
        descriptionPt: input.descriptionPt ?? null,
        howToReachPt: input.howToReachPt ?? null,
        floridaRefPt: input.floridaRefPt ?? null,
        screenshotUrl: input.screenshotUrl ?? null,
        gamePhotoUrl: input.gamePhotoUrl ?? null,
        realPhotoUrl: input.realPhotoUrl ?? null,
        categorySlug: input.categorySlug,
        categoryNamePt: cat?.namePt ?? input.categorySlug,
        iconKey: cat?.iconKey ?? "landmark",
        colorHex: cat?.colorHex ?? "#ec4899",
        regionSlug: input.regionSlug ?? null,
        regionNamePt: reg?.namePt ?? null,
        x: input.x,
        y: input.y,
        elevationHint: input.elevationHint ?? "ground",
        verified: input.verified ?? false,
        status: input.status ?? "published",
        hasVideo: false,
        videoCount: 0,
        createdAt: ts,
        updatedAt: ts,
        videos: [],
      };
      detailRecords.push(created);
      return created;
    },
    updatePin: async (id, input) => {
      const target = detailRecords.find((p) => p.id === id);
      if (!target) return null;
      if (input.titlePt !== undefined) target.titlePt = input.titlePt;
      if (input.titleEn !== undefined) target.titleEn = input.titleEn;
      if (input.descriptionPt !== undefined)
        target.descriptionPt = input.descriptionPt;
      if (input.status !== undefined) target.status = input.status;
      if (input.verified !== undefined) target.verified = input.verified;
      target.updatedAt = Date.now();
      return target;
    },
    archivePin: async (id) => {
      const target = detailRecords.find((p) => p.id === id);
      if (!target) return false;
      target.status = "archived";
      target.updatedAt = Date.now();
      return true;
    },
    deletePinHard: async (id) => {
      const idx = detailRecords.findIndex((p) => p.id === id);
      if (idx === -1) return false;
      detailRecords.splice(idx, 1);
      return true;
    },
  };

  const checklistRepo: IChecklistRepository = {
    getFoundPinIds: async (userId) =>
      [...(userChecklistsMap.get(userId) ?? [])].sort((a, b) => a - b),
    addFoundPin: async (userId, pinId) => {
      const set = userChecklistsMap.get(userId) ?? new Set<number>();
      set.add(pinId);
      userChecklistsMap.set(userId, set);
    },
    removeFoundPin: async (userId, pinId) => {
      const set = userChecklistsMap.get(userId);
      if (!set) return false;
      return set.delete(pinId);
    },
    mergeFoundPins: async (userId, pinIds) => {
      const set = userChecklistsMap.get(userId) ?? new Set<number>();
      for (const id of pinIds) set.add(id);
      userChecklistsMap.set(userId, set);
      return [...set].sort((a, b) => a - b);
    },
    replaceFoundPins: async (userId, pinIds) => {
      const set = new Set<number>(pinIds);
      userChecklistsMap.set(userId, set);
      return [...set].sort((a, b) => a - b);
    },
  };

  return { registry, pinRepo, checklistRepo, cache, redisMap, detailRecords };
}

export function createInMemoryCheatRepo(
  registry: ConfigRegistry
): ICheatRepository {
  const now = Date.now();
  const rows: CheatCodeRecord[] = registry
    .getCheatsSeedConfig()
    .cheats.map((c, idx) => ({
      id: idx + 1,
      slug: c.slug,
      titlePt: c.titlePt,
      effectPt: c.effectPt,
      category: c.category,
      codePs5: c.codePs5 ?? null,
      codeXbox: c.codeXbox ?? null,
      codePc: c.codePc ?? null,
      phoneNumber: c.phoneNumber ?? null,
      verified: c.verified ?? false,
      createdAt: now,
      updatedAt: now,
    }));
  let nextId = rows.length + 1;

  return {
    listAll: async () => [...rows],
    findBySlug: async (slug) => rows.find((c) => c.slug === slug) ?? null,
    createCheat: async (input) => {
      const created: CheatCodeRecord = {
        id: nextId++,
        slug: input.slug,
        titlePt: input.titlePt,
        effectPt: input.effectPt,
        category: input.category,
        codePs5: input.codePs5 ?? null,
        codeXbox: input.codeXbox ?? null,
        codePc: input.codePc ?? null,
        phoneNumber: input.phoneNumber ?? null,
        verified: input.verified ?? false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      rows.push(created);
      return created;
    },
    updateCheat: async (slug, input) => {
      const target = rows.find((c) => c.slug === slug);
      if (!target) return null;
      Object.assign(target, input, { updatedAt: Date.now() });
      return target;
    },
    deleteCheat: async (slug) => {
      const idx = rows.findIndex((c) => c.slug === slug);
      if (idx === -1) return false;
      rows.splice(idx, 1);
      return true;
    },
  };
}

export function createInMemoryCommunityRepo(): ICommunityRepository {
  const submissions: PinSubmissionRecord[] = [];
  const tips: PinTipRecord[] = [];
  const tipVotes = new Map<number, number>();
  let nextSubId = 1;
  let nextTipId = 1;

  return {
    createVideoWithSubmission: async (input) => ({
      video: {
        id: 999,
        provider: input.provider,
        videoId: input.videoId,
        originalUrl: input.originalUrl,
        startSeconds: input.startSeconds,
        titlePt: input.titlePt,
        creatorName: input.creatorName,
        creatorChannelUrl: input.creatorChannelUrl,
        thumbnailUrl: input.thumbnailUrl,
        votesCount: 1,
      },
      submissionId: nextSubId++,
      status: input.status,
    }),
    createPhotoSubmission: async (input) => ({
      submissionId: nextSubId++,
      status: input.status,
      kind: input.kind,
      photoUrl: input.photoUrl,
    }),
    createNewPinSubmission: async (input) => {
      const id = nextSubId++;
      submissions.push({
        id,
        targetPinId: null,
        targetPinSlug: null,
        targetPinTitlePt: null,
        submissionType: "new_pin",
        payload: { ...input },
        status: "pending",
        moderatorNotes: null,
        submittedByUserId: input.submittedByUserId,
        submittedByUsername: null,
        reviewedByUserId: null,
        createdAt: Date.now(),
        reviewedAt: null,
      });
      return { submissionId: id, status: "pending" };
    },
    publishDirectPin: async (input) => ({
      pinId: 9999,
      pinSlug: input.slug,
    }),
    incrementVideoVotes: async (videoId) => ({
      videoId,
      pinSlug: "gps-ammu-nation-1",
      votesCount: 2,
    }),
    removeVideoVote: async (videoId) => ({
      videoId,
      pinSlug: "gps-ammu-nation-1",
      votesCount: 1,
    }),
    deleteVideo: async () => ({ pinSlug: "gps-ammu-nation-1" }),
    listSubmissions: async (status) =>
      status ? submissions.filter((s) => s.status === status) : submissions,
    findSubmissionById: async (id) =>
      submissions.find((s) => s.id === id) ?? null,
    listSubmissionsPaginated: async (options) => {
      const limit = options?.limit ?? 50;
      const offset = options?.offset ?? 0;
      const filtered = options?.status
        ? submissions.filter((s) => s.status === options.status)
        : submissions;
      return {
        items: filtered.slice(offset, offset + limit),
        total: filtered.length,
        limit,
        offset,
      };
    },
    listUserSubmissions: async (userId) =>
      submissions.filter((s) => s.submittedByUserId === userId),
    cancelPendingSubmission: async (submissionId, userId) => {
      const idx = submissions.findIndex(
        (s) =>
          s.id === submissionId &&
          s.submittedByUserId === userId &&
          s.status === "pending"
      );
      if (idx === -1) return false;
      submissions.splice(idx, 1);
      return true;
    },
    reviewSubmission: async () => null,
    getPublicUserProfile: async (username) => ({
      id: 1,
      username: username.replace(/^@+/, ""),
      displayName: username,
      avatarUrl: null,
      plan: "free",
      createdAt: Date.now(),
      role: {
        code: "member",
        namePt: "Membro",
        prefix: "",
        colorHex: "#94a3b8",
      },
      stats: {
        foundPinsCount: 3,
        totalPinsCount: 2836,
        completionPercent: 0.1,
        approvedPhotosCount: 1,
        approvedVideosCount: 1,
      },
      recentContributions: [],
    }),
    listPinTips: async (pinId) => tips.filter((t) => t.pinId === pinId),
    createPinTip: async (input) => {
      const created: PinTipRecord = {
        id: nextTipId++,
        pinId: input.pinId,
        content: input.content,
        votesCount: 1,
        authorUsername: input.authorUsername ?? null,
        createdAt: Date.now(),
      };
      tips.push(created);
      tipVotes.set(created.id, 1);
      return created;
    },
    updateTip: async (tipId, _userId, content) => {
      const found = tips.find((t) => t.id === tipId);
      if (!found) return null;
      found.content = content;
      return found;
    },
    deleteTip: async (tipId) => {
      const idx = tips.findIndex((t) => t.id === tipId);
      if (idx === -1) return false;
      tips.splice(idx, 1);
      return true;
    },
    incrementTipVotes: async (tipId) => {
      const found = tips.find((t) => t.id === tipId);
      if (!found) return null;
      found.votesCount += 1;
      return { tipId: found.id, votesCount: found.votesCount };
    },
    removeTipVote: async (tipId) => {
      const found = tips.find((t) => t.id === tipId);
      if (!found) return null;
      found.votesCount = Math.max(0, found.votesCount - 1);
      return { tipId: found.id, votesCount: found.votesCount };
    },
  };
}

export function createInMemoryTelemetryRepo(): ITelemetryRepository {
  return {
    insertEventsBatch: async (events: AnalyticsEventInput[]) => events.length,
    insertApiRequestLog: async () => {},
    insertApiRequestLogsBatch: async () => {},
    pruneOldLogs: async () => ({ deletedAnalytics: 0, deletedApiLogs: 0 }),
  };
}

export function createInMemoryAdminOpsRepo(): IAdminOpsRepository {
  return {
    getOverviewCounts: async (): Promise<AdminOverviewCounts> => ({
      usersCount: 0,
      activeSessionsCount: 0,
      publishedPinsCount: 0,
      pendingSubmissionsCount: 0,
      openErrorsCount: 0,
      tipsCount: 0,
      analyticsEvents24h: 0,
    }),
    getDatabaseDiagnostics: async (): Promise<AdminDatabaseDiagnostics> => ({
      databaseName: "mock",
      databaseSizeBytes: 0,
      databaseSizePretty: "0 bytes",
      postgresVersion: "16",
      activeConnections: 0,
      idleConnections: 0,
      pool: { totalCount: 0, idleCount: 0, waitingCount: 0 },
      tables: [],
    }),
    listErrorLogs: async (): Promise<AdminErrorLogItem[]> => [],
    listErrorLogsPaginated: async (options): Promise<PaginatedResult<AdminErrorLogItem>> => ({
      items: [],
      total: 0,
      limit: options?.limit ?? 60,
      offset: options?.offset ?? 0,
    }),
    resolveErrorLog: async () => false,
    updateErrorLogStatus: async () => false,
    listUsers: async (): Promise<AdminUserItem[]> => [],
    listUsersPaginated: async (options): Promise<PaginatedResult<AdminUserItem>> => ({
      items: [],
      total: 0,
      limit: options?.limit ?? 50,
      offset: options?.offset ?? 0,
    }),
  };
}
