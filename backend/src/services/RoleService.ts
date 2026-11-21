import {
  ConflictError,
  NotFoundError,
} from "../domain/errors/AppError.js";
import type {
  IRoleRepository,
  IUserRepository,
  RoleRecord,
} from "../domain/interfaces/index.js";

export class RoleService {
  private readonly roleRepo: IRoleRepository;
  private readonly userRepo: IUserRepository;

  constructor(roleRepo: IRoleRepository, userRepo: IUserRepository) {
    this.roleRepo = roleRepo;
    this.userRepo = userRepo;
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
  }): Promise<RoleRecord> {
    const cleanCode = input.code.trim().toLowerCase();
    const existing = await this.roleRepo.findByCode(cleanCode);
    if (existing) {
      throw new ConflictError(
        "role.error.code_taken",
        "Já existe um cargo cadastrado com este código."
      );
    }

    return this.roleRepo.create({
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
  }

  public async assignRoleToUser(input: {
    userId: number;
    roleCode: string;
    actorUserId: number;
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

    await this.roleRepo.assignRoleToUser({
      userId: user.id,
      roleId: role.id,
      actorUserId: input.actorUserId,
      reason: input.reason ?? null,
      expiresAt: input.expiresAt ?? null,
      makePrimary: input.makePrimary ?? false,
    });

    return { username: user.username, roleCode: role.code };
  }
}
