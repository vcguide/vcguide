import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { UnauthorizedError, ValidationError } from "../../../domain/errors/AppError.js";
import type {
  IAuthService,
  IMessageResponseBuilder,
  ISessionService,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import type { AntiBotGuard } from "../../../infrastructure/security/AntiBotGuard.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { ClientMetadataParser } from "../helpers/ClientMetadataParser.js";
import {
  buildPaginationMeta,
  resolvePaginationBounds,
} from "../helpers/pagination.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const RegisterBodySchema = z
  .object({
    username: z
      .string()
      .trim()
      .transform((v) => v.replace(/^@+/, ""))
      .pipe(
        z
          .string()
          .regex(/^[a-zA-Z0-9._]{3,30}$/, "validation.username.invalid")
      ),
    email: z.string().trim().email("validation.email.invalid").max(255),
    password: z.string().min(8, "validation.password.weak").max(128),
    passwordConfirmation: z.string().min(1).max(128).optional(),
    displayName: z.string().trim().min(1).max(100).optional(),
    preferredLanguage: z.string().trim().min(2).max(10).optional(),
    fastLogin: z.boolean().optional(),
    website: z.string().max(200).optional(),
    turnstileToken: z.string().max(2048).optional(),
    version: z.string().trim().max(32).optional(),
    platform: z
      .enum(["web_desktop", "web_mobile", "ios", "android", "api"])
      .optional(),
  })
  .refine(
    (data) =>
      data.passwordConfirmation === undefined ||
      data.password === data.passwordConfirmation,
    {
      path: ["passwordConfirmation"],
      message: "validation.password.mismatch",
    }
  );

export const LoginBodySchema = z.object({
  login: z.string().trim().min(1).max(255),
  password: z.string().min(1).max(128),
  fastLogin: z.boolean().optional(),
  website: z.string().max(200).optional(),
  turnstileToken: z.string().max(2048).optional(),
  version: z.string().trim().max(32).optional(),
  platform: z
    .enum(["web_desktop", "web_mobile", "ios", "android", "api"])
    .optional(),
});

export const SessionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export class AuthController {
  private readonly authService: IAuthService;
  private readonly sessionService: ISessionService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;
  private readonly defaultVersion: string;
  private readonly antiBotGuard?: AntiBotGuard;

  constructor(
    authService: IAuthService,
    sessionService: ISessionService,
    translator: ITranslationService,
    defaultVersion: string,
    messages?: IMessageResponseBuilder,
    antiBotGuard?: AntiBotGuard
  ) {
    this.authService = authService;
    this.sessionService = sessionService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
    this.defaultVersion = defaultVersion;
    this.antiBotGuard = antiBotGuard;
  }

  public register = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      RegisterBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    await this.antiBotGuard?.verifySubmissionOrAuth({
      scope: "auth_register",
      ip: request.ip,
      honeypot: body.website,
      turnstileToken: body.turnstileToken,
    });

    const meta = ClientMetadataParser.extractClientMeta(
      request,
      this.defaultVersion,
      body.version,
      body.platform
    );
    const user = await this.authService.register(
      {
        username: body.username,
        email: body.email,
        password: body.password,
        displayName: body.displayName,
        preferredLanguage: body.preferredLanguage ?? lang,
        fastLogin: body.fastLogin,
      },
      meta
    );

    return reply.code(201).send(
      this.messages.build({
        code: "AUTH_REGISTERED",
        messageKey: "auth.register.success",
        messageParams: { username: user.username },
        lang,
        data: { user },
      })
    );
  };

  public login = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      LoginBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    await this.antiBotGuard?.verifySubmissionOrAuth({
      scope: "auth_login",
      ip: request.ip,
      honeypot: body.website,
      turnstileToken: body.turnstileToken,
    });

    const meta = ClientMetadataParser.extractClientMeta(
      request,
      this.defaultVersion,
      body.version,
      body.platform
    );

    let result;
    try {
      result = await this.authService.login(body, meta);
      await this.antiBotGuard?.clearAuthFailures("auth_login", request.ip);
    } catch (err) {
      await this.antiBotGuard?.recordAuthFailure("auth_login", request.ip);
      throw err;
    }

    return reply.code(200).send(
      this.messages.build({
        code: "AUTH_LOGGED_IN",
        messageKey: "auth.login.success",
        messageParams: { username: result.user.username },
        lang,
        data: result,
      })
    );
  };

  public logout = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }

    const lang = resolveRequestLang(request, this.translator);
    await this.authService.logout(request.authUser.sessionUuid);

    return reply.code(200).send(
      this.messages.build({
        code: "AUTH_LOGGED_OUT",
        messageKey: "auth.logout.success",
        lang,
        data: { revoked: true },
      })
    );
  };

  public refresh = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }

    const lang = resolveRequestLang(request, this.translator);
    const renewed = await this.sessionService.refreshSession(
      request.authUser.sessionUuid
    );

    return reply.code(200).send(
      this.messages.build({
        code: "AUTH_REFRESHED",
        messageKey: "auth.refresh.success",
        lang,
        data: renewed,
      })
    );
  };

  public listSessions = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }

    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      SessionsQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );

    if (query.page !== undefined || query.limit !== undefined) {
      const { page, limit, offset } = resolvePaginationBounds(
        query.page,
        query.limit,
        20,
        100
      );
      const paged = await this.sessionService.listUserSessionsPaginated(
        request.authUser.id,
        { limit, offset }
      );
      return reply.code(200).send(
        this.messages.build({
          code: "SESSIONS_LIST",
          messageKey: "session.list.success",
          lang,
          data: {
            sessions: paged.items,
            totalCount: paged.total,
            pagination: buildPaginationMeta(page, limit, paged.total),
          },
        })
      );
    }

    const sessions = await this.sessionService.listUserSessions(
      request.authUser.id
    );

    return reply.code(200).send(
      this.messages.build({
        code: "SESSIONS_LIST",
        messageKey: "session.list.success",
        lang,
        data: { sessions },
      })
    );
  };

  public revokeSession = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }

    const sessionId = Number(request.params.id);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new ValidationError("ID de sessão inválido.");
    }

    const lang = resolveRequestLang(request, this.translator);
    await this.sessionService.revokeUserSession(request.authUser.id, sessionId);

    return reply.code(200).send(
      this.messages.build({
        code: "SESSION_REVOKED",
        messageKey: "session.revoked.success",
        lang,
        data: { sessionId },
      })
    );
  };

  public revokeOtherSessions = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }
    const lang = resolveRequestLang(request, this.translator);
    const revokedCount = await this.sessionService.revokeOtherSessions(
      request.authUser.id,
      request.authUser.sessionUuid
    );

    return reply.code(200).send(
      this.messages.build({
        code: "SESSIONS_OTHERS_REVOKED",
        messageKey: "session.others_revoked.success",
        messageParams: { count: revokedCount },
        lang,
        data: { revokedCount },
      })
    );
  };
}
