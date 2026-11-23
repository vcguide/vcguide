import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type { ITranslationService } from "../../../domain/interfaces/index.js";
import type { AdminOpsService } from "../../../services/AdminOpsService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";

const DeleteRedisKeySchema = z.object({
  key: z.string().trim().min(9).max(240),
});

const FlushRedisPrefixSchema = z.object({
  prefix: z.string().trim().min(9).max(160),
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
        messageKey: "auth.me.success",
        lang: this.resolveLang(request),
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
        messageKey: "auth.me.success",
        lang: this.resolveLang(request),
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
        messageKey: "auth.me.success",
        lang: this.resolveLang(request),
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
        messageKey: "auth.me.success",
        lang: this.resolveLang(request),
        data: result,
      })
    );
  };

  public getDatabase = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = await this.service.getDatabaseDiagnostics();
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_DATABASE_DIAGNOSTICS",
        messageKey: "auth.me.success",
        lang: this.resolveLang(request),
        data,
      })
    );
  };

  public listErrors = async (
    request: FastifyRequest<{ Querystring: { status?: string } }>,
    reply: FastifyReply
  ) => {
    const errors = await this.service.listErrorLogs(request.query?.status);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_ERROR_LOGS",
        messageKey: "auth.me.success",
        lang: this.resolveLang(request),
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
        messageKey: "auth.me.success",
        lang: this.resolveLang(request),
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
        messageKey: "auth.me.success",
        lang: this.resolveLang(request),
        data: { users, totalCount: users.length },
      })
    );
  };

  private resolveLang(request: FastifyRequest): string {
    const header =
      (request.headers["x-language"] as string | undefined) ??
      request.headers["accept-language"];
    return this.translator.resolveLanguage(header);
  }
}
