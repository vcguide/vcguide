import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, isNull, or, sql } from "drizzle-orm";
import type {
  AdminUserDetailRecord,
  CreateUserRepoInput,
  IAppDatabase,
  IpHistoryEntry,
  IUserRepository,
  SessionRecord,
  UserPersonalDataExport,
  UserPreferencesRecord,
  UserRecord,
} from "../domain/interfaces/index.js";
import {
  easterEggGuides,
  outfits,
  pinSubmissions,
  pinTips,
  roleHistory,
  roles,
  storeItems,
  userChecklists,
  userEasterEggProgress,
  userGarageVehicles,
  userOauthAccounts,
  userOutfitVotes,
  userPersonalNotes,
  userRoles,
  userSavedOutfits,
  users,
  usersPreferences,
  usersSessions,
  userTipVotes,
  userVideoVotes,
  vehicles,
} from "../infrastructure/database/schema.js";

function mergeIpHistoryEntries(
  existing: IpHistoryEntry[],
  ip: string,
  at: number
): IpHistoryEntry[] {
  const normalized = ip.trim();
  const filtered = existing.filter((entry) => entry.ip !== normalized);
  return [{ ip: normalized, lastSeenAt: at }, ...filtered].slice(0, 10);
}

export class UserRepository implements IUserRepository {
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
    this.database = database;
  }

  public async findById(id: number): Promise<UserRecord | null> {
    const rows = await this.database
      .getDb()
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  public async findByUsernameLower(username: string): Promise<UserRecord | null> {
    const clean = username.trim().replace(/^@+/, "").toLowerCase();
    const rows = await this.database
      .getDb()
      .select()
      .from(users)
      .where(sql`LOWER(${users.username}) = ${clean}`)
      .limit(1);
    return rows[0] ?? null;
  }

  public async findByEmailLower(email: string): Promise<UserRecord | null> {
    const clean = email.trim().toLowerCase();
    const rows = await this.database
      .getDb()
      .select()
      .from(users)
      .where(sql`LOWER(${users.email}) = ${clean}`)
      .limit(1);
    return rows[0] ?? null;
  }

  public async findByUsernameOrEmail(identifier: string): Promise<UserRecord | null> {
    const trimmed = identifier.trim();
    const cleanHandle = trimmed.replace(/^@+/, "").toLowerCase();
    const cleanEmail = trimmed.toLowerCase();
    const rows = await this.database
      .getDb()
      .select()
      .from(users)
      .where(
        or(
          sql`LOWER(${users.username}) = ${cleanHandle}`,
          sql`LOWER(${users.email}) = ${cleanEmail}`
        )
      )
      .limit(1);
    return rows[0] ?? null;
  }

  public async createWithDefaults(input: CreateUserRepoInput): Promise<UserRecord> {
    const now = Date.now();
    return this.database.withTransaction(async (tx) => {
      const inserted = await tx
        .insert(users)
        .values({
          username: input.username.trim().replace(/^@+/, ""),
          displayName: input.displayName?.trim() || null,
          email: input.email.trim().toLowerCase(),
          passwordHash: input.passwordHash,
          roleId: input.roleId,
          plan: input.plan,
          status: input.status,
          firstLogin: null,
          lastLogin: null,
          firstIp: input.ip,
          lastIp: input.ip,
          registeredIp: input.ip,
          ipHistory: [{ ip: input.ip, lastSeenAt: now }],
          firstProxy: input.proxy,
          lastProxy: input.proxy,
          firstVersion: input.version,
          lastVersion: input.version,
          firstPlatform: input.platform,
          lastPlatform: input.platform,
          lastSessionId: null,
          preferredLanguage: input.preferredLanguage,
          avatarUrl: null,
          registeredAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      const createdUser = inserted[0];
      if (!createdUser) {
        throw new Error("Failed to insert user record.");
      }

      await tx.insert(usersPreferences).values({
        userId: createdUser.id,
        fastLogin: input.fastLogin,
        hideFoundPins: false,
        defaultMapLayer: "satellite",
        updatedAt: now,
      });

      await tx.insert(userRoles).values({
        userId: createdUser.id,
        roleId: input.roleId,
        status: "active",
        grantedByUserId: null,
        expiresAt: null,
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(roleHistory).values({
        userId: createdUser.id,
        roleId: input.roleId,
        action: "granted",
        actorUserId: null,
        reason: "Cadastro inicial de conta",
        createdAt: now,
      });

      return createdUser;
    });
  }

  public async recordLoginActivity(input: {
    userId: number;
    sessionId: number;
    ip: string;
    proxy: string | null;
    version: string;
    platform: string;
    ipHistory: IpHistoryEntry[];
    loginAt: number;
    fastLogin?: boolean;
  }): Promise<UserRecord> {
    return this.database.withTransaction(async (tx) => {
      const lockedRows = await tx
        .select({ ipHistory: users.ipHistory })
        .from(users)
        .where(eq(users.id, input.userId))
        .limit(1)
        .for("update");

      const currentHistory = lockedRows[0]?.ipHistory;
      if (!currentHistory) {
        throw new Error(`User ${input.userId} not found during login update.`);
      }

      const mergedHistory = mergeIpHistoryEntries(
        currentHistory,
        input.ip,
        input.loginAt
      );

      const updated = await tx
        .update(users)
        .set({
          firstLogin: sql`COALESCE(${users.firstLogin}, ${input.loginAt})`,
          lastLogin: input.loginAt,
          lastIp: input.ip,
          ipHistory: mergedHistory,
          firstProxy: sql`COALESCE(${users.firstProxy}, ${input.proxy})`,
          lastProxy: input.proxy,
          lastVersion: input.version,
          lastPlatform: input.platform,
          lastSessionId: input.sessionId,
          updatedAt: input.loginAt,
        })
        .where(eq(users.id, input.userId))
        .returning();

      const row = updated[0];
      if (!row) {
        throw new Error(`User ${input.userId} not found during login update.`);
      }

      if (input.fastLogin !== undefined) {
        await tx
          .update(usersPreferences)
          .set({
            fastLogin: input.fastLogin,
            updatedAt: input.loginAt,
          })
          .where(eq(usersPreferences.userId, input.userId));
      }

      return row;
    });
  }

  public async createSessionAndRecordLogin(input: {
    userId: number;
    proxyId: string | null;
    ip: string;
    version: string;
    platform: string;
    userAgent: string | null;
    expiresAt: number;
    loginTime: number;
    fastLogin?: boolean;
  }): Promise<{ session: SessionRecord; user: UserRecord }> {
    return this.database.withTransaction(async (tx) => {
      const lockedRows = await tx
        .select({ id: users.id, ipHistory: users.ipHistory })
        .from(users)
        .where(eq(users.id, input.userId))
        .limit(1)
        .for("update");

      const lockedUser = lockedRows[0];
      if (!lockedUser) {
        throw new Error(`User ${input.userId} not found during login.`);
      }

      const sessionUuid = randomUUID();
      const [session] = await tx
        .insert(usersSessions)
        .values({
          sessionUuid,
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
        })
        .returning();

      if (!session) {
        throw new Error("Failed to create user session.");
      }

      const nextHistory = mergeIpHistoryEntries(
        lockedUser.ipHistory ?? [],
        input.ip,
        input.loginTime
      );

      const [user] = await tx
        .update(users)
        .set({
          firstLogin: sql`COALESCE(${users.firstLogin}, ${input.loginTime})`,
          lastLogin: input.loginTime,
          lastIp: input.ip,
          ipHistory: nextHistory,
          firstProxy: sql`COALESCE(${users.firstProxy}, ${input.proxyId})`,
          lastProxy: input.proxyId,
          lastVersion: input.version,
          lastPlatform: input.platform,
          lastSessionId: session.id,
          updatedAt: input.loginTime,
        })
        .where(eq(users.id, input.userId))
        .returning();

      if (!user) {
        throw new Error(`User ${input.userId} not found during login update.`);
      }

      if (input.fastLogin !== undefined) {
        await tx
          .update(usersPreferences)
          .set({
            fastLogin: input.fastLogin,
            updatedAt: input.loginTime,
          })
          .where(eq(usersPreferences.userId, input.userId));
      }

      return { session, user };
    });
  }

  public async getFastLoginPreference(userId: number): Promise<boolean> {
    const rows = await this.database
      .getDb()
      .select({ fastLogin: usersPreferences.fastLogin })
      .from(usersPreferences)
      .where(eq(usersPreferences.userId, userId))
      .limit(1);
    return rows[0]?.fastLogin ?? true;
  }

  public async getUserPreferences(
    userId: number
  ): Promise<UserPreferencesRecord | null> {
    const rows = await this.database
      .getDb()
      .select({
        userId: usersPreferences.userId,
        fastLogin: usersPreferences.fastLogin,
        hideFoundPins: usersPreferences.hideFoundPins,
        defaultMapLayer: usersPreferences.defaultMapLayer,
        updatedAt: usersPreferences.updatedAt,
      })
      .from(usersPreferences)
      .where(eq(usersPreferences.userId, userId))
      .limit(1);
    return rows[0] ?? null;
  }

  public async updatePreferences(input: {
    userId: number;
    preferredLanguage?: string;
    hideFoundPins?: boolean;
    fastLogin?: boolean;
    defaultMapLayer?: string;
    updatedAt: number;
  }): Promise<UserRecord> {
    return this.database.withTransaction(async (tx) => {
      const prefUpdate: Partial<typeof usersPreferences.$inferInsert> = {};
      if (input.hideFoundPins !== undefined) {
        prefUpdate.hideFoundPins = input.hideFoundPins;
      }
      if (input.fastLogin !== undefined) {
        prefUpdate.fastLogin = input.fastLogin;
      }
      if (input.defaultMapLayer !== undefined) {
        prefUpdate.defaultMapLayer = input.defaultMapLayer;
      }

      if (Object.keys(prefUpdate).length > 0) {
        prefUpdate.updatedAt = input.updatedAt;
        await tx
          .update(usersPreferences)
          .set(prefUpdate)
          .where(eq(usersPreferences.userId, input.userId));
      }

      const updateFields: Partial<typeof users.$inferInsert> = {
        updatedAt: input.updatedAt,
      };
      if (input.preferredLanguage !== undefined) {
        updateFields.preferredLanguage = input.preferredLanguage;
      }

      const updated = await tx
        .update(users)
        .set(updateFields)
        .where(eq(users.id, input.userId))
        .returning();

      const row = updated[0];
      if (!row) {
        throw new Error(`User ${input.userId} not found during preferences update.`);
      }
      return row;
    });
  }

  public async updateProfile(input: {
    userId: number;
    displayName?: string | null;
    displayNameUpdatedAt?: number | null;
    username?: string;
    usernameUpdatedAt?: number | null;
    email?: string;
    emailUpdatedAt?: number | null;
    emailVerifiedAt?: number | null;
    avatarUrl?: string | null;
    updatedAt: number;
  }): Promise<UserRecord> {
    const updateSet: Partial<typeof users.$inferInsert> = {
      updatedAt: input.updatedAt,
    };
    if (input.displayName !== undefined) {
      updateSet.displayName = input.displayName;
    }
    if (input.displayNameUpdatedAt !== undefined) {
      updateSet.displayNameUpdatedAt = input.displayNameUpdatedAt;
    }
    if (input.username !== undefined) {
      updateSet.username = input.username;
    }
    if (input.usernameUpdatedAt !== undefined) {
      updateSet.usernameUpdatedAt = input.usernameUpdatedAt;
    }
    if (input.email !== undefined) {
      updateSet.email = input.email;
    }
    if (input.emailUpdatedAt !== undefined) {
      updateSet.emailUpdatedAt = input.emailUpdatedAt;
    }
    if (input.emailVerifiedAt !== undefined) {
      updateSet.emailVerifiedAt = input.emailVerifiedAt;
    }
    if (input.avatarUrl !== undefined) {
      updateSet.avatarUrl = input.avatarUrl;
    }

    const updated = await this.database
      .getDb()
      .update(users)
      .set(updateSet)
      .where(eq(users.id, input.userId))
      .returning();

    const row = updated[0];
    if (!row) {
      throw new Error(`User ${input.userId} not found during profile update.`);
    }
    return row;
  }

  public async markEmailVerified(
    userId: number,
    verifiedAt: number
  ): Promise<UserRecord> {
    const updated = await this.database
      .getDb()
      .update(users)
      .set({
        status: "active",
        emailVerifiedAt: sql`COALESCE(${users.emailVerifiedAt}, ${verifiedAt})`,
        updatedAt: verifiedAt,
      })
      .where(eq(users.id, userId))
      .returning();

    const row = updated[0];
    if (!row) {
      throw new Error(`User ${userId} not found during email verification.`);
    }
    return row;
  }

  public async markWelcomeEmailSent(
    userId: number,
    sentAt: number
  ): Promise<void> {
    await this.database
      .getDb()
      .update(users)
      .set({
        welcomeEmailSentAt: sql`COALESCE(${users.welcomeEmailSentAt}, ${sentAt})`,
        updatedAt: sentAt,
      })
      .where(eq(users.id, userId));
  }

  public async markVerificationNudgeSent(
    userId: number,
    sentAt: number
  ): Promise<void> {
    await this.database
      .getDb()
      .update(users)
      .set({
        verificationNudgeSentAt: sql`COALESCE(${users.verificationNudgeSentAt}, ${sentAt})`,
        updatedAt: sentAt,
      })
      .where(eq(users.id, userId));
  }

  public async listActiveUsersForEmailCampaign(filter?: {
    onlyUsername?: string;
    onlyUnverified?: boolean;
  }): Promise<UserRecord[]> {
    const conditions = [eq(users.status, "active")];
    const onlyUsername = filter?.onlyUsername?.trim().replace(/^@+/, "").toLowerCase();
    if (onlyUsername) {
      conditions.push(sql`LOWER(${users.username}) = ${onlyUsername}`);
    }
    if (filter?.onlyUnverified) {
      conditions.push(isNull(users.emailVerifiedAt));
    }

    return this.database
      .getDb()
      .select()
      .from(users)
      .where(and(...conditions))
      .orderBy(asc(users.id));
  }

  public async updatePasswordHash(input: {
    userId: number;
    passwordHash: string;
    updatedAt: number;
  }): Promise<void> {
    await this.database
      .getDb()
      .update(users)
      .set({
        passwordHash: input.passwordHash,
        updatedAt: input.updatedAt,
      })
      .where(eq(users.id, input.userId));
  }

  public async exportUserData(
    userId: number
  ): Promise<UserPersonalDataExport | null> {
    const db = this.database.getDb();
    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const user = userRows[0];
    if (!user) return null;

    const { passwordHash: _omitted, ...safeUser } = user;
    void _omitted;

    const [
      prefRows,
      sessionRows,
      checklistRows,
      submissionCountRows,
      tipRows,
      videoVoteRows,
      tipVoteRows,
      oauthRows,
      roleHistoryRows,
      createdOutfitRows,
      savedOutfitRows,
      outfitVoteRows,
      garageVehicleRows,
      easterEggProgressRows,
      submittedStoreItemRows,
      submittedVehicleRows,
      submittedGuideRows,
      personalNoteRows,
    ] = await Promise.all([
      db
        .select({
          fastLogin: usersPreferences.fastLogin,
          hideFoundPins: usersPreferences.hideFoundPins,
          defaultMapLayer: usersPreferences.defaultMapLayer,
          updatedAt: usersPreferences.updatedAt,
        })
        .from(usersPreferences)
        .where(eq(usersPreferences.userId, userId))
        .limit(1),
      db
        .select({
          id: usersSessions.id,
          status: usersSessions.status,
          ip: usersSessions.ip,
          platform: usersSessions.platform,
          version: usersSessions.version,
          loginTime: usersSessions.loginTime,
          logoutTime: usersSessions.logoutTime,
          expiresAt: usersSessions.expiresAt,
        })
        .from(usersSessions)
        .where(eq(usersSessions.userId, userId))
        .orderBy(desc(usersSessions.loginTime))
        .limit(100),
      db
        .select({ pinId: userChecklists.pinId })
        .from(userChecklists)
        .where(eq(userChecklists.userId, userId)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(pinSubmissions)
        .where(eq(pinSubmissions.submittedByUserId, userId)),
      db
        .select({
          id: pinTips.id,
          pinId: pinTips.pinId,
          content: pinTips.content,
          votesCount: pinTips.votesCount,
          status: pinTips.status,
          createdAt: pinTips.createdAt,
        })
        .from(pinTips)
        .where(eq(pinTips.userId, userId))
        .orderBy(desc(pinTips.createdAt))
        .limit(500),
      db
        .select({
          videoId: userVideoVotes.videoId,
          createdAt: userVideoVotes.createdAt,
        })
        .from(userVideoVotes)
        .where(eq(userVideoVotes.userId, userId)),
      db
        .select({
          tipId: userTipVotes.tipId,
          createdAt: userTipVotes.createdAt,
        })
        .from(userTipVotes)
        .where(eq(userTipVotes.userId, userId)),
      db
        .select({
          provider: userOauthAccounts.provider,
          providerAccountId: userOauthAccounts.providerAccountId,
          createdAt: userOauthAccounts.createdAt,
        })
        .from(userOauthAccounts)
        .where(eq(userOauthAccounts.userId, userId)),
      db
        .select({
          roleId: roleHistory.roleId,
          action: roleHistory.action,
          reason: roleHistory.reason,
          createdAt: roleHistory.createdAt,
        })
        .from(roleHistory)
        .where(eq(roleHistory.userId, userId))
        .orderBy(desc(roleHistory.createdAt))
        .limit(200),
      db
        .select({
          id: outfits.id,
          slug: outfits.slug,
          titlePt: outfits.titlePt,
          characterCode: outfits.characterCode,
          status: outfits.status,
          createdAt: outfits.createdAt,
        })
        .from(outfits)
        .where(eq(outfits.authorUserId, userId))
        .orderBy(desc(outfits.createdAt))
        .limit(200),
      db
        .select({ outfitId: userSavedOutfits.outfitId })
        .from(userSavedOutfits)
        .where(eq(userSavedOutfits.userId, userId)),
      db
        .select({
          outfitId: userOutfitVotes.outfitId,
          createdAt: userOutfitVotes.createdAt,
        })
        .from(userOutfitVotes)
        .where(eq(userOutfitVotes.userId, userId)),
      db
        .select({
          vehicleId: userGarageVehicles.vehicleId,
          nickname: userGarageVehicles.nickname,
          ownedAt: userGarageVehicles.ownedAt,
        })
        .from(userGarageVehicles)
        .where(eq(userGarageVehicles.userId, userId)),
      db
        .select({
          guideId: userEasterEggProgress.guideId,
          stepId: userEasterEggProgress.stepId,
          completedAt: userEasterEggProgress.completedAt,
        })
        .from(userEasterEggProgress)
        .where(eq(userEasterEggProgress.userId, userId)),
      db
        .select({
          id: storeItems.id,
          slug: storeItems.slug,
          namePt: storeItems.namePt,
          priceUsd: storeItems.priceUsd,
          status: storeItems.status,
          createdAt: storeItems.createdAt,
        })
        .from(storeItems)
        .where(eq(storeItems.submittedByUserId, userId))
        .orderBy(desc(storeItems.createdAt))
        .limit(200),
      db
        .select({
          id: vehicles.id,
          slug: vehicles.slug,
          manufacturer: vehicles.manufacturer,
          modelName: vehicles.modelName,
          status: vehicles.status,
          createdAt: vehicles.createdAt,
        })
        .from(vehicles)
        .where(eq(vehicles.authorUserId, userId))
        .orderBy(desc(vehicles.createdAt))
        .limit(200),
      db
        .select({
          id: easterEggGuides.id,
          slug: easterEggGuides.slug,
          titlePt: easterEggGuides.titlePt,
          status: easterEggGuides.status,
          createdAt: easterEggGuides.createdAt,
        })
        .from(easterEggGuides)
        .where(eq(easterEggGuides.authorUserId, userId))
        .orderBy(desc(easterEggGuides.createdAt))
        .limit(200),
      db
        .select({
          targetType: userPersonalNotes.targetType,
          targetSlug: userPersonalNotes.targetSlug,
          targetTitle: userPersonalNotes.targetTitle,
          content: userPersonalNotes.content,
          updatedAt: userPersonalNotes.updatedAt,
        })
        .from(userPersonalNotes)
        .where(eq(userPersonalNotes.userId, userId))
        .orderBy(desc(userPersonalNotes.updatedAt))
        .limit(500),
    ]);

    return {
      exportedAt: Date.now(),
      user: safeUser,
      preferences: prefRows[0] ?? null,
      sessions: sessionRows,
      checklistPinIds: checklistRows.map((row) => row.pinId),
      submissionsCount: submissionCountRows[0]?.count ?? 0,
      pinTips: tipRows,
      videoVotes: videoVoteRows,
      tipVotes: tipVoteRows,
      oauthAccounts: oauthRows,
      roleHistory: roleHistoryRows,
      createdOutfits: createdOutfitRows,
      savedOutfitIds: savedOutfitRows.map((row) => row.outfitId),
      outfitVotes: outfitVoteRows,
      garageVehicleIds: garageVehicleRows,
      easterEggProgress: easterEggProgressRows,
      submittedStoreItems: submittedStoreItemRows,
      submittedVehicles: submittedVehicleRows,
      submittedEasterEggGuides: submittedGuideRows,
      personalNotes: personalNoteRows,
    };
  }

  public async deleteUserById(userId: number): Promise<boolean> {
    return this.database.withTransaction(async (tx) => {
      await tx
        .update(users)
        .set({ lastSessionId: null, updatedAt: Date.now() })
        .where(eq(users.id, userId));

      const deleted = await tx
        .delete(users)
        .where(eq(users.id, userId))
        .returning({ id: users.id });

      return deleted.length > 0;
    });
  }

  public async getAdminUserDetail(
    userId: number
  ): Promise<AdminUserDetailRecord | null> {
    const db = this.database.getDb();
    const now = Date.now();
    const userRows = await db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        email: users.email,
        status: users.status,
        plan: users.plan,
        roleCode: roles.code,
        roleNamePt: roles.namePt,
        roleColorHex: roles.colorHex,
        firstLogin: users.firstLogin,
        lastLogin: users.lastLogin,
        firstIp: users.firstIp,
        lastIp: users.lastIp,
        registeredIp: users.registeredIp,
        ipHistory: users.ipHistory,
        firstPlatform: users.firstPlatform,
        lastPlatform: users.lastPlatform,
        firstVersion: users.firstVersion,
        lastVersion: users.lastVersion,
        preferredLanguage: users.preferredLanguage,
        avatarUrl: users.avatarUrl,
        registeredAt: users.registeredAt,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .leftJoin(roles, eq(users.roleId, roles.id))
      .where(eq(users.id, userId))
      .limit(1);

    const row = userRows[0];
    if (!row) return null;

    const [roleRows, [activeSessionsRow], [checklistRow], [submissionsRow]] =
      await Promise.all([
        db
          .select({
            roleId: roles.id,
            code: roles.code,
            namePt: roles.namePt,
            status: userRoles.status,
            expiresAt: userRoles.expiresAt,
          })
          .from(userRoles)
          .innerJoin(roles, eq(userRoles.roleId, roles.id))
          .where(eq(userRoles.userId, userId)),
        db
          .select({ c: sql<number>`COUNT(*)::int` })
          .from(usersSessions)
          .where(
            and(
              eq(usersSessions.userId, userId),
              eq(usersSessions.status, "active"),
              sql`${usersSessions.expiresAt} > ${now}`
            )
          ),
        db
          .select({ c: sql<number>`COUNT(*)::int` })
          .from(userChecklists)
          .where(eq(userChecklists.userId, userId)),
        db
          .select({ c: sql<number>`COUNT(*)::int` })
          .from(pinSubmissions)
          .where(eq(pinSubmissions.submittedByUserId, userId)),
      ]);

    return {
      ...row,
      roleCode: row.roleCode ?? "member",
      roleNamePt: row.roleNamePt ?? "Membro",
      roleColorHex: row.roleColorHex ?? "#94a3b8",
      roles: roleRows,
      stats: {
        activeSessionsCount: Number(activeSessionsRow?.c ?? 0),
        checklistCount: Number(checklistRow?.c ?? 0),
        submissionsCount: Number(submissionsRow?.c ?? 0),
      },
    };
  }

  public async updateUserStatus(
    userId: number,
    status: "active" | "pending_verification" | "suspended" | "banned" | "deleted"
  ): Promise<boolean> {
    const updated = await this.database
      .getDb()
      .update(users)
      .set({ status, updatedAt: Date.now() })
      .where(eq(users.id, userId))
      .returning({ id: users.id });
    return updated.length > 0;
  }

  public async updateUserPlan(
    userId: number,
    plan: "free" | "vip" | "administration"
  ): Promise<boolean> {
    const updated = await this.database
      .getDb()
      .update(users)
      .set({ plan, updatedAt: Date.now() })
      .where(eq(users.id, userId))
      .returning({ id: users.id });
    return updated.length > 0;
  }
}
