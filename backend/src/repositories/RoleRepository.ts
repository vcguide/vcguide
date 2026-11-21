import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import type {
  IRoleRepository,
  RoleRecord,
} from "../domain/interfaces/index.js";
import type { PostgresDatabase } from "../infrastructure/database/PostgresDatabase.js";
import {
  roleHistory,
  roles,
  userRoles,
  users,
} from "../infrastructure/database/schema.js";

export class RoleRepository implements IRoleRepository {
  private readonly database: PostgresDatabase;

  constructor(database: PostgresDatabase) {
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
    const rows = await this.database
      .getDb()
      .select()
      .from(roles)
      .where(eq(roles.isDefault, true))
      .orderBy(roles.weight)
      .limit(1);
    if (rows[0]) return rows[0];

    const fallback = await this.database
      .getDb()
      .select()
      .from(roles)
      .orderBy(roles.weight)
      .limit(1);
    return fallback[0] ?? null;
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
    const inserted = await this.database
      .getDb()
      .insert(roles)
      .values({
        code: input.code,
        namePt: input.namePt,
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

    const row = inserted[0];
    if (!row) {
      throw new Error("Failed to insert role.");
    }
    return row;
  }

  public async getUserEffectivePermissions(userId: number): Promise<{
    primaryRole: RoleRecord | null;
    roles: RoleRecord[];
    permissions: string[];
  }> {
    const now = Date.now();
    const db = this.database.getDb();

    const userRow = await db
      .select({ roleId: users.roleId })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    const primaryRoleId = userRow[0]?.roleId;
    const primaryRole = primaryRoleId ? await this.findById(primaryRoleId) : null;

    const assignedRows = await db
      .select({ role: roles })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(
        and(
          eq(userRoles.userId, userId),
          eq(userRoles.status, "active"),
          or(isNull(userRoles.expiresAt), gt(userRoles.expiresAt, now))
        )
      );

    const roleMap = new Map<number, RoleRecord>();
    if (primaryRole) {
      roleMap.set(primaryRole.id, primaryRole);
    }
    for (const row of assignedRows) {
      roleMap.set(row.role.id, row.role);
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
}
