import { extractPgErrorCode } from "../domain/algorithms/SafeUrlValidator.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../domain/errors/AppError.js";
import type {
  ICacheService,
  IRoleRepository,
  ISessionRepository,
  IUserRepository,
  RoleRecord,
} from "../domain/interfaces/index.js";

export interface RoleActorContext {
  id: number;
  roleCode: string;
  roleWeight: number;
  permissions: string[];
}

export class RoleService {
  private readonly roleRepo: IRoleRepository;
  private readonly userRepo: IUserRepository;
  private readonly sessionRepo?: ISessionRepository;
  private readonly cache?: ICacheService;

  constructor(
    roleRepo: IRoleRepository,
    userRepo: IUserRepository,
    sessionRepo?: ISessionRepository,
    cache?: ICacheService
  ) {
    this.roleRepo = roleRepo;
    this.userRepo = userRepo;
    this.sessionRepo = sessionRepo;
    this.cache = cache;
  }

  public async listRoles(): Promise<RoleRecord[]> {
    return this.roleRepo.listAll();
  }

  public async createRole(input: {
    code: string;
    namePt: string;
    nameEn?: string;
    prefix?: string;
    colorHex?: string;
    weight: number;
    permissions: string[];
    actor?: RoleActorContext;
  }): Promise<RoleRecord> {
    if (input.actor) {
      this.assertRolePrivilegeBoundary(input.actor, input.weight, input.permissions);
    }

    const cleanCode = input.code.trim().toLowerCase();
    const existing = await this.roleRepo.findByCode(cleanCode);
    if (existing) {
      throw new ConflictError(
        "role.error.code_taken",
        "Já existe um cargo cadastrado com este código."
      );
    }

    try {
      return await this.roleRepo.create({
        code: cleanCode,
        namePt: input.namePt.trim(),
        nameEn: input.nameEn?.trim() ?? null,
        prefix: input.prefix ?? "",
        colorHex: input.colorHex ?? "#94a3b8",
        weight: input.weight,
        permissions: input.permissions,
        isSystem: false,
        isDefault: false,
      });
    } catch (err) {
      if (extractPgErrorCode(err) === "23505") {
        throw new ConflictError(
          "role.error.code_taken",
          "Já existe um cargo cadastrado com este código."
        );
      }
      throw err;
    }
  }

  public async assignRoleToUser(input: {
    userId: number;
    roleCode: string;
    actorUserId: number;
    actor?: RoleActorContext;
    reason?: string;
    expiresAt?: number;
    makePrimary?: boolean;
  }): Promise<{ username: string; roleCode: string }> {
    const user = await this.userRepo.findById(input.userId);
    if (!user) {
      throw new NotFoundError("user.error.not_found");
    }

    const role = await this.roleRepo.findByCode(input.roleCode.trim().toLowerCase());
    if (!role) {
      throw new NotFoundError("role.error.not_found");
    }

    if (input.actor) {
      this.assertRolePrivilegeBoundary(input.actor, role.weight, role.permissions);
      if (input.actor.roleCode !== "owner") {
        const targetEffective = await this.roleRepo.getUserEffectivePermissions(user.id);
        const currentTargetWeight = targetEffective.primaryRole?.weight ?? 0;
        if (
          user.id !== input.actor.id &&
          currentTargetWeight >= input.actor.roleWeight
        ) {
          throw new ForbiddenError("auth.error.forbidden");
        }
      }
    }

    await this.roleRepo.assignRoleToUser({
      userId: user.id,
      roleId: role.id,
      actorUserId: input.actorUserId,
      reason: input.reason ?? null,
      expiresAt: input.expiresAt ?? null,
      makePrimary: input.makePrimary ?? false,
    });

    /* Immediately invalidate active Redis sessions so role/permission change applies in <1ms */
    if (this.cache && this.sessionRepo?.listActiveUuidsByUserId) {
      const uuids = await this.sessionRepo.listActiveUuidsByUserId(user.id);
      await Promise.all(
        uuids.map((uuid) => this.cache!.del(this.cache!.key("session", uuid)))
      );
    }

    return { username: user.username, roleCode: role.code };
  }

  private assertRolePrivilegeBoundary(
    actor: RoleActorContext,
    targetWeight: number,
    targetPermissions: readonly string[]
  ): void {
    const isOwner = actor.roleCode === "owner";
    if (!isOwner && targetWeight >= actor.roleWeight) {
      throw new ForbiddenError("auth.error.forbidden");
    }

    const actorHasWildcard = actor.permissions.includes("*");
    if (!isOwner) {
      if (targetPermissions.includes("*") && !actorHasWildcard) {
        throw new ForbiddenError("auth.error.forbidden");
      }
      if (!actorHasWildcard) {
        for (const perm of targetPermissions) {
          if (!actor.permissions.includes(perm)) {
            throw new ForbiddenError("auth.error.forbidden");
          }
        }
      }
    }
  }
}
