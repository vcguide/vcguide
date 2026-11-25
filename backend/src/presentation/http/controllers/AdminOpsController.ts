import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type { ITranslationService } from "../../../domain/interfaces/index.js";
import type { AdminOpsService } from "../../../services/AdminOpsService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

const DeleteRedisKeySchema = z.object({
  key: z.string().trim().min(9).max(240),
});

const FlushRedisPrefixSchema = z.object({
  prefix: z.string().trim().min(9).max(160),
});

const ErrorLogStatusQuerySchema = z.object({
  status: z.enum(["ALL", "OPEN", "RESOLVED", "IGNORED"]).optional(),
});

export class AdminOpsController {
  private readonly service: AdminOpsService;
  private readonly translator: ITranslationService;
  private readonly messages: MessageResponseBuilder;

  constructor(service: AdminOpsService, translator: ITranslationService) {
    this.service = service;
    this.translator = translator;
    this.messages = new MessageResponseBuilder(translator);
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
    const parsed = DeleteRedisKeySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      throw new ValidationError();
    }
    await this.service.deleteRedisKey(parsed.data.key);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_REDIS_KEY_DELETED",
        messageKey: "admin.redis.key_deleted",
        lang: resolveRequestLang(request, this.translator),
        data: { deleted: true, key: parsed.data.key },
      })
    );
  };

  public flushRedisPrefix = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const parsed = FlushRedisPrefixSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      throw new ValidationError();
    }
    const result = await this.service.flushRedisPrefix(parsed.data.prefix);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_REDIS_PREFIX_FLUSHED",
        messageKey: "admin.redis.prefix_flushed",
        lang: resolveRequestLang(request, this.translator),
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
    request: FastifyRequest<{ Querystring: { status?: string } }>,
    reply: FastifyReply
  ) => {
    const parsed = ErrorLogStatusQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      throw new ValidationError();
    }
    const errors = await this.service.listErrorLogs(parsed.data.status);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_ERROR_LOGS",
        messageKey: "admin.errors.loaded",
        lang: resolveRequestLang(request, this.translator),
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

  public listUsers = async (
    request: FastifyRequest<{ Querystring: { q?: string } }>,
    reply: FastifyReply
  ) => {
    const users = await this.service.listUsers(request.query?.q);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_USERS_LIST",
        messageKey: "admin.users.loaded",
        lang: resolveRequestLang(request, this.translator),
        data: { users, totalCount: users.length },
      })
    );
  };
}
