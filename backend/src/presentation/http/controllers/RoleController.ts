import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { UnauthorizedError, ValidationError } from "../../../domain/errors/AppError.js";
import type { ITranslationService } from "../../../domain/interfaces/index.js";
import type { RoleService } from "../../../services/RoleService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

const CreateRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[a-z0-9_]{2,50}$/),
  namePt: z.string().trim().min(2).max(100),
  nameEn: z.string().trim().min(2).max(100).optional(),
  prefix: z.string().trim().max(40).optional(),
  colorHex: z.string().trim().max(16).optional(),
  weight: z.number().int().min(0).max(1000),
  permissions: z.array(z.string().trim().min(1)).default([]),
});

const AssignRoleSchema = z.object({
  roleCode: z.string().trim().min(2).max(50),
  reason: z.string().trim().max(300).optional(),
  expiresAt: z.number().int().positive().optional(),
  makePrimary: z.boolean().optional(),
});

export class RoleController {
  private readonly roleService: RoleService;
  private readonly translator: ITranslationService;
  private readonly messages: MessageResponseBuilder;

  constructor(roleService: RoleService, translator: ITranslationService) {
    this.roleService = roleService;
    this.translator = translator;
    this.messages = new MessageResponseBuilder(translator);
  }

  public list = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const roles = await this.roleService.listRoles();

    return reply.code(200).send(
      this.messages.build({
        code: "ROLES_LIST",
        messageKey: "role.list.success",
        lang,
        data: { roles },
      })
    );
  };

  public create = async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = CreateRoleSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "body",
          reason: issue.message,
        }))
      );
    }

    if (!request.authUser) {
      throw new UnauthorizedError();
    }

    const lang = resolveRequestLang(request, this.translator);
    const role = await this.roleService.createRole({
      ...parsed.data,
      actor: {
        id: request.authUser.id,
        roleCode: request.authUser.roleCode,
        roleWeight: request.authUser.roleWeight ?? 0,
        permissions: request.authUser.permissions,
      },
    });

    return reply.code(201).send(
      this.messages.build({
        code: "ROLE_CREATED",
        messageKey: "role.created.success",
        messageParams: { code: role.code },
        lang,
        data: { role },
      })
    );
  };

  public assignToUser = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }

    const userId = Number(request.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new ValidationError("ID de usuário inválido.");
    }

    const parsed = AssignRoleSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "body",
          reason: issue.message,
        }))
      );
    }

    const lang = resolveRequestLang(request, this.translator);
    const result = await this.roleService.assignRoleToUser({
      userId,
      roleCode: parsed.data.roleCode,
      actorUserId: request.authUser.id,
      actor: {
        id: request.authUser.id,
        roleCode: request.authUser.roleCode,
        roleWeight: request.authUser.roleWeight ?? 0,
        permissions: request.authUser.permissions,
      },
      reason: parsed.data.reason,
      expiresAt: parsed.data.expiresAt,
      makePrimary: parsed.data.makePrimary,
    });

    return reply.code(200).send(
      this.messages.build({
        code: "ROLE_ASSIGNED",
        messageKey: "role.assigned.success",
        messageParams: {
          roleCode: result.roleCode,
          username: result.username,
        },
        lang,
        data: result,
      })
    );
  };
}
