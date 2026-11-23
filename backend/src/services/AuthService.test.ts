import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { AuthService } from "./AuthService.js";
import type {
  CreateUserRepoInput,
  ICacheService,
  IpHistoryEntry,
  IRoleRepository,
  ISessionRepository,
  IUserRepository,
  RoleRecord,
  SessionRecord,
  UserRecord,
} from "../domain/interfaces/index.js";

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
  const userRolesMap = new Map<number, number[]>();
  const fastLoginMap = new Map<number, boolean>();
  const redisMap = new Map<string, string>();
  let nextUserId = 1;
  let nextSessionId = 1;
  let nextRoleId = 3;

  const roleRepo: IRoleRepository = {
    findByCode: async (code) => rolesData.find((r) => r.code === code) ?? null,
    findById: async (id) => rolesData.find((r) => r.id === id) ?? null,
    findDefaultRole: async () => rolesData.find((r) => r.isDefault) ?? rolesData[0] ?? null,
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
        isSystem: false,
        isDefault: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      rolesData.push(created);
      return created;
    },
    getUserEffectivePermissions: async (userId) => {
      const user = usersData.find((u) => u.id === userId);
      const primary = user ? rolesData.find((r) => r.id === user.roleId) ?? null : null;
      const extraIds = userRolesMap.get(userId) ?? [];
      const set = new Map<number, RoleRecord>();
      if (primary) set.set(primary.id, primary);
      for (const rid of extraIds) {
        const found = rolesData.find((r) => r.id === rid);
        if (found) set.set(found.id, found);
      }
      const activeRoles = [...set.values()];
      const perms = [...new Set(activeRoles.flatMap((r) => r.permissions))];
      return { primaryRole: primary, roles: activeRoles, permissions: perms };
    },
    assignRoleToUser: async ({ userId, roleId, makePrimary }) => {
      const list = userRolesMap.get(userId) ?? [];
      if (!list.includes(roleId)) list.push(roleId);
      userRolesMap.set(userId, list);
      if (makePrimary) {
        const u = usersData.find((x) => x.id === userId);
        if (u) u.roleId = roleId;
      }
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
          (u) => u.username.toLowerCase() === clean || u.email.toLowerCase() === clean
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
      userRolesMap.set(record.id, [input.roleId]);
      fastLoginMap.set(record.id, input.fastLogin);
      return record;
    },
    recordLoginActivity: async (input: {
      userId: number;
      sessionId: number;
      ip: string;
      proxy: string | null;
      version: string;
      platform: string;
      ipHistory: IpHistoryEntry[];
      loginAt: number;
      fastLogin?: boolean;
    }) => {
      const u = usersData.find((item) => item.id === input.userId)!;
      u.firstLogin = u.firstLogin ?? input.loginAt;
      u.lastLogin = input.loginAt;
      u.lastIp = input.ip;
      u.ipHistory = input.ipHistory;
      u.firstProxy = u.firstProxy ?? input.proxy;
      u.lastProxy = input.proxy;
      u.lastVersion = input.version;
      u.lastPlatform = input.platform;
      u.lastSessionId = input.sessionId;
      u.updatedAt = input.loginAt;
      if (input.fastLogin !== undefined) {
        fastLoginMap.set(input.userId, input.fastLogin);
      }
      return u;
    },
    getFastLoginPreference: async (userId) => fastLoginMap.get(userId) ?? true,
    updatePreferences: async (input) => {
      const u = usersData.find((item) => item.id === input.userId)!;
      if (input.preferredLanguage !== undefined) {
        u.preferredLanguage = input.preferredLanguage;
      }
      u.updatedAt = input.updatedAt;
      return u;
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
    listByUserId: async (userId) =>
      sessionsData.filter((s) => s.userId === userId),
    revokeByUuid: async (uuid, logoutTime) => {
      const s = sessionsData.find((x) => x.sessionUuid === uuid && x.status === "active");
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
    extendExpiration: async (uuid, newExpiresAt, ts) => {
      const s = sessionsData.find((x) => x.sessionUuid === uuid && x.status === "active");
      if (!s) return false;
      s.expiresAt = newExpiresAt;
      s.updatedAt = ts;
      return true;
    },
  };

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
    del: async (k) => {
      redisMap.delete(k);
    },
    deleteByPrefix: async () => 0,
    checkRateLimit: async (_s, _id, limit) => ({
      allowed: true,
      remaining: limit - 1,
      resetAtEpochMs: Date.now() + 60_000,
    }),
    ping: async () => ({ ok: true, latencyMs: 1 }),
    close: async () => {},
  };

  return { userRepo, sessionRepo, roleRepo, cache, redisMap, usersData, sessionsData };
}

describe("AuthService", () => {
  it("registers incremental numeric user IDs, enforces unique @handle/email, logs in via handle or email, and revokes sessions cleanly", async () => {
    const deps = createInMemoryAuthDeps();
    const authService = new AuthService({
      userRepo: deps.userRepo,
      sessionRepo: deps.sessionRepo,
      roleRepo: deps.roleRepo,
      cache: deps.cache,
      jwtSigner: { sign: (payload) => `jwt.${payload.sub}.${payload.jti}` },
      defaultVersion: "1.0.0",
      defaultHours: 24,
      fastHours: 720,
    });

    const user1 = await authService.register(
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

    expect(user1.id).toBe(1);
    expect(user1.username).toBe("LucasPlayer");
    expect(user1.email).toBe("lucas@gta6maps.com.br");
    expect(user1.plan).toBe("free");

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
    ).rejects.toMatchObject({ code: "CONFLICT", messageKey: "auth.error.username_taken" });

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
    expect(loginByHandle.session.id).toBe(1);
    expect(deps.redisMap.has(`gta6maps:session:${loginByHandle.session.sessionUuid}`)).toBe(true);

    /* Validate session falls back to Postgres if Redis key disappears */
    deps.redisMap.delete(`gta6maps:session:${loginByHandle.session.sessionUuid}`);
    const validatedFromPg = await authService.validateSession(
      loginByHandle.session.sessionUuid
    );
    expect(validatedFromPg?.username).toBe("LucasPlayer");
    expect(deps.redisMap.has(`gta6maps:session:${loginByHandle.session.sessionUuid}`)).toBe(true);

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
    expect(loginByEmail.session.id).toBe(2);

    /* Logout revokes Redis + sets logout_time & duration */
    await authService.logout(loginByHandle.session.sessionUuid);
    expect(deps.sessionsData[0]?.status).toBe("revoked");
    expect(deps.sessionsData[0]?.duration).toBeGreaterThanOrEqual(0);
    expect(await authService.validateSession(loginByHandle.session.sessionUuid)).toBeNull();
  });
});
