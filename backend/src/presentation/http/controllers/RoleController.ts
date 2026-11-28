import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { UnauthorizedError, ValidationError } from "../../../domain/errors/AppError.js";
import type {
  IMessageResponseBuilder,
  IRoleService,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import {
  buildPaginationMeta,
  resolvePaginationBounds,
} from "../helpers/pagination.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const CreateRoleSchema = z.object({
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

export const UpdateRoleSchema = z.object({
  namePt: z.string().trim().min(2).max(100).optional(),
  nameEn: z.string().trim().min(2).max(100).nullable().optional(),
  prefix: z.string().trim().max(40).optional(),
  colorHex: z.string().trim().max(16).optional(),
  weight: z.number().int().min(0).max(1000).optional(),
  permissions: z.array(z.string().trim().min(1)).optional(),
  isDefault: z.boolean().optional(),
});

export const AssignRoleSchema = z.object({
  roleCode: z.string().trim().min(2).max(50),
  reason: z.string().trim().max(300).optional(),
  expiresAt: z.number().int().positive().optional(),
  makePrimary: z.boolean().optional(),
});

export const RoleHistoryQuerySchema = z.object({
  userId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export class RoleController {
  private readonly roleService: IRoleService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;

  constructor(
    roleService: IRoleService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder
  ) {
    this.roleService = roleService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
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
    if (!request.authUser) {
      throw new UnauthorizedError();
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      CreateRoleSchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const role = await this.roleService.createRole({
      ...body,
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

  public update = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ValidationError("ID de cargo inválido.");
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      UpdateRoleSchema,
      request.body ?? {},
      this.translator,
      lang
    );
    if (Object.keys(body).length === 0) {
      throw new ValidationError(undefined, [
        { name: "body", reason: "Informe ao menos um campo para atualizar." },
      ]);
    }

    const role = await this.roleService.updateRole({
      id,
      ...body,
      actor: {
        id: request.authUser.id,
        roleCode: request.authUser.roleCode,
        roleWeight: request.authUser.roleWeight ?? 0,
        permissions: request.authUser.permissions,
      },
    });

    return reply.code(200).send(
      this.messages.build({
        code: "ROLE_UPDATED",
        messageKey: "role.updated.success",
        messageParams: { code: role.code },
        lang,
        data: { role },
      })
    );
  };

  public remove = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ValidationError("ID de cargo inválido.");
    }
    await this.roleService.deleteCustomRole(id);
    return reply.code(200).send(
      this.messages.build({
        code: "ROLE_DELETED",
        messageKey: "role.deleted.success",
        lang: resolveRequestLang(request, this.translator),
        data: { deleted: true, id },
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

    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      AssignRoleSchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const result = await this.roleService.assignRoleToUser({
      userId,
      roleCode: body.roleCode,
      actorUserId: request.authUser.id,
      actor: {
        id: request.authUser.id,
        roleCode: request.authUser.roleCode,
        roleWeight: request.authUser.roleWeight ?? 0,
        permissions: request.authUser.permissions,
      },
      reason: body.reason,
      expiresAt: body.expiresAt,
      makePrimary: body.makePrimary,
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

  public revokeFromUser = async (
    request: FastifyRequest<{ Params: { id: string; code: string } }>,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }
    const userId = Number(request.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new ValidationError("ID de usuário inválido.");
    }
    const roleCode = request.params.code.trim().toLowerCase();
    if (!roleCode) {
      throw new ValidationError();
    }

    await this.roleService.revokeRoleFromUser({
      userId,
      roleCode,
      actorUserId: request.authUser.id,
      actor: {
        id: request.authUser.id,
        roleCode: request.authUser.roleCode,
        roleWeight: request.authUser.roleWeight ?? 0,
        permissions: request.authUser.permissions,
      },
    });

    return reply.code(200).send(
      this.messages.build({
        code: "ROLE_REVOKED",
        messageKey: "role.revoked.success",
        messageParams: { roleCode },
        lang: resolveRequestLang(request, this.translator),
        data: { revoked: true, userId, roleCode },
      })
    );
  };

  public listHistory = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      RoleHistoryQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );
    const { page, limit, offset } = resolvePaginationBounds(
      query.page,
      query.limit,
      50,
      200
    );
    const result = await this.roleService.listRoleHistory({
      userId: query.userId,
      limit,
      offset,
    });
    return reply.code(200).send(
      this.messages.build({
        code: "ROLE_HISTORY_LIST",
        messageKey: "role.history.loaded",
        lang,
        data: {
          history: result.items,
          totalCount: result.total,
          pagination: buildPaginationMeta(page, limit, result.total),
        },
      })
    );
  };
}
