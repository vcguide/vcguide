import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { UnauthorizedError, ValidationError } from "../../../domain/errors/AppError.js";
import type { ITranslationService } from "../../../domain/interfaces/index.js";
import type { AuthService, RequestClientMeta } from "../../../services/AuthService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

const ALLOWED_PLATFORMS = new Set([
  "web_desktop",
  "web_mobile",
  "ios",
  "android",
  "api",
]);

const RegisterBodySchema = z.object({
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
  displayName: z.string().trim().min(1).max(100).optional(),
  preferredLanguage: z.string().trim().min(2).max(10).optional(),
  fastLogin: z.boolean().optional(),
  version: z.string().trim().max(32).optional(),
  platform: z
    .enum(["web_desktop", "web_mobile", "ios", "android", "api"])
    .optional(),
});

const LoginBodySchema = z.object({
  login: z.string().trim().min(1).max(255),
  password: z.string().min(1).max(128),
  fastLogin: z.boolean().optional(),
  version: z.string().trim().max(32).optional(),
  platform: z
    .enum(["web_desktop", "web_mobile", "ios", "android", "api"])
    .optional(),
});

export class AuthController {
  private readonly authService: AuthService;
  private readonly messages: MessageResponseBuilder;
  private readonly translator: ITranslationService;
  private readonly defaultVersion: string;

  constructor(
    authService: AuthService,
    translator: ITranslationService,
    defaultVersion: string
  ) {
    this.authService = authService;
    this.translator = translator;
    this.messages = new MessageResponseBuilder(translator);
    this.defaultVersion = defaultVersion;
  }

  public register = async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = RegisterBodySchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "body",
          reason: this.translator.t(
            issue.message,
            this.resolveLang(request),
            undefined,
            issue.message
          ),
        }))
      );
    }

    const lang = this.resolveLang(request);
    const meta = this.extractClientMeta(
      request,
      parsed.data.version,
      parsed.data.platform
    );
    const user = await this.authService.register(
      {
        ...parsed.data,
        preferredLanguage: parsed.data.preferredLanguage ?? lang,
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
    const parsed = LoginBodySchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "body",
          reason: issue.message,
        }))
      );
    }

    const lang = this.resolveLang(request);
    const meta = this.extractClientMeta(
      request,
      parsed.data.version,
      parsed.data.platform
    );
    const result = await this.authService.login(parsed.data, meta);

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

    const lang = this.resolveLang(request);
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

    const lang = this.resolveLang(request);
    const renewed = await this.authService.refreshSession(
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

    const lang = this.resolveLang(request);
    const sessions = await this.authService.listUserSessions(request.authUser.id);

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

    const lang = this.resolveLang(request);
    await this.authService.revokeUserSession(request.authUser.id, sessionId);

    return reply.code(200).send(
      this.messages.build({
        code: "SESSION_REVOKED",
        messageKey: "session.revoked.success",
        lang,
        data: { sessionId },
      })
    );
  };

  private resolveLang(request: FastifyRequest): string {
    return resolveRequestLang(request, this.translator);
  }

  private extractClientMeta(
    request: FastifyRequest,
    bodyVersion?: string,
    bodyPlatform?: string
  ): RequestClientMeta {
    const proxyHeader =
      (request.headers["x-proxy-id"] as string | undefined) ??
      (request.headers["cf-ray"] as string | undefined) ??
      null;
    const versionHeader = request.headers["x-app-version"] as string | undefined;
    const platformHeader = request.headers["x-platform"] as string | undefined;
    const userAgent =
      typeof request.headers["user-agent"] === "string"
        ? request.headers["user-agent"].slice(0, 250)
        : null;

    const rawPlatform =
      bodyPlatform ??
      platformHeader ??
      (userAgent && /Mobile|Android|iPhone/i.test(userAgent)
        ? "web_mobile"
        : "web_desktop");
    const safePlatform = ALLOWED_PLATFORMS.has(rawPlatform)
      ? rawPlatform
      : "web_desktop";

    const safeProxy = proxyHeader ? proxyHeader.trim().slice(0, 120) : null;
    const safeVersion = (bodyVersion ?? versionHeader ?? this.defaultVersion)
      .trim()
      .slice(0, 32) || this.defaultVersion;

    return {
      ip: (request.ip || "127.0.0.1").slice(0, 45),
      proxy: safeProxy,
      version: safeVersion,
      platform: safePlatform,
      userAgent,
    };
  }
}
