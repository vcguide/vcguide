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
  AuthVerificationCodeRecord,
  CategoryCountRecord,
  CharacterCode,
  CheatCodeRecord,
  CreateUserRepoInput,
  EasterEggGuideDetailRecord,
  EasterEggGuideSummaryRecord,
  EasterEggStepRecord,
  GarageEntryRecord,
  IAdminOpsRepository,
  IAuthVerificationCodeRepository,
  ICacheService,
  ICheatRepository,
  IChecklistRepository,
  ICommunityRepository,
  IDatabaseClient,
  IEasterEggRepository,
  IFashionRepository,
  IMailService,
  IPasswordHasher,
  IPersonalNoteRepository,
  IPinRepository,
  IProgressRepository,
  IRoleRepository,
  ISessionRepository,
  ITelemetryRepository,
  IUserRepository,
  IVehicleRepository,
  OutfitDetailRecord,
  OutfitItemDetailRecord,
  OutfitRecord,
  PaginatedResult,
  PersonalNoteRecord,
  PersonalNoteTargetType,
  PinDetailRecord,
  PinSubmissionRecord,
  PinSummaryRecord,
  SaveSlotRecord,
  SendMailInput,
  UserProgressEntryRecord,
  PinTipRecord,
  PinVideoRecord,
  RegionCountRecord,
  RoleHistoryRecord,
  RoleRecord,
  SessionRecord,
  StoreItemRecord,
  UserEasterEggStepProgressRecord,
  UserPersonalDataExport,
  UserPreferencesRecord,
  UserRecord,
  VehicleRecord,
} from "../domain/interfaces/index.js";
import { EmailTemplateRenderer } from "../infrastructure/mail/EmailTemplateRenderer.js";
import { TranslationService } from "../shared/translations/TranslationService.js";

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

export function createInMemoryAuthVerificationCodeRepo(): {
  verificationCodeRepo: IAuthVerificationCodeRepository;
  verificationCodesData: AuthVerificationCodeRecord[];
} {
  const verificationCodesData: AuthVerificationCodeRecord[] = [];
  let nextId = 1;

  const verificationCodeRepo: IAuthVerificationCodeRepository = {
    createAndInvalidatePrevious: async (input) => {
      for (const item of verificationCodesData) {
        if (
          item.userId === input.userId &&
          item.purpose === input.purpose &&
          item.consumedAt === null
        ) {
          item.consumedAt = input.now;
        }
      }
      const record: AuthVerificationCodeRecord = {
        id: nextId++,
        userId: input.userId,
        purpose: input.purpose,
        codeHash: input.codeHash,
        attempts: 0,
        maxAttempts: input.maxAttempts,
        expiresAt: input.expiresAt,
        consumedAt: null,
        createdIp: input.createdIp,
        createdAt: input.now,
      };
      verificationCodesData.push(record);
      return { ...record };
    },
    findLatestActive: async (userId, purpose, now) => {
      const match = [...verificationCodesData]
        .reverse()
        .find(
          (x) =>
            x.userId === userId &&
            x.purpose === purpose &&
            x.consumedAt === null &&
            x.expiresAt > now
        );
      return match ? { ...match } : null;
    },
    findLatestByUserAndPurpose: async (userId, purpose) => {
      const match = [...verificationCodesData]
        .reverse()
        .find((x) => x.userId === userId && x.purpose === purpose);
      return match ? { ...match } : null;
    },
    incrementAttempts: async (id) => {
      const match = verificationCodesData.find((x) => x.id === id);
      if (!match) return 0;
      match.attempts += 1;
      return match.attempts;
    },
    markConsumed: async (id, consumedAt) => {
      const match = verificationCodesData.find(
        (x) => x.id === id && x.consumedAt === null
      );
      if (!match) return false;
      match.consumedAt = consumedAt;
      return true;
    },
    invalidateAllForUser: async (userId, purpose, consumedAt) => {
      let count = 0;
      for (const item of verificationCodesData) {
        if (
          item.userId === userId &&
          item.purpose === purpose &&
          item.consumedAt === null
        ) {
          item.consumedAt = consumedAt;
          count += 1;
        }
      }
      return count;
    },
    deleteExpired: async (olderThanEpochMs) => {
      let count = 0;
      for (let i = verificationCodesData.length - 1; i >= 0; i -= 1) {
        if (verificationCodesData[i]!.expiresAt < olderThanEpochMs) {
          verificationCodesData.splice(i, 1);
          count += 1;
        }
      }
      return count;
    },
  };

  return { verificationCodeRepo, verificationCodesData };
}

export function createInMemoryMailService(options?: {
  configured?: boolean;
  failNextSend?: boolean;
}) {
  const sentEmails: Array<SendMailInput & { messageId: string }> = [];
  let seq = 1;
  let configured = options?.configured ?? true;
  let failNextSend = options?.failNextSend ?? false;

  const mailService: IMailService & {
    setConfigured: (next: boolean) => void;
    setFailNextSend: (next: boolean) => void;
  } = {
    isConfigured: () => configured,
    setConfigured: (next: boolean) => {
      configured = next;
    },
    setFailNextSend: (next: boolean) => {
      failNextSend = next;
    },
    send: async (input) => {
      if (!configured) {
        return { delivered: false, provider: "noop" };
      }
      if (failNextSend) {
        failNextSend = false;
        throw new Error("Simulated SMTP transport failure");
      }
      const messageId = `test-msg-${seq++}@vcguide.com.br`;
      sentEmails.push({ ...input, messageId });
      return {
        delivered: true,
        provider: "smtp",
        messageId,
      };
    },
  };

  return { mailService, sentEmails };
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
      permissions: [
        "pins:read",
        "checklist:own",
        "pins:submit",
        "videos:submit",
        "tips:submit",
        "fashion:submit_item",
        "outfits:create",
        "outfits:vote",
        "vehicles:track",
        "vehicles:submit",
        "easter_eggs:track",
        "easter_eggs:submit",
        "easter_eggs:submit_step",
      ],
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
        displayNameUpdatedAt: null,
        usernameUpdatedAt: null,
        emailUpdatedAt: null,
        emailVerifiedAt: null,
        welcomeEmailSentAt: null,
        verificationNudgeSentAt: null,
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
      if (input.displayNameUpdatedAt !== undefined) {
        u.displayNameUpdatedAt = input.displayNameUpdatedAt;
      }
      if (input.username !== undefined) u.username = input.username;
      if (input.usernameUpdatedAt !== undefined) {
        u.usernameUpdatedAt = input.usernameUpdatedAt;
      }
      if (input.email !== undefined) u.email = input.email;
      if (input.emailUpdatedAt !== undefined) {
        u.emailUpdatedAt = input.emailUpdatedAt;
      }
      if (input.emailVerifiedAt !== undefined) {
        u.emailVerifiedAt = input.emailVerifiedAt;
      }
      if (input.avatarUrl !== undefined) u.avatarUrl = input.avatarUrl;
      u.updatedAt = input.updatedAt;
      return u;
    },
    markEmailVerified: async (userId, verifiedAt) => {
      const u = usersData.find((item) => item.id === userId)!;
      u.status = "active";
      u.emailVerifiedAt = u.emailVerifiedAt ?? verifiedAt;
      u.updatedAt = verifiedAt;
      return u;
    },
    markWelcomeEmailSent: async (userId, sentAt) => {
      const u = usersData.find((item) => item.id === userId);
      if (u) {
        u.welcomeEmailSentAt = u.welcomeEmailSentAt ?? sentAt;
        u.updatedAt = sentAt;
      }
    },
    markVerificationNudgeSent: async (userId, sentAt) => {
      const u = usersData.find((item) => item.id === userId);
      if (u) {
        u.verificationNudgeSentAt = u.verificationNudgeSentAt ?? sentAt;
        u.updatedAt = sentAt;
      }
    },
    listActiveUsersForEmailCampaign: async (filter) => {
      const onlyUsername = filter?.onlyUsername?.trim().replace(/^@+/, "").toLowerCase();
      return usersData
        .filter((u) => {
          if (u.status !== "active") return false;
          if (onlyUsername && u.username.toLowerCase() !== onlyUsername) return false;
          if (filter?.onlyUnverified && u.emailVerifiedAt != null) return false;
          return true;
        })
        .sort((a, b) => a.id - b.id);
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
        submittedStoreItems: [],
        submittedVehicles: [],
        submittedEasterEggGuides: [],
        personalNotes: [],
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

  const { verificationCodeRepo, verificationCodesData } =
    createInMemoryAuthVerificationCodeRepo();
  const { mailService, sentEmails } = createInMemoryMailService();
  const configDir = path.resolve(import.meta.dirname, "../../../config");
  const configRegistry = new ConfigRegistry(configDir);
  const translator = new TranslationService(configDir, "pt-BR");
  const emailTemplateRenderer = new EmailTemplateRenderer(
    configRegistry,
    translator
  );

  return {
    userRepo,
    sessionRepo,
    roleRepo,
    verificationCodeRepo,
    verificationCodesData,
    mailService,
    sentEmails,
    emailTemplateRenderer,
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
        neighborhoodSlug: item.neighborhoodSlug ?? null,
        neighborhoodNamePt: item.neighborhoodSlug ?? null,
        x: item.x,
        y: item.y,
        elevationHint: item.elevationHint,
        verified: item.verified,
        isTrackable: item.isTrackable ?? true,
        isMissable: item.isMissable ?? false,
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
    neighborhoodSlug: item.neighborhoodSlug,
    neighborhoodNamePt: item.neighborhoodNamePt,
    x: item.x,
    y: item.y,
    elevationHint: item.elevationHint,
    verified: item.verified,
    isTrackable: item.isTrackable,
    isMissable: item.isMissable,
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
    getPinRarityStats: async () => {
      const countsByPinId: Record<number, number> = {};
      for (const pinIds of userChecklistsMap.values()) {
        for (const pinId of pinIds) {
          countsByPinId[pinId] = (countsByPinId[pinId] ?? 0) + 1;
        }
      }
      return {
        totalUsersWithChecklist: userChecklistsMap.size,
        countsByPinId,
      };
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
        neighborhoodSlug: null,
        neighborhoodNamePt: null,
        x: input.x,
        y: input.y,
        elevationHint: input.elevationHint ?? "ground",
        verified: input.verified ?? false,
        isTrackable: true,
        isMissable: false,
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
  const tipOwnerById = new Map<number, number>();
  const videos: Array<PinVideoRecord & { submittedByUserId: number }> = [];
  const tipVotes = new Map<number, number>();
  let nextSubId = 1;
  let nextTipId = 1;
  let nextVideoId = 100;

  return {
    createVideoWithSubmission: async (input) => {
      const video: PinVideoRecord = {
        id: nextVideoId++,
        provider: input.provider,
        videoId: input.videoId,
        originalUrl: input.originalUrl,
        startSeconds: input.startSeconds,
        titlePt: input.titlePt,
        creatorName: input.creatorName,
        creatorChannelUrl: input.creatorChannelUrl,
        thumbnailUrl: input.thumbnailUrl,
        votesCount: 1,
      };
      videos.push({ ...video, submittedByUserId: input.submittedByUserId });
      return {
        video,
        submissionId: nextSubId++,
        status: input.status,
      };
    },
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
    deleteVideo: async (videoId, actorUserId, isModerator) => {
      const idx = videos.findIndex((v) => v.id === videoId);
      if (idx !== -1) {
        const found = videos[idx]!;
        if (!isModerator && found.submittedByUserId !== actorUserId) return null;
        videos.splice(idx, 1);
      }
      return { pinSlug: "gps-ammu-nation-1" };
    },
    updateVideo: async (input) => {
      const found = videos.find((v) => v.id === input.videoId);
      if (!found) return null;
      if (!input.isModerator && found.submittedByUserId !== input.actorUserId) {
        return "forbidden";
      }
      if (input.titlePt !== undefined) found.titlePt = input.titlePt;
      if (input.creatorName !== undefined) found.creatorName = input.creatorName;
      if (input.creatorChannelUrl !== undefined) {
        found.creatorChannelUrl = input.creatorChannelUrl;
      }
      if (input.startSeconds !== undefined) found.startSeconds = input.startSeconds;
      if (input.provider !== undefined) found.provider = input.provider;
      if (input.videoIdParsed !== undefined) found.videoId = input.videoIdParsed;
      if (input.originalUrl !== undefined) found.originalUrl = input.originalUrl;
      if (input.thumbnailUrl !== undefined) found.thumbnailUrl = input.thumbnailUrl;
      const { submittedByUserId: omitted, ...video } = found;
      void omitted;
      return { video, pinSlug: "gps-ammu-nation-1" };
    },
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
    updateSubmissionAdmin: async (input) => {
      const found = submissions.find((s) => s.id === input.submissionId);
      if (!found) return null;
      if (input.payload) {
        found.payload = { ...(found.payload ?? {}), ...input.payload };
      }
      if (input.moderatorNotes !== undefined) {
        found.moderatorNotes = input.moderatorNotes;
      }
      return found;
    },
    deleteSubmissionAdmin: async (submissionId) => {
      const idx = submissions.findIndex((s) => s.id === submissionId);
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
        totalPinsCount: 2837,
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
      tipOwnerById.set(created.id, input.userId);
      tipVotes.set(created.id, 1);
      return created;
    },
    updateTip: async (tipId, userId, content, isModerator = false) => {
      const found = tips.find((t) => t.id === tipId);
      if (!found) return null;
      const ownerId = tipOwnerById.get(tipId);
      if (!isModerator && ownerId !== userId) return null;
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
      onlineSessionsCount: 0,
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

function buildSeedPinLookup(registry: ConfigRegistry) {
  const map = new Map<
    string,
    { id: number; slug: string; titlePt: string; regionSlug: string; x: number; y: number }
  >();
  const pinsSeed = registry.getPinsSeedConfig().pins;
  pinsSeed.forEach((p, idx) => {
    map.set(p.slug, {
      id: idx + 1,
      slug: p.slug,
      titlePt: p.titlePt,
      regionSlug: p.regionSlug,
      x: p.x,
      y: p.y,
    });
  });
  return map;
}

export function createInMemoryFashionRepo(
  registry: ConfigRegistry
): IFashionRepository {
  const now = Date.now();
  const pinBySlug = buildSeedPinLookup(registry);
  const fashionCfg = registry.getFashionConfig();

  let nextItemId = 1;
  let nextOutfitId = 1;
  let nextOutfitItemId = 1;

  const storeItemsList: StoreItemRecord[] = [];
  const itemBySlug = new Map<string, StoreItemRecord>();

  for (const item of fashionCfg.items) {
    const pin = pinBySlug.get(item.storePinSlug);
    if (!pin) continue;
    const rec: StoreItemRecord = {
      id: nextItemId++,
      slug: item.slug,
      storePinId: pin.id,
      storePinSlug: pin.slug,
      storePinTitlePt: pin.titlePt,
      characterCode: item.characterCode,
      slotCode: item.slotCode,
      namePt: item.namePt,
      nameEn: item.nameEn ?? null,
      brandName: item.brandName ?? null,
      priceUsd: item.priceUsd,
      colorNamePt: item.colorNamePt ?? null,
      colorNameEn: item.colorNameEn ?? null,
      imageUrl: item.imageUrl ?? null,
      unlockRequirementPt: item.unlockRequirementPt ?? null,
      unlockRequirementEn: item.unlockRequirementEn ?? null,
      status: "approved",
      verified: item.verified,
      submittedByUserId: null,
      createdAt: now,
      updatedAt: now,
    };
    storeItemsList.push(rec);
    itemBySlug.set(rec.slug, rec);
  }

  const outfitsList: OutfitDetailRecord[] = [];
  const votesByOutfitSlug = new Map<string, Set<number>>();
  const savesByOutfitSlug = new Map<string, Set<number>>();

  for (const outfit of fashionCfg.outfits) {
    const items: OutfitItemDetailRecord[] = [];
    for (const piece of outfit.items) {
      const item = itemBySlug.get(piece.itemSlug);
      if (!item) continue;
      items.push({
        id: nextOutfitItemId++,
        storeItemId: item.id,
        itemSlug: item.slug,
        slotCode: piece.slotCode,
        sortOrder: piece.sortOrder,
        namePt: item.namePt,
        nameEn: item.nameEn,
        brandName: item.brandName,
        priceUsd: item.priceUsd,
        colorNamePt: item.colorNamePt,
        colorNameEn: item.colorNameEn,
        imageUrl: item.imageUrl,
        storePinId: item.storePinId,
        storePinSlug: item.storePinSlug,
        storePinTitlePt: item.storePinTitlePt,
        notesPt: piece.notesPt ?? null,
        notesEn: piece.notesEn ?? null,
      });
    }
    const storePinSlugs = Array.from(new Set(items.map((i) => i.storePinSlug)));
    outfitsList.push({
      id: nextOutfitId++,
      slug: outfit.slug,
      authorUserId: null,
      authorUsername: null,
      characterCode: outfit.characterCode,
      titlePt: outfit.titlePt,
      titleEn: outfit.titleEn ?? null,
      descriptionPt: outfit.descriptionPt ?? null,
      descriptionEn: outfit.descriptionEn ?? null,
      styleTag: outfit.styleTag,
      totalPriceUsd: outfit.totalPriceUsd,
      coverImageUrl: outfit.coverImageUrl ?? null,
      imageUrls: outfit.coverImageUrl ? [outfit.coverImageUrl] : [],
      videoUrl: null,
      votesCount: 1,
      savesCount: 0,
      featured: outfit.featured,
      verified: outfit.verified,
      status: outfit.status,
      itemsCount: items.length,
      storePinSlugs,
      items,
      createdAt: now,
      updatedAt: now,
    });
  }

  const toSummary = (detail: OutfitDetailRecord): OutfitRecord => {
    const { items: omitted, ...summary } = detail;
    void omitted;
    return summary;
  };

  return {
    listStoreItemsByPinId: async (pinId, filters) =>
      storeItemsList.filter((item) => {
        if (item.storePinId !== pinId || item.status !== "approved") return false;
        if (filters?.characterCode && item.characterCode !== filters.characterCode) {
          return false;
        }
        if (filters?.slotCode && item.slotCode !== filters.slotCode) return false;
        return true;
      }),
    listApprovedStoreItems: async (filters) =>
      storeItemsList.filter((item) => {
        if (item.status !== "approved") return false;
        if (filters?.characterCode && item.characterCode !== filters.characterCode) {
          return false;
        }
        if (filters?.slotCode && item.slotCode !== filters.slotCode) return false;
        if (filters?.q?.trim()) {
          const needle = filters.q.trim().toLowerCase();
          const hay = `${item.namePt} ${item.nameEn ?? ""} ${item.brandName ?? ""}`.toLowerCase();
          if (!hay.includes(needle)) return false;
        }
        return true;
      }),
    findStoreItemsByIds: async (ids) =>
      storeItemsList.filter(
        (item) => ids.includes(item.id) && item.status === "approved"
      ),
    listStoreItemsByStatus: async (status) =>
      storeItemsList.filter((item) => item.status === status),
    reviewStoreItem: async (id, decision) => {
      const found = storeItemsList.find((item) => item.id === id);
      if (!found) return null;
      found.status = decision;
      found.verified = decision === "approved";
      found.updatedAt = Date.now();
      return found;
    },
    updateStoreItem: async (id, input) => {
      const found = storeItemsList.find((item) => item.id === id);
      if (!found) return null;
      if (input.characterCode !== undefined) found.characterCode = input.characterCode;
      if (input.slotCode !== undefined) found.slotCode = input.slotCode;
      if (input.namePt !== undefined) found.namePt = input.namePt;
      if (input.nameEn !== undefined) found.nameEn = input.nameEn;
      if (input.brandName !== undefined) found.brandName = input.brandName;
      if (input.priceUsd !== undefined) found.priceUsd = input.priceUsd;
      if (input.colorNamePt !== undefined) found.colorNamePt = input.colorNamePt;
      if (input.colorNameEn !== undefined) found.colorNameEn = input.colorNameEn;
      if (input.imageUrl !== undefined) found.imageUrl = input.imageUrl;
      if (input.unlockRequirementPt !== undefined) {
        found.unlockRequirementPt = input.unlockRequirementPt;
      }
      if (input.unlockRequirementEn !== undefined) {
        found.unlockRequirementEn = input.unlockRequirementEn;
      }
      if (input.verified !== undefined) found.verified = input.verified;
      if (input.status !== undefined) found.status = input.status;
      found.updatedAt = Date.now();
      return found;
    },
    deleteStoreItem: async (id) => {
      const idx = storeItemsList.findIndex((item) => item.id === id);
      if (idx === -1) return false;
      storeItemsList.splice(idx, 1);
      return true;
    },
    createStoreItem: async (input) => {
      const pinInfo = Array.from(pinBySlug.values()).find(
        (p) => p.id === input.storePinId
      );
      const created: StoreItemRecord = {
        id: nextItemId++,
        slug: input.slug,
        storePinId: input.storePinId,
        storePinSlug: pinInfo?.slug ?? String(input.storePinId),
        storePinTitlePt: pinInfo?.titlePt ?? "",
        characterCode: input.characterCode as CharacterCode,
        slotCode: input.slotCode,
        namePt: input.namePt,
        nameEn: input.nameEn ?? null,
        brandName: input.brandName ?? null,
        priceUsd: input.priceUsd,
        colorNamePt: input.colorNamePt ?? null,
        colorNameEn: input.colorNameEn ?? null,
        imageUrl: input.imageUrl ?? null,
        unlockRequirementPt: input.unlockRequirementPt ?? null,
        unlockRequirementEn: input.unlockRequirementEn ?? null,
        status: input.status,
        verified: input.verified,
        submittedByUserId: input.submittedByUserId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      storeItemsList.push(created);
      return created;
    },
    listOutfits: async (query) => {
      const effectiveChars =
        query.characterCodes && query.characterCodes.length > 0
          ? query.characterCodes
          : query.characterCode
            ? [query.characterCode]
            : [];
      const effectiveStyles =
        query.styleTags && query.styleTags.length > 0
          ? query.styleTags
          : query.styleTag
            ? [query.styleTag]
            : [];
      const filtered = outfitsList.filter((o) => {
        if (o.status !== "approved") return false;
        if (
          effectiveChars.length > 0 &&
          !effectiveChars.includes(o.characterCode)
        ) {
          return false;
        }
        if (
          effectiveStyles.length > 0 &&
          !effectiveStyles.includes(o.styleTag)
        ) {
          return false;
        }
        if (query.q?.trim()) {
          const needle = query.q.trim().toLowerCase();
          const hay = `${o.titlePt} ${o.titleEn ?? ""} ${o.descriptionPt ?? ""} ${o.styleTag}`.toLowerCase();
          if (!hay.includes(needle)) return false;
        }
        return true;
      });
      const sorted = [...filtered].sort((a, b) =>
        query.sort === "recent"
          ? b.createdAt - a.createdAt || b.id - a.id
          : Number(b.featured) - Number(a.featured) ||
            b.votesCount - a.votesCount ||
            b.createdAt - a.createdAt
      );
      const sliced = sorted
        .slice(query.offset, query.offset + query.limit)
        .map(toSummary);
      return {
        items: sliced,
        total: sorted.length,
        limit: query.limit,
        offset: query.offset,
      };
    },
    findOutfitBySlug: async (slug) =>
      outfitsList.find((o) => o.slug === slug && o.status === "approved") ?? null,
    createOutfit: async (input) => {
      const ts = Date.now();
      const hydratedItems: OutfitItemDetailRecord[] = [];
      for (const piece of input.items) {
        const item = storeItemsList.find((i) => i.id === piece.storeItemId);
        if (!item) continue;
        hydratedItems.push({
          id: nextOutfitItemId++,
          storeItemId: item.id,
          itemSlug: item.slug,
          slotCode: piece.slotCode,
          sortOrder: piece.sortOrder,
          namePt: item.namePt,
          nameEn: item.nameEn,
          brandName: item.brandName,
          priceUsd: item.priceUsd,
          colorNamePt: item.colorNamePt,
          colorNameEn: item.colorNameEn,
          imageUrl: item.imageUrl,
          storePinId: item.storePinId,
          storePinSlug: item.storePinSlug,
          storePinTitlePt: item.storePinTitlePt,
          notesPt: piece.notesPt ?? null,
          notesEn: piece.notesEn ?? null,
        });
      }
      if (input.customItems) {
        let sortOrder = hydratedItems.length + 1;
        for (const custom of input.customItems) {
          const pinInfo = Array.from(pinBySlug.values()).find(
            (p) => p.id === custom.storePinId
          );
          const createdItem: StoreItemRecord = {
            id: nextItemId++,
            slug: custom.slug,
            storePinId: custom.storePinId,
            storePinSlug: pinInfo?.slug ?? String(custom.storePinId),
            storePinTitlePt: pinInfo?.titlePt ?? "",
            characterCode: input.characterCode,
            slotCode: custom.slotCode,
            namePt: custom.namePt,
            nameEn: custom.nameEn ?? null,
            brandName: custom.brandName ?? null,
            priceUsd: custom.priceUsd,
            colorNamePt: custom.colorNamePt ?? null,
            colorNameEn: null,
            imageUrl: null,
            unlockRequirementPt: null,
            unlockRequirementEn: null,
            status: input.status,
            verified: input.verified,
            submittedByUserId: input.authorUserId,
            createdAt: ts,
            updatedAt: ts,
          };
          storeItemsList.push(createdItem);
          itemBySlug.set(createdItem.slug, createdItem);
          hydratedItems.push({
            id: nextOutfitItemId++,
            storeItemId: createdItem.id,
            itemSlug: createdItem.slug,
            slotCode: custom.slotCode,
            sortOrder: sortOrder++,
            namePt: createdItem.namePt,
            nameEn: createdItem.nameEn,
            brandName: createdItem.brandName,
            priceUsd: createdItem.priceUsd,
            colorNamePt: createdItem.colorNamePt,
            colorNameEn: null,
            imageUrl: null,
            storePinId: createdItem.storePinId,
            storePinSlug: createdItem.storePinSlug,
            storePinTitlePt: createdItem.storePinTitlePt,
            notesPt: custom.notesPt ?? null,
            notesEn: custom.notesEn ?? null,
          });
        }
      }
      const created: OutfitDetailRecord = {
        id: nextOutfitId++,
        slug: input.slug,
        authorUserId: input.authorUserId,
        authorUsername: null,
        characterCode: input.characterCode,
        titlePt: input.titlePt,
        titleEn: input.titleEn ?? null,
        descriptionPt: input.descriptionPt ?? null,
        descriptionEn: input.descriptionEn ?? null,
        styleTag: input.styleTag,
        totalPriceUsd: input.totalPriceUsd,
        coverImageUrl: input.coverImageUrl ?? input.imageUrls?.[0] ?? null,
        imageUrls:
          input.imageUrls && input.imageUrls.length > 0
            ? input.imageUrls
            : input.coverImageUrl
              ? [input.coverImageUrl]
              : [],
        videoUrl: input.videoUrl ?? null,
        votesCount: 1,
        savesCount: 0,
        featured: false,
        verified: input.verified,
        status: input.status,
        itemsCount: hydratedItems.length,
        storePinSlugs: Array.from(new Set(hydratedItems.map((i) => i.storePinSlug))),
        items: hydratedItems,
        createdAt: ts,
        updatedAt: ts,
      };
      outfitsList.unshift(created);
      return created;
    },
    updateOutfit: async (id, input) => {
      const found = outfitsList.find((o) => o.id === id);
      if (!found) return null;
      if (input.characterCode !== undefined) found.characterCode = input.characterCode;
      if (input.titlePt !== undefined) found.titlePt = input.titlePt;
      if (input.titleEn !== undefined) found.titleEn = input.titleEn;
      if (input.descriptionPt !== undefined) found.descriptionPt = input.descriptionPt;
      if (input.descriptionEn !== undefined) found.descriptionEn = input.descriptionEn;
      if (input.styleTag !== undefined) found.styleTag = input.styleTag;
      if (input.totalPriceUsd !== undefined) found.totalPriceUsd = input.totalPriceUsd;
      if (input.coverImageUrl !== undefined) found.coverImageUrl = input.coverImageUrl;
      if (input.imageUrls !== undefined) {
        found.imageUrls = [...input.imageUrls];
        if (input.coverImageUrl === undefined) {
          found.coverImageUrl = input.imageUrls[0] ?? null;
        }
      }
      if (input.videoUrl !== undefined) found.videoUrl = input.videoUrl;
      if (input.featured !== undefined) found.featured = input.featured;
      if (input.verified !== undefined) found.verified = input.verified;
      if (input.status !== undefined) found.status = input.status;
      found.updatedAt = Date.now();
      return found;
    },
    deleteOutfit: async (id) => {
      const idx = outfitsList.findIndex((o) => o.id === id);
      if (idx === -1) return false;
      outfitsList.splice(idx, 1);
      return true;
    },
    listOutfitsByStatus: async (status) =>
      outfitsList.filter((o) => o.status === status).map(toSummary),
    reviewOutfit: async (id, decision) => {
      const found = outfitsList.find((o) => o.id === id);
      if (!found) return null;
      const ts = Date.now();
      found.status = decision;
      found.verified = decision === "approved";
      found.updatedAt = ts;
      for (const piece of found.items) {
        const item = storeItemsList.find((s) => s.id === piece.storeItemId);
        if (item && item.status === "pending") {
          item.status = decision;
          item.verified = decision === "approved";
          item.updatedAt = ts;
        }
      }
      return toSummary(found);
    },
    toggleOutfitVote: async (slug, userId) => {
      const outfit = outfitsList.find(
        (o) => o.slug === slug && o.status === "approved"
      );
      if (!outfit) return null;
      const voters = votesByOutfitSlug.get(slug) ?? new Set<number>();
      let voted: boolean;
      if (voters.has(userId)) {
        voters.delete(userId);
        voted = false;
        outfit.votesCount = Math.max(0, outfit.votesCount - 1);
      } else {
        voters.add(userId);
        voted = true;
        outfit.votesCount += 1;
      }
      votesByOutfitSlug.set(slug, voters);
      return {
        outfitId: outfit.id,
        slug: outfit.slug,
        voted,
        votesCount: outfit.votesCount,
      };
    },
    saveOutfit: async (slug, userId) => {
      const outfit = outfitsList.find(
        (o) => o.slug === slug && o.status === "approved"
      );
      if (!outfit) return null;
      const savers = savesByOutfitSlug.get(slug) ?? new Set<number>();
      if (!savers.has(userId)) {
        savers.add(userId);
        outfit.savesCount += 1;
      }
      savesByOutfitSlug.set(slug, savers);
      return {
        outfitId: outfit.id,
        slug: outfit.slug,
        saved: true,
        savesCount: outfit.savesCount,
      };
    },
    unsaveOutfit: async (slug, userId) => {
      const outfit = outfitsList.find((o) => o.slug === slug);
      if (!outfit) return null;
      const savers = savesByOutfitSlug.get(slug) ?? new Set<number>();
      if (savers.delete(userId)) {
        outfit.savesCount = Math.max(0, outfit.savesCount - 1);
      }
      savesByOutfitSlug.set(slug, savers);
      return {
        outfitId: outfit.id,
        slug: outfit.slug,
        saved: false,
        savesCount: outfit.savesCount,
      };
    },
    listUserOutfits: async (userId) => {
      const created = outfitsList
        .filter((o) => o.authorUserId === userId)
        .map(toSummary);
      const saved = outfitsList
        .filter((o) => savesByOutfitSlug.get(o.slug)?.has(userId))
        .map(toSummary);
      const liked = outfitsList
        .filter(
          (o) =>
            o.status === "approved" && votesByOutfitSlug.get(o.slug)?.has(userId)
        )
        .map(toSummary);
      return { created, saved, liked };
    },
  };
}

export function createInMemoryVehicleRepo(
  registry: ConfigRegistry
): IVehicleRepository {
  const now = Date.now();
  const pinBySlug = buildSeedPinLookup(registry);
  const vehiclesCfg = registry.getVehiclesConfig();

  let nextVehicleId = 1;
  let nextLocationId = 1;
  const vehiclesList: VehicleRecord[] = [];

  for (const v of vehiclesCfg.vehicles) {
    const modShopPin = v.recommendedModShopPinSlug
      ? pinBySlug.get(v.recommendedModShopPinSlug)
      : undefined;

    const locations = v.locations
      .map((loc) => {
        const pin = pinBySlug.get(loc.pinSlug);
        if (!pin) return null;
        return {
          id: nextLocationId++,
          pinId: pin.id,
          pinSlug: pin.slug,
          pinTitlePt: pin.titlePt,
          regionSlug: pin.regionSlug,
          x: pin.x,
          y: pin.y,
          spawnType: loc.spawnType,
          conditionPt: loc.conditionPt ?? null,
          conditionEn: loc.conditionEn ?? null,
        };
      })
      .filter((loc): loc is NonNullable<typeof loc> => loc !== null);

    vehiclesList.push({
      id: nextVehicleId++,
      slug: v.slug,
      manufacturer: v.manufacturer,
      modelName: v.modelName,
      vehicleClass: v.vehicleClass,
      acquisitionMethod: v.acquisitionMethod,
      priceUsd: v.priceUsd ?? null,
      topSpeedMph: v.topSpeedMph ?? null,
      accelerationScore: v.accelerationScore ?? null,
      handlingScore: v.handlingScore ?? null,
      keyClonerRequired: v.keyClonerRequired,
      wainkCompatible: v.wainkCompatible,
      recommendedModShopPinId: modShopPin?.id ?? null,
      recommendedModShopPinSlug: modShopPin?.slug ?? null,
      recommendedModShopTitlePt: modShopPin?.titlePt ?? null,
      imageUrl: v.imageUrl ?? null,
      imageUrls: v.imageUrl ? [v.imageUrl] : [],
      videoUrl: null,
      descriptionPt: v.descriptionPt,
      descriptionEn: v.descriptionEn ?? null,
      votesCount: 0,
      authorUserId: null,
      authorUsername: null,
      verified: v.verified,
      status: "approved",
      locations,
      createdAt: now,
      updatedAt: now,
    });
  }

  const garageByUser = new Map<number, Map<number, GarageEntryRecord>>();
  const votesByVehicleSlug = new Map<string, Set<number>>();

  return {
    listVehicles: async (query) => {
      const filtered = vehiclesList.filter((v) => {
        if (v.status !== "approved") return false;
        if (query.vehicleClass && v.vehicleClass !== query.vehicleClass) {
          return false;
        }
        if (
          query.acquisitionMethod &&
          v.acquisitionMethod !== query.acquisitionMethod
        ) {
          return false;
        }
        if (
          query.keyClonerRequired !== undefined &&
          v.keyClonerRequired !== query.keyClonerRequired
        ) {
          return false;
        }
        if (
          query.wainkCompatible !== undefined &&
          v.wainkCompatible !== query.wainkCompatible
        ) {
          return false;
        }
        if (query.q?.trim()) {
          const needle = query.q.trim().toLowerCase();
          const hay = `${v.manufacturer} ${v.modelName} ${v.descriptionPt}`.toLowerCase();
          if (!hay.includes(needle)) return false;
        }
        return true;
      });
      return {
        items: filtered.slice(query.offset, query.offset + query.limit),
        total: filtered.length,
        limit: query.limit,
        offset: query.offset,
      };
    },
    findVehicleBySlug: async (slug) =>
      vehiclesList.find((v) => v.slug === slug && v.status === "approved") ?? null,
    listVehiclesByPinId: async (pinId) =>
      vehiclesList.filter(
        (v) =>
          v.status === "approved" &&
          (v.recommendedModShopPinId === pinId ||
            v.locations.some((loc) => loc.pinId === pinId))
      ),
    existsVehicleById: async (vehicleId) =>
      vehiclesList.some((v) => v.id === vehicleId && v.status === "approved"),
    createVehicle: async (input) => {
      const ts = Date.now();
      const modShopPin = input.recommendedModShopPinId
        ? Array.from(pinBySlug.values()).find(
            (p) => p.id === input.recommendedModShopPinId
          )
        : undefined;
      const locations = input.locations
        .map((loc) => {
          const pin = Array.from(pinBySlug.values()).find(
            (p) => p.id === loc.pinId
          );
          if (!pin) return null;
          return {
            id: nextLocationId++,
            pinId: pin.id,
            pinSlug: pin.slug,
            pinTitlePt: pin.titlePt,
            regionSlug: pin.regionSlug,
            x: pin.x,
            y: pin.y,
            spawnType: loc.spawnType,
            conditionPt: loc.conditionPt ?? null,
            conditionEn: loc.conditionEn ?? null,
          };
        })
        .filter((loc): loc is NonNullable<typeof loc> => loc !== null);
      const created: VehicleRecord = {
        id: nextVehicleId++,
        slug: input.slug,
        manufacturer: input.manufacturer,
        modelName: input.modelName,
        vehicleClass: input.vehicleClass,
        acquisitionMethod: input.acquisitionMethod,
        priceUsd: input.priceUsd ?? null,
        topSpeedMph: input.topSpeedMph ?? null,
        accelerationScore: input.accelerationScore ?? null,
        handlingScore: input.handlingScore ?? null,
        keyClonerRequired: input.keyClonerRequired,
        wainkCompatible: input.wainkCompatible,
        recommendedModShopPinId: modShopPin?.id ?? null,
        recommendedModShopPinSlug: modShopPin?.slug ?? null,
        recommendedModShopTitlePt: modShopPin?.titlePt ?? null,
        imageUrl: input.imageUrl ?? input.imageUrls?.[0] ?? null,
        imageUrls:
          input.imageUrls && input.imageUrls.length > 0
            ? input.imageUrls
            : input.imageUrl
              ? [input.imageUrl]
              : [],
        videoUrl: input.videoUrl ?? null,
        descriptionPt: input.descriptionPt,
        descriptionEn: input.descriptionEn ?? null,
        votesCount: 0,
        authorUserId: input.authorUserId,
        authorUsername: null,
        verified: input.verified,
        status: input.status,
        locations,
        createdAt: ts,
        updatedAt: ts,
      };
      vehiclesList.unshift(created);
      return created;
    },
    updateVehicle: async (id, input) => {
      const found = vehiclesList.find((v) => v.id === id);
      if (!found) return null;
      if (input.manufacturer !== undefined) found.manufacturer = input.manufacturer;
      if (input.modelName !== undefined) found.modelName = input.modelName;
      if (input.vehicleClass !== undefined) found.vehicleClass = input.vehicleClass;
      if (input.acquisitionMethod !== undefined) {
        found.acquisitionMethod = input.acquisitionMethod;
      }
      if (input.priceUsd !== undefined) found.priceUsd = input.priceUsd;
      if (input.topSpeedMph !== undefined) found.topSpeedMph = input.topSpeedMph;
      if (input.accelerationScore !== undefined) {
        found.accelerationScore = input.accelerationScore;
      }
      if (input.handlingScore !== undefined) found.handlingScore = input.handlingScore;
      if (input.keyClonerRequired !== undefined) {
        found.keyClonerRequired = input.keyClonerRequired;
      }
      if (input.wainkCompatible !== undefined) {
        found.wainkCompatible = input.wainkCompatible;
      }
      if (input.imageUrl !== undefined) found.imageUrl = input.imageUrl;
      if (input.imageUrls !== undefined) {
        found.imageUrls = [...input.imageUrls];
        if (input.imageUrl === undefined) {
          found.imageUrl = input.imageUrls[0] ?? null;
        }
      }
      if (input.videoUrl !== undefined) found.videoUrl = input.videoUrl;
      if (input.descriptionPt !== undefined) found.descriptionPt = input.descriptionPt;
      if (input.descriptionEn !== undefined) found.descriptionEn = input.descriptionEn;
      if (input.verified !== undefined) found.verified = input.verified;
      if (input.status !== undefined) found.status = input.status;
      found.updatedAt = Date.now();
      return found;
    },
    deleteVehicle: async (id) => {
      const idx = vehiclesList.findIndex((v) => v.id === id);
      if (idx === -1) return false;
      vehiclesList.splice(idx, 1);
      return true;
    },
    listVehiclesByStatus: async (status) =>
      vehiclesList.filter((v) => v.status === status),
    reviewVehicle: async (id, decision) => {
      const found = vehiclesList.find((v) => v.id === id);
      if (!found) return null;
      found.status = decision;
      found.verified = decision === "approved";
      found.updatedAt = Date.now();
      return found;
    },
    listUserGarage: async (userId) =>
      Array.from(garageByUser.get(userId)?.values() ?? []),
    listUserGarageVehicles: async (userId) => {
      const ids = Array.from(garageByUser.get(userId)?.keys() ?? []);
      return vehiclesList.filter(
        (v) => v.status === "approved" && ids.includes(v.id)
      );
    },
    listUserLikedVehicles: async (userId) =>
      vehiclesList.filter(
        (v) =>
          v.status === "approved" && votesByVehicleSlug.get(v.slug)?.has(userId)
      ),
    toggleVehicleVote: async (slug, userId) => {
      const vehicle = vehiclesList.find(
        (v) => v.slug === slug && v.status === "approved"
      );
      if (!vehicle) return null;
      const voters = votesByVehicleSlug.get(slug) ?? new Set<number>();
      let voted: boolean;
      if (voters.has(userId)) {
        voters.delete(userId);
        voted = false;
      } else {
        voters.add(userId);
        voted = true;
      }
      votesByVehicleSlug.set(slug, voters);
      vehicle.votesCount = voters.size;
      return {
        vehicleId: vehicle.id,
        slug: vehicle.slug,
        voted,
        votesCount: vehicle.votesCount,
      };
    },
    addToGarage: async (userId, vehicleId, nickname) => {
      const entries =
        garageByUser.get(userId) ?? new Map<number, GarageEntryRecord>();
      const entry: GarageEntryRecord = {
        vehicleId,
        nickname: nickname ?? null,
        ownedAt: entries.get(vehicleId)?.ownedAt ?? Date.now(),
      };
      entries.set(vehicleId, entry);
      garageByUser.set(userId, entries);
      return entry;
    },
    removeFromGarage: async (userId, vehicleId) => {
      const entries = garageByUser.get(userId);
      if (!entries) return false;
      return entries.delete(vehicleId);
    },
  };
}

export function createInMemoryEasterEggRepo(
  registry: ConfigRegistry
): IEasterEggRepository {
  const now = Date.now();
  const pinBySlug = buildSeedPinLookup(registry);
  const eeCfg = registry.getEasterEggsConfig();

  let nextGuideId = 1;
  let nextStepId = 1;
  const guidesList: EasterEggGuideDetailRecord[] = [];

  for (const g of eeCfg.guides) {
    const pin = pinBySlug.get(g.pinSlug);
    if (!pin) continue;
    const guideId = nextGuideId++;
    const steps: EasterEggStepRecord[] = g.steps.map((s) => {
      const stepPin = s.pinSlug ? pinBySlug.get(s.pinSlug) : undefined;
      return {
        id: nextStepId++,
        guideId,
        stepOrder: s.stepOrder,
        titlePt: s.titlePt,
        titleEn: s.titleEn ?? null,
        instructionPt: s.instructionPt,
        instructionEn: s.instructionEn ?? null,
        actionVerb: s.actionVerb,
        requiredItemPt: s.requiredItemPt ?? null,
        requiredItemEn: s.requiredItemEn ?? null,
        pinId: stepPin?.id ?? null,
        pinSlug: stepPin?.slug ?? null,
        pinTitlePt: stepPin?.titlePt ?? null,
        createdAt: now,
      };
    });

    guidesList.push({
      id: guideId,
      slug: g.slug,
      pinId: pin.id,
      pinSlug: pin.slug,
      pinTitlePt: pin.titlePt,
      categoryCode: g.categoryCode,
      difficulty: g.difficulty,
      titlePt: g.titlePt,
      titleEn: g.titleEn ?? null,
      summaryPt: g.summaryPt,
      summaryEn: g.summaryEn ?? null,
      triggerTimeWindow: g.triggerTimeWindow ?? null,
      triggerWeather: g.triggerWeather ?? null,
      chapterRequirementPt: g.chapterRequirementPt ?? null,
      chapterRequirementEn: g.chapterRequirementEn ?? null,
      rewardDescriptionPt: g.rewardDescriptionPt ?? null,
      rewardDescriptionEn: g.rewardDescriptionEn ?? null,
      coverImageUrl: g.coverImageUrl ?? null,
      imageUrls: g.coverImageUrl ? [g.coverImageUrl] : [],
      videoUrl: g.videoUrl ?? null,
      votesCount: 0,
      authorUserId: null,
      authorUsername: null,
      spoilerWarning: g.spoilerWarning,
      verified: g.verified,
      status: g.status,
      stepsCount: steps.length,
      steps,
      createdAt: now,
      updatedAt: now,
    });
  }

  const progressByUser = new Map<
    number,
    Map<number, UserEasterEggStepProgressRecord>
  >();
  const votesByGuideSlug = new Map<string, Set<number>>();

  const toSummary = (
    detail: EasterEggGuideDetailRecord
  ): EasterEggGuideSummaryRecord => {
    const { steps: omitted, ...summary } = detail;
    void omitted;
    return summary;
  };

  return {
    listGuides: async (query) => {
      const filtered = guidesList.filter((g) => {
        if (g.status !== "approved") return false;
        if (query.categoryCode && g.categoryCode !== query.categoryCode) {
          return false;
        }
        if (query.difficulty && g.difficulty !== query.difficulty) return false;
        if (query.q?.trim()) {
          const needle = query.q.trim().toLowerCase();
          const hay = `${g.titlePt} ${g.titleEn ?? ""} ${g.summaryPt} ${g.pinTitlePt}`.toLowerCase();
          if (!hay.includes(needle)) return false;
        }
        return true;
      });
      return {
        items: filtered
          .slice(query.offset, query.offset + query.limit)
          .map(toSummary),
        total: filtered.length,
        limit: query.limit,
        offset: query.offset,
      };
    },
    findGuideBySlug: async (slug) =>
      guidesList.find((g) => g.slug === slug && g.status === "approved") ?? null,
    findGuideByPinId: async (pinId) =>
      guidesList.find((g) => g.pinId === pinId && g.status === "approved") ?? null,
    findGuideById: async (guideId) =>
      guidesList.find((g) => g.id === guideId && g.status === "approved") ?? null,
    createGuide: async (input) => {
      const ts = Date.now();
      const pin = Array.from(pinBySlug.values()).find((p) => p.id === input.pinId);
      const guideId = nextGuideId++;
      const steps: EasterEggStepRecord[] = input.steps.map((s, idx) => {
        const stepPin = s.pinId
          ? Array.from(pinBySlug.values()).find((p) => p.id === s.pinId)
          : undefined;
        return {
          id: nextStepId++,
          guideId,
          stepOrder: idx + 1,
          titlePt: s.titlePt,
          titleEn: s.titleEn ?? null,
          instructionPt: s.instructionPt,
          instructionEn: s.instructionEn ?? null,
          actionVerb: s.actionVerb,
          requiredItemPt: s.requiredItemPt ?? null,
          requiredItemEn: s.requiredItemEn ?? null,
          pinId: s.pinId ?? null,
          pinSlug: stepPin?.slug ?? null,
          pinTitlePt: stepPin?.titlePt ?? null,
          createdAt: ts,
        };
      });
      const created: EasterEggGuideDetailRecord = {
        id: guideId,
        slug: input.slug,
        pinId: input.pinId,
        pinSlug: pin?.slug ?? String(input.pinId),
        pinTitlePt: pin?.titlePt ?? "",
        categoryCode: input.categoryCode,
        difficulty: input.difficulty,
        titlePt: input.titlePt,
        titleEn: input.titleEn ?? null,
        summaryPt: input.summaryPt,
        summaryEn: input.summaryEn ?? null,
        triggerTimeWindow: input.triggerTimeWindow ?? null,
        triggerWeather: input.triggerWeather ?? null,
        chapterRequirementPt: input.chapterRequirementPt ?? null,
        chapterRequirementEn: input.chapterRequirementEn ?? null,
        rewardDescriptionPt: input.rewardDescriptionPt ?? null,
        rewardDescriptionEn: input.rewardDescriptionEn ?? null,
        coverImageUrl: input.coverImageUrl ?? input.imageUrls?.[0] ?? null,
        imageUrls:
          input.imageUrls && input.imageUrls.length > 0
            ? input.imageUrls
            : input.coverImageUrl
              ? [input.coverImageUrl]
              : [],
        videoUrl: input.videoUrl ?? null,
        votesCount: 0,
        authorUserId: input.authorUserId,
        authorUsername: null,
        spoilerWarning: input.spoilerWarning,
        verified: input.verified,
        status: input.status,
        stepsCount: steps.length,
        steps,
        createdAt: ts,
        updatedAt: ts,
      };
      guidesList.unshift(created);
      return created;
    },
    updateGuide: async (id, input) => {
      const found = guidesList.find((g) => g.id === id);
      if (!found) return null;
      const ts = Date.now();
      if (input.categoryCode !== undefined) found.categoryCode = input.categoryCode;
      if (input.difficulty !== undefined) found.difficulty = input.difficulty;
      if (input.titlePt !== undefined) found.titlePt = input.titlePt;
      if (input.titleEn !== undefined) found.titleEn = input.titleEn;
      if (input.summaryPt !== undefined) found.summaryPt = input.summaryPt;
      if (input.summaryEn !== undefined) found.summaryEn = input.summaryEn;
      if (input.triggerTimeWindow !== undefined) {
        found.triggerTimeWindow = input.triggerTimeWindow;
      }
      if (input.triggerWeather !== undefined) {
        found.triggerWeather = input.triggerWeather;
      }
      if (input.chapterRequirementPt !== undefined) {
        found.chapterRequirementPt = input.chapterRequirementPt;
      }
      if (input.chapterRequirementEn !== undefined) {
        found.chapterRequirementEn = input.chapterRequirementEn;
      }
      if (input.rewardDescriptionPt !== undefined) {
        found.rewardDescriptionPt = input.rewardDescriptionPt;
      }
      if (input.rewardDescriptionEn !== undefined) {
        found.rewardDescriptionEn = input.rewardDescriptionEn;
      }
      if (input.coverImageUrl !== undefined) found.coverImageUrl = input.coverImageUrl;
      if (input.imageUrls !== undefined) {
        found.imageUrls = [...input.imageUrls];
        if (input.coverImageUrl === undefined) {
          found.coverImageUrl = input.imageUrls[0] ?? null;
        }
      }
      if (input.videoUrl !== undefined) found.videoUrl = input.videoUrl;
      if (input.spoilerWarning !== undefined) {
        found.spoilerWarning = input.spoilerWarning;
      }
      if (input.verified !== undefined) found.verified = input.verified;
      if (input.status !== undefined) found.status = input.status;
      if (input.steps !== undefined) {
        found.steps = input.steps.map((s, idx) => ({
          id: nextStepId++,
          guideId: id,
          stepOrder: idx + 1,
          titlePt: s.titlePt,
          titleEn: s.titleEn ?? null,
          instructionPt: s.instructionPt,
          instructionEn: s.instructionEn ?? null,
          actionVerb: s.actionVerb,
          requiredItemPt: s.requiredItemPt ?? null,
          requiredItemEn: s.requiredItemEn ?? null,
          pinId: s.pinId ?? null,
          pinSlug: null,
          pinTitlePt: null,
          createdAt: ts,
        }));
        found.stepsCount = found.steps.length;
      }
      found.updatedAt = ts;
      return found;
    },
    deleteGuide: async (id) => {
      const idx = guidesList.findIndex((g) => g.id === id);
      if (idx === -1) return false;
      guidesList.splice(idx, 1);
      return true;
    },
    listGuidesByStatus: async (status) =>
      guidesList.filter((g) => g.status === status).map(toSummary),
    reviewGuide: async (id, decision) => {
      const found = guidesList.find((g) => g.id === id);
      if (!found) return null;
      found.status = decision;
      found.verified = decision === "approved";
      found.updatedAt = Date.now();
      return toSummary(found);
    },
    createStep: async (input) => {
      const guide = guidesList.find((g) => g.id === input.guideId);
      if (!guide) {
        throw new Error("Guide not found.");
      }
      const stepPin = input.pinId
        ? Array.from(pinBySlug.values()).find((p) => p.id === input.pinId)
        : undefined;
      const created: EasterEggStepRecord = {
        id: nextStepId++,
        guideId: input.guideId,
        stepOrder: input.stepOrder,
        titlePt: input.titlePt,
        titleEn: input.titleEn ?? null,
        instructionPt: input.instructionPt,
        instructionEn: input.instructionEn ?? null,
        actionVerb: input.actionVerb,
        requiredItemPt: input.requiredItemPt ?? null,
        requiredItemEn: input.requiredItemEn ?? null,
        pinId: input.pinId ?? null,
        pinSlug: stepPin?.slug ?? null,
        pinTitlePt: stepPin?.titlePt ?? null,
        createdAt: Date.now(),
      };
      guide.steps.push(created);
      guide.stepsCount = guide.steps.length;
      return created;
    },
    listUserProgress: async (userId) =>
      Array.from(progressByUser.get(userId)?.values() ?? []),
    listUserLikedGuides: async (userId) =>
      guidesList
        .filter(
          (g) =>
            g.status === "approved" && votesByGuideSlug.get(g.slug)?.has(userId)
        )
        .map(toSummary),
    toggleGuideVote: async (slug, userId) => {
      const guide = guidesList.find(
        (g) => g.slug === slug && g.status === "approved"
      );
      if (!guide) return null;
      const voters = votesByGuideSlug.get(slug) ?? new Set<number>();
      let voted: boolean;
      if (voters.has(userId)) {
        voters.delete(userId);
        voted = false;
      } else {
        voters.add(userId);
        voted = true;
      }
      votesByGuideSlug.set(slug, voters);
      guide.votesCount = voters.size;
      return {
        guideId: guide.id,
        slug: guide.slug,
        voted,
        votesCount: guide.votesCount,
      };
    },
    markStepCompleted: async (userId, guideId, stepId) => {
      const map =
        progressByUser.get(userId) ??
        new Map<number, UserEasterEggStepProgressRecord>();
      const rec: UserEasterEggStepProgressRecord = {
        guideId,
        stepId,
        completedAt: Date.now(),
      };
      map.set(stepId, rec);
      progressByUser.set(userId, map);
      return rec;
    },
    unmarkStepCompleted: async (userId, guideId, stepId) => {
      const map = progressByUser.get(userId);
      if (!map) return false;
      const existing = map.get(stepId);
      if (!existing || existing.guideId !== guideId) return false;
      return map.delete(stepId);
    },
  };
}

export function createInMemoryPersonalNoteRepo(): IPersonalNoteRepository {
  const notes: PersonalNoteRecord[] = [];
  let nextId = 1;

  return {
    listByUserId: async (userId, targetType) =>
      notes
        .filter(
          (n) =>
            n.userId === userId &&
            (!targetType || n.targetType === targetType)
        )
        .sort((a, b) => b.updatedAt - a.updatedAt || b.id - a.id),
    upsertNote: async (input: {
      userId: number;
      targetType: PersonalNoteTargetType;
      targetSlug: string;
      targetTitle?: string | null;
      content: string;
    }) => {
      const now = Date.now();
      const existing = notes.find(
        (n) =>
          n.userId === input.userId &&
          n.targetType === input.targetType &&
          n.targetSlug === input.targetSlug
      );
      if (existing) {
        existing.content = input.content;
        if (input.targetTitle !== undefined) {
          existing.targetTitle = input.targetTitle;
        }
        existing.updatedAt = now;
        return existing;
      }
      const created: PersonalNoteRecord = {
        id: nextId++,
        userId: input.userId,
        targetType: input.targetType,
        targetSlug: input.targetSlug,
        targetTitle: input.targetTitle ?? null,
        content: input.content,
        createdAt: now,
        updatedAt: now,
      };
      notes.unshift(created);
      return created;
    },
    deleteNote: async (userId, targetType, targetSlug) => {
      const idx = notes.findIndex(
        (n) =>
          n.userId === userId &&
          n.targetType === targetType &&
          n.targetSlug === targetSlug
      );
      if (idx === -1) return false;
      notes.splice(idx, 1);
      return true;
    },
  };
}

export function createInMemoryProgressRepo(): IProgressRepository {
  const slots: SaveSlotRecord[] = [];
  const entries: UserProgressEntryRecord[] = [];
  let nextSlotId = 1;
  let nextEntryId = 1;

  const ensureDefault = async (userId: number): Promise<SaveSlotRecord> => {
    const existing = slots.find((s) => s.userId === userId && s.isDefault) ??
      slots.find((s) => s.userId === userId);
    if (existing) return existing;
    const now = Date.now();
    const created: SaveSlotRecord = {
      id: nextSlotId++,
      userId,
      name: "Main Save",
      isDefault: true,
      shareSlug: `vcg-${userId}-${randomUUID().slice(0, 8)}`,
      isPublic: true,
      createdAt: now,
      updatedAt: now,
    };
    slots.push(created);
    return created;
  };

  return {
    ensureDefaultSaveSlot: ensureDefault,
    listSaveSlots: async (userId) =>
      slots
        .filter((s) => s.userId === userId)
        .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.id - b.id),
    findSaveSlotById: async (userId, slotId) =>
      slots.find((s) => s.userId === userId && s.id === slotId) ?? null,
    findSaveSlotByShareSlug: async (shareSlug) => {
      const slot = slots.find((s) => s.shareSlug === shareSlug && s.isPublic);
      if (!slot) return null;
      return {
        slot,
        ownerUsername: `player${slot.userId}`,
        ownerDisplayName: `Player ${slot.userId}`,
      };
    },
    createSaveSlot: async (input) => {
      const hasAny = slots.some((s) => s.userId === input.userId);
      const now = Date.now();
      const created: SaveSlotRecord = {
        id: nextSlotId++,
        userId: input.userId,
        name: input.name,
        isDefault: !hasAny,
        shareSlug: input.shareSlug,
        isPublic: input.isPublic ?? true,
        createdAt: now,
        updatedAt: now,
      };
      slots.push(created);
      return created;
    },
    updateSaveSlot: async (userId, slotId, input) => {
      const target = slots.find((s) => s.userId === userId && s.id === slotId);
      if (!target) return null;
      const now = Date.now();
      if (input.isDefault === true) {
        for (const s of slots) {
          if (s.userId === userId) s.isDefault = false;
        }
        target.isDefault = true;
      } else if (input.isDefault === false) {
        target.isDefault = false;
      }
      if (input.name !== undefined) target.name = input.name;
      if (input.isPublic !== undefined) target.isPublic = input.isPublic;
      target.updatedAt = now;
      return target;
    },
    deleteSaveSlot: async (userId, slotId) => {
      const userSlots = slots.filter((s) => s.userId === userId);
      if (userSlots.length <= 1) return false;
      const idx = slots.findIndex((s) => s.userId === userId && s.id === slotId);
      if (idx === -1) return false;
      const wasDefault = slots[idx]!.isDefault;
      slots.splice(idx, 1);
      if (wasDefault) {
        const next = slots.find((s) => s.userId === userId);
        if (next) next.isDefault = true;
      }
      return true;
    },
    listEntries: async (saveSlotId) =>
      entries.filter((e) => e.saveSlotId === saveSlotId),
    upsertEntry: async (input) => {
      const now = Date.now();
      const existing = entries.find(
        (e) =>
          e.saveSlotId === input.saveSlotId &&
          e.domainType === input.domainType &&
          e.itemSlug === input.itemSlug
      );
      if (existing) {
        existing.completedCount = input.completedCount;
        existing.completed = input.completed;
        existing.metadata = input.metadata ?? {};
        existing.updatedAt = now;
        return existing;
      }
      const created: UserProgressEntryRecord = {
        id: nextEntryId++,
        userId: input.userId,
        saveSlotId: input.saveSlotId,
        domainType: input.domainType,
        itemSlug: input.itemSlug,
        completedCount: input.completedCount,
        completed: input.completed,
        metadata: input.metadata ?? {},
        updatedAt: now,
      };
      entries.push(created);
      return created;
    },
    bulkMergeEntries: async (userId, saveSlotId, incoming) => {
      const now = Date.now();
      for (const item of incoming) {
        const existing = entries.find(
          (e) =>
            e.saveSlotId === saveSlotId &&
            e.domainType === item.domainType &&
            e.itemSlug === item.itemSlug
        );
        if (existing) {
          existing.completedCount = Math.max(
            existing.completedCount,
            item.completedCount
          );
          existing.completed = existing.completed || item.completed;
          existing.metadata = { ...existing.metadata, ...(item.metadata ?? {}) };
          existing.updatedAt = now;
        } else {
          entries.push({
            id: nextEntryId++,
            userId,
            saveSlotId,
            domainType: item.domainType,
            itemSlug: item.itemSlug,
            completedCount: item.completedCount,
            completed: item.completed,
            metadata: item.metadata ?? {},
            updatedAt: now,
          });
        }
      }
      return entries.filter((e) => e.saveSlotId === saveSlotId);
    },
  };
}
