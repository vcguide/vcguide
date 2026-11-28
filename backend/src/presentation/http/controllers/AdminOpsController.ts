import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type {
  IAdminOpsService,
  IMessageResponseBuilder,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import {
  buildPaginationMeta,
  resolvePaginationBounds,
} from "../helpers/pagination.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const DeleteRedisKeySchema = z.object({
  key: z.string().trim().min(9).max(240),
});

export const FlushRedisPrefixSchema = z.object({
  prefix: z.string().trim().min(9).max(160),
});

export const ErrorLogStatusQuerySchema = z.object({
  status: z.enum(["ALL", "OPEN", "RESOLVED", "IGNORED"]).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const UpdateErrorStatusBodySchema = z.object({
  status: z.enum(["OPEN", "RESOLVED", "IGNORED"]),
});

export const AdminUsersQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z
    .enum(["active", "pending_verification", "suspended", "banned", "deleted"])
    .optional(),
  plan: z.enum(["free", "vip", "administration"]).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const UpdateUserStatusBodySchema = z.object({
  status: z.enum([
    "active",
    "pending_verification",
    "suspended",
    "banned",
    "deleted",
  ]),
});

export const UpdateUserPlanBodySchema = z.object({
  plan: z.enum(["free", "vip", "administration"]),
});

export class AdminOpsController {
  private readonly service: IAdminOpsService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;

  constructor(
    service: IAdminOpsService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder
  ) {
    this.service = service;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
  }

  public getOverview = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = await this.service.getOverview();
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_OVERVIEW",
        messageKey: "admin.overview.success",
        lang: resolveRequestLang(request, this.translator),
        data,
      })
    );
  };

  public getRedis = async (
    request: FastifyRequest<{ Querystring: { pattern?: string } }>,
    reply: FastifyReply
  ) => {
    const data = await this.service.getRedisInspector(request.query?.pattern);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_REDIS_INSPECT",
        messageKey: "admin.redis.loaded",
        lang: resolveRequestLang(request, this.translator),
        data,
      })
    );
  };

  public deleteRedisKey = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const queryKey = (request.query as { key?: unknown } | undefined)?.key;
    const bodyKey = (request.body as { key?: unknown } | undefined)?.key;
    const parsed = parseOrThrow(
      DeleteRedisKeySchema,
      { key: queryKey ?? bodyKey },
      this.translator,
      lang
    );
    await this.service.deleteRedisKey(parsed.key);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_REDIS_KEY_DELETED",
        messageKey: "admin.redis.key_deleted",
        lang,
        data: { deleted: true, key: parsed.key },
      })
    );
  };

  public flushRedisPrefix = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      FlushRedisPrefixSchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const result = await this.service.flushRedisPrefix(body.prefix);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_REDIS_PREFIX_FLUSHED",
        messageKey: "admin.redis.prefix_flushed",
        lang,
        data: result,
      })
    );
  };

  public getDatabase = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = await this.service.getDatabaseDiagnostics();
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_DATABASE_DIAGNOSTICS",
        messageKey: "admin.database.loaded",
        lang: resolveRequestLang(request, this.translator),
        data,
      })
    );
  };

  public listErrors = async (
    request: FastifyRequest<{
      Querystring: { status?: string; page?: string; limit?: string };
    }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      ErrorLogStatusQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );

    if (query.page !== undefined || query.limit !== undefined) {
      const { page, limit, offset } = resolvePaginationBounds(
        query.page,
        query.limit,
        50,
        200
      );
      const paged = await this.service.listErrorLogsPaginated({
        status: query.status,
        limit,
        offset,
      });
      return reply.code(200).send(
        this.messages.build({
          code: "ADMIN_ERROR_LOGS",
          messageKey: "admin.errors.loaded",
          lang,
          data: {
            errors: paged.items,
            totalCount: paged.total,
            pagination: buildPaginationMeta(page, limit, paged.total),
          },
        })
      );
    }

    const errors = await this.service.listErrorLogs(query.status);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_ERROR_LOGS",
        messageKey: "admin.errors.loaded",
        lang,
        data: { errors, totalCount: errors.length },
      })
    );
  };

  public resolveError = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ValidationError();
    }
    await this.service.resolveErrorLog(id);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_ERROR_RESOLVED",
        messageKey: "admin.errors.resolved",
        lang: resolveRequestLang(request, this.translator),
        data: { id, status: "RESOLVED" },
      })
    );
  };

  public updateErrorStatus = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ValidationError();
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      UpdateErrorStatusBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    await this.service.updateErrorLogStatus(id, body.status);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_ERROR_STATUS_UPDATED",
        messageKey: "admin.errors.status_updated",
        lang,
        data: { id, status: body.status },
      })
    );
  };

  public listUsers = async (
    request: FastifyRequest<{
      Querystring: {
        q?: string;
        status?: string;
        plan?: string;
        page?: string;
        limit?: string;
      };
    }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      AdminUsersQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );

    if (
      query.page !== undefined ||
      query.limit !== undefined ||
      query.status !== undefined ||
      query.plan !== undefined
    ) {
      const { page, limit, offset } = resolvePaginationBounds(
        query.page,
        query.limit,
        50,
        200
      );
      const paged = await this.service.listUsersPaginated({
        query: query.q,
        status: query.status,
        plan: query.plan,
        limit,
        offset,
      });
      return reply.code(200).send(
        this.messages.build({
          code: "ADMIN_USERS_LIST",
          messageKey: "admin.users.loaded",
          lang,
          data: {
            users: paged.items,
            totalCount: paged.total,
            pagination: buildPaginationMeta(page, limit, paged.total),
          },
        })
      );
    }

    const users = await this.service.listUsers(query.q);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_USERS_LIST",
        messageKey: "admin.users.loaded",
        lang,
        data: { users, totalCount: users.length },
      })
    );
  };

  public getUserDetail = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const userId = Number(request.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new ValidationError("ID de usuário inválido.");
    }
    const user = await this.service.getUserDetail(userId);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_USER_DETAIL",
        messageKey: "admin.users.detail_loaded",
        lang: resolveRequestLang(request, this.translator),
        data: { user },
      })
    );
  };

  public updateUserStatus = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const userId = Number(request.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new ValidationError("ID de usuário inválido.");
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      UpdateUserStatusBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    await this.service.updateUserStatus(userId, body.status);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_USER_STATUS_UPDATED",
        messageKey: "admin.users.status_updated",
        lang,
        data: { userId, status: body.status },
      })
    );
  };

  public updateUserPlan = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const userId = Number(request.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new ValidationError("ID de usuário inválido.");
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      UpdateUserPlanBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    await this.service.updateUserPlan(userId, body.plan);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_USER_PLAN_UPDATED",
        messageKey: "admin.users.plan_updated",
        lang,
        data: { userId, plan: body.plan },
      })
    );
  };
}
