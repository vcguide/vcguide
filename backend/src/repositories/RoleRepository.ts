import { and, desc, eq, gt, isNull, ne, or, sql } from "drizzle-orm";
import type {
  IAppDatabase,
  IRoleRepository,
  PaginatedResult,
  RoleHistoryRecord,
  RoleRecord,
} from "../domain/interfaces/index.js";
import {
  roleHistory,
  roles,
  userRoles,
  users,
} from "../infrastructure/database/schema.js";

export class RoleRepository implements IRoleRepository {
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
    this.database = database;
  }

  public async findByCode(code: string): Promise<RoleRecord | null> {
    const rows = await this.database
      .getDb()
      .select()
      .from(roles)
      .where(eq(roles.code, code))
      .limit(1);
    return rows[0] ?? null;
  }

  public async findById(id: number): Promise<RoleRecord | null> {
    const rows = await this.database
      .getDb()
      .select()
      .from(roles)
      .where(eq(roles.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  public async findDefaultRole(): Promise<RoleRecord | null> {
    const db = this.database.getDb();
    const defaultRows = await db
      .select()
      .from(roles)
      .where(eq(roles.isDefault, true))
      .limit(1);
    if (defaultRows[0]) return defaultRows[0];

    const fallbackRows = await db
      .select()
      .from(roles)
      .orderBy(roles.weight)
      .limit(1);
    return fallbackRows[0] ?? null;
  }

  public async listAll(): Promise<RoleRecord[]> {
    return this.database.getDb().select().from(roles).orderBy(desc(roles.weight));
  }

  public async create(input: {
    code: string;
    namePt: string;
    nameEn?: string | null;
    prefix?: string;
    colorHex?: string;
    weight: number;
    permissions: string[];
    isSystem?: boolean;
    isDefault?: boolean;
  }): Promise<RoleRecord> {
    const now = Date.now();
    const rows = await this.database
      .getDb()
      .insert(roles)
      .values({
        code: input.code.trim().toLowerCase(),
        namePt: input.namePt.trim(),
        nameEn: input.nameEn ?? null,
        prefix: input.prefix ?? "",
        colorHex: input.colorHex ?? "#94a3b8",
        weight: input.weight,
        permissions: input.permissions,
        isSystem: input.isSystem ?? false,
        isDefault: input.isDefault ?? false,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    const created = rows[0];
    if (!created) {
      throw new Error("Failed to insert role.");
    }
    return created;
  }

  public async updateRole(
    id: number,
    input: {
      namePt?: string;
      nameEn?: string | null;
      prefix?: string;
      colorHex?: string;
      weight?: number;
      permissions?: string[];
      isDefault?: boolean;
    }
  ): Promise<RoleRecord | null> {
    const now = Date.now();
    return this.database.withTransaction(async (tx) => {
      if (input.isDefault) {
        await tx
          .update(roles)
          .set({ isDefault: false, updatedAt: now })
          .where(ne(roles.id, id));
      }

      const updateSet: Partial<typeof roles.$inferInsert> = { updatedAt: now };
      if (input.namePt !== undefined) updateSet.namePt = input.namePt.trim();
      if (input.nameEn !== undefined) updateSet.nameEn = input.nameEn;
      if (input.prefix !== undefined) updateSet.prefix = input.prefix;
      if (input.colorHex !== undefined) updateSet.colorHex = input.colorHex;
      if (input.weight !== undefined) updateSet.weight = input.weight;
      if (input.permissions !== undefined) updateSet.permissions = input.permissions;
      if (input.isDefault !== undefined) updateSet.isDefault = input.isDefault;

      const updated = await tx
        .update(roles)
        .set(updateSet)
        .where(eq(roles.id, id))
        .returning();

      return updated[0] ?? null;
    });
  }

  public async deleteCustomRole(id: number): Promise<boolean> {
    return this.database.withTransaction(async (tx) => {
      const [existing] = await tx
        .select({ id: roles.id, isSystem: roles.isSystem })
        .from(roles)
        .where(eq(roles.id, id))
        .limit(1);
      if (!existing || existing.isSystem) {
        return false;
      }

      const [primaryCountRow] = await tx
        .select({ c: sql<number>`COUNT(*)::int` })
        .from(users)
        .where(eq(users.roleId, id));
      if (Number(primaryCountRow?.c ?? 0) > 0) {
        return false;
      }

      const deleted = await tx
        .delete(roles)
        .where(and(eq(roles.id, id), eq(roles.isSystem, false)))
        .returning({ id: roles.id });
      return deleted.length > 0;
    });
  }

  public async getUserEffectivePermissions(userId: number): Promise<{
    primaryRole: RoleRecord | null;
    roles: RoleRecord[];
    permissions: string[];
    nearestRoleExpiresAt: number | null;
  }> {
    const now = Date.now();
    const db = this.database.getDb();

    const [primaryRows, assignedRows] = await Promise.all([
      db
        .select({ role: roles })
        .from(users)
        .leftJoin(roles, eq(users.roleId, roles.id))
        .where(eq(users.id, userId))
        .limit(1),
      db
        .select({ role: roles, expiresAt: userRoles.expiresAt })
        .from(userRoles)
        .innerJoin(roles, eq(userRoles.roleId, roles.id))
        .where(
          and(
            eq(userRoles.userId, userId),
            eq(userRoles.status, "active"),
            or(isNull(userRoles.expiresAt), gt(userRoles.expiresAt, now))
          )
        ),
    ]);

    const primaryRole = primaryRows[0]?.role ?? null;

    const roleMap = new Map<number, RoleRecord>();
    if (primaryRole) {
      roleMap.set(primaryRole.id, primaryRole);
    }

    let nearestRoleExpiresAt: number | null = null;
    for (const row of assignedRows) {
      roleMap.set(row.role.id, row.role);
      if (
        row.expiresAt !== null &&
        row.expiresAt > now &&
        (nearestRoleExpiresAt === null || row.expiresAt < nearestRoleExpiresAt)
      ) {
        nearestRoleExpiresAt = row.expiresAt;
      }
    }

    const activeRoles = [...roleMap.values()].sort((a, b) => b.weight - a.weight);
    const permissionSet = new Set<string>();
    for (const r of activeRoles) {
      for (const perm of r.permissions) {
        permissionSet.add(perm);
      }
    }

    return {
      primaryRole,
      roles: activeRoles,
      permissions: [...permissionSet],
      nearestRoleExpiresAt,
    };
  }

  public async assignRoleToUser(input: {
    userId: number;
    roleId: number;
    actorUserId: number | null;
    reason?: string | null;
    expiresAt?: number | null;
    makePrimary?: boolean;
  }): Promise<void> {
    const now = Date.now();
    await this.database.withTransaction(async (tx) => {
      await tx
        .insert(userRoles)
        .values({
          userId: input.userId,
          roleId: input.roleId,
          status: "active",
          grantedByUserId: input.actorUserId,
          expiresAt: input.expiresAt ?? null,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [userRoles.userId, userRoles.roleId],
          set: {
            status: "active",
            grantedByUserId: input.actorUserId,
            expiresAt: input.expiresAt ?? null,
            updatedAt: now,
          },
        });

      if (input.makePrimary) {
        await tx
          .update(users)
          .set({ roleId: input.roleId, updatedAt: now })
          .where(eq(users.id, input.userId));
      }

      await tx.insert(roleHistory).values({
        userId: input.userId,
        roleId: input.roleId,
        action: "granted",
        actorUserId: input.actorUserId,
        reason: input.reason ?? null,
        createdAt: now,
      });
    });
  }

  public async revokeRoleFromUser(input: {
    userId: number;
    roleId: number;
    actorUserId: number | null;
    reason?: string | null;
  }): Promise<boolean> {
    const now = Date.now();
    return this.database.withTransaction(async (tx) => {
      const revokedAssignments = await tx
        .update(userRoles)
        .set({ status: "revoked", updatedAt: now })
        .where(
          and(
            eq(userRoles.userId, input.userId),
            eq(userRoles.roleId, input.roleId),
            eq(userRoles.status, "active")
          )
        )
        .returning({ id: userRoles.id });

      const [userRow] = await tx
        .select({ id: users.id, roleId: users.roleId })
        .from(users)
        .where(eq(users.id, input.userId))
        .limit(1);

      let demotedPrimary = false;
      if (userRow && userRow.roleId === input.roleId) {
        const remaining = await tx
          .select({ roleId: roles.id })
          .from(userRoles)
          .innerJoin(roles, eq(userRoles.roleId, roles.id))
          .where(
            and(
              eq(userRoles.userId, input.userId),
              eq(userRoles.status, "active"),
              ne(userRoles.roleId, input.roleId),
              or(isNull(userRoles.expiresAt), gt(userRoles.expiresAt, now))
            )
          )
          .orderBy(desc(roles.weight))
          .limit(1);

        let fallbackRoleId = remaining[0]?.roleId;
        if (!fallbackRoleId) {
          const [defaultRole] = await tx
            .select({ id: roles.id })
            .from(roles)
            .where(and(eq(roles.isDefault, true), ne(roles.id, input.roleId)))
            .limit(1);
          fallbackRoleId = defaultRole?.id;
        }
        if (!fallbackRoleId) {
          const [lowestRole] = await tx
            .select({ id: roles.id })
            .from(roles)
            .where(ne(roles.id, input.roleId))
            .orderBy(roles.weight)
            .limit(1);
          fallbackRoleId = lowestRole?.id;
        }

        if (fallbackRoleId) {
          await tx
            .update(users)
            .set({ roleId: fallbackRoleId, updatedAt: now })
            .where(eq(users.id, input.userId));
          demotedPrimary = true;
        }
      }

      if (revokedAssignments.length === 0 && !demotedPrimary) {
        return false;
      }

      await tx.insert(roleHistory).values({
        userId: input.userId,
        roleId: input.roleId,
        action: "revoked",
        actorUserId: input.actorUserId,
        reason: input.reason ?? null,
        createdAt: now,
      });

      return true;
    });
  }

  public async listRoleHistory(options?: {
    userId?: number;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<RoleHistoryRecord>> {
    const db = this.database.getDb();
    const limit = Math.max(1, Math.min(options?.limit ?? 50, 200));
    const offset = Math.max(0, options?.offset ?? 0);

    const whereClause = options?.userId
      ? eq(roleHistory.userId, options.userId)
      : undefined;

    const [items, [countRow]] = await Promise.all([
      db
        .select({
          id: roleHistory.id,
          userId: roleHistory.userId,
          username: users.username,
          roleId: roleHistory.roleId,
          roleCode: roles.code,
          roleNamePt: roles.namePt,
          action: roleHistory.action,
          actorUserId: roleHistory.actorUserId,
          actorUsername: sql<string | null>`(SELECT u2.username FROM users u2 WHERE u2.id = ${roleHistory.actorUserId} LIMIT 1)`,
          reason: roleHistory.reason,
          createdAt: roleHistory.createdAt,
        })
        .from(roleHistory)
        .leftJoin(users, eq(roleHistory.userId, users.id))
        .innerJoin(roles, eq(roleHistory.roleId, roles.id))
        .where(whereClause)
        .orderBy(desc(roleHistory.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ total: sql<number>`COUNT(*)::int` })
        .from(roleHistory)
        .where(whereClause),
    ]);

    return {
      items,
      total: Number(countRow?.total ?? 0),
      limit,
      offset,
    };
  }
}
