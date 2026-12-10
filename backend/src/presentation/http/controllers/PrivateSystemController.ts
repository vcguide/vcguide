import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  UnauthorizedError,
  ValidationError,
} from "../../../domain/errors/AppError.js";
import type {
  IAuthService,
  IMessageResponseBuilder,
  ITranslationService,
  IUserAccountService,
} from "../../../domain/interfaces/index.js";
import type { AuthCookieManager } from "../../../infrastructure/http/AuthCookieManager.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { ClientMetadataParser } from "../helpers/ClientMetadataParser.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const UpdatePreferencesBodySchema = z.object({
  preferredLanguage: z.string().trim().min(2).max(16).optional(),
  hideFoundPins: z.boolean().optional(),
  fastLogin: z.boolean().optional(),
  defaultMapLayer: z.string().trim().min(2).max(40).optional(),
});

export const UpdateProfileBodySchema = z
  .object({
    displayName: z.string().trim().min(2).max(60).optional(),
    username: z.string().trim().min(3).max(30).optional(),
    email: z.string().trim().email().max(255).optional(),
    avatarUrl: z.string().trim().max(2048).nullable().optional(),
  })
  .refine(
    (data) =>
      data.displayName !== undefined ||
      data.username !== undefined ||
      data.email !== undefined ||
      data.avatarUrl !== undefined,
    { message: "Informe ao menos um campo para atualizar." }
  );

export const ChangePasswordBodySchema = z.object({
  currentPassword: z.string().min(6).max(128),
  newPassword: z.string().min(8).max(128),
});

export const DeleteAccountBodySchema = z.object({
  username: z.string().trim().min(2).max(40),
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
});

export const RequestEmailVerificationBodySchema = z.object({
  preferredLanguage: z.string().trim().min(2).max(16).optional(),
});

export const ConfirmEmailVerificationBodySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "validation.code.invalid"),
});

export class PrivateSystemController {
  private readonly accountService: IUserAccountService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;
  private readonly authService?: Pick<
    IAuthService,
    | "requestAuthenticatedEmailVerification"
    | "confirmAuthenticatedEmailVerification"
  >;
  private readonly cookieManager?: AuthCookieManager;
  private readonly defaultVersion: string;

  constructor(
    accountService: IUserAccountService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder,
    options?: {
      authService?: Pick<
        IAuthService,
        | "requestAuthenticatedEmailVerification"
        | "confirmAuthenticatedEmailVerification"
      >;
      cookieManager?: AuthCookieManager;
      defaultVersion?: string;
    }
  ) {
    this.accountService = accountService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
    this.authService = options?.authService;
    this.cookieManager = options?.cookieManager;
    this.defaultVersion = options?.defaultVersion ?? "1.0.0";
  }

  public getMe = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }

    this.cookieManager?.ensureCsrfCookie(reply, request);

    const lang = resolveRequestLang(request, this.translator);
    const profile = await this.accountService.getProfile(
      request.authUser.id,
      request.authUser.sessionUuid
    );

    return reply.code(200).send(
      this.messages.build({
        code: "AUTH_ME",
        messageKey: "auth.me.success",
        lang,
        data: {
          ...profile,
          activeSession: {
            id: request.authUser.sessionId,
            sessionUuid: request.authUser.sessionUuid,
          },
        },
      })
    );
  };

  public getPreferences = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }
    const lang = resolveRequestLang(request, this.translator);
    const [preferences, profile] = await Promise.all([
      this.accountService.getUserPreferences(request.authUser.id),
      this.accountService.getProfile(
        request.authUser.id,
        request.authUser.sessionUuid
      ),
    ]);

    return reply.code(200).send(
      this.messages.build({
        code: "USER_PREFERENCES_LOADED",
        messageKey: "preferences.loaded",
        lang,
        data: {
          preferences,
          preferredLanguage: profile.user.preferredLanguage,
        },
      })
    );
  };

  public updatePreferences = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }

    const initialLang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      UpdatePreferencesBodySchema,
      request.body ?? {},
      this.translator,
      initialLang
    );

    const available = this.translator.getAvailableLanguages();
    if (body.preferredLanguage && !available.includes(body.preferredLanguage)) {
      throw new ValidationError(undefined, [
        { name: "preferredLanguage", reason: "Idioma não suportado." },
      ]);
    }

    const lang = this.translator.resolveLanguage(
      body.preferredLanguage ?? initialLang
    );
    const user = await this.accountService.updateUserPreferences(
      request.authUser.id,
      body
    );

    return reply.code(200).send(
      this.messages.build({
        code: "USER_PREFERENCES_UPDATED",
        messageKey: "preferences.updated",
        lang,
        data: { user },
      })
    );
  };

  public updateProfile = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      UpdateProfileBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const user = await this.accountService.updateProfile(
      request.authUser.id,
      body
    );
    return reply.code(200).send(
      this.messages.build({
        code: "USER_PROFILE_UPDATED",
        messageKey: "profile.updated",
        lang,
        data: { user },
      })
    );
  };

  public changePassword = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      ChangePasswordBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    await this.accountService.changePassword(request.authUser.id, body);
    this.cookieManager?.clearSessionCookie(reply, request);
    return reply.code(200).send(
      this.messages.build({
        code: "USER_PASSWORD_UPDATED",
        messageKey: "password.updated",
        lang,
        data: { updated: true },
      })
    );
  };

  public exportMe = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }
    const lang = resolveRequestLang(request, this.translator);
    const exportData = await this.accountService.exportPersonalData(
      request.authUser.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "ACCOUNT_EXPORTED",
        messageKey: "account.exported.success",
        lang,
        data: { exportData },
      })
    );
  };

  public deleteMe = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      DeleteAccountBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    await this.accountService.deleteAccount(request.authUser.id, {
      username: body.username,
      email: body.email,
      password: body.password,
    });
    this.cookieManager?.clearSessionCookie(reply, request);
    return reply.code(200).send(
      this.messages.build({
        code: "ACCOUNT_DELETED",
        messageKey: "account.deleted.success",
        lang,
        data: { deleted: true },
      })
    );
  };

  public requestMyEmailVerification = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }
    if (!this.authService) {
      throw new Error("AuthService is not wired for authenticated email verification.");
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      RequestEmailVerificationBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const meta = ClientMetadataParser.extractClientMeta(
      request,
      this.defaultVersion
    );
    const result = await this.authService.requestAuthenticatedEmailVerification(
      request.authUser.id,
      meta,
      body.preferredLanguage ?? lang
    );

    return reply.code(200).send(
      this.messages.build({
        code: "AUTH_ME_VERIFICATION_SENT",
        messageKey: "auth.me_verify.requested",
        lang,
        data: result,
      })
    );
  };

  public confirmMyEmailVerification = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }
    if (!this.authService) {
      throw new Error("AuthService is not wired for authenticated email verification.");
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      ConfirmEmailVerificationBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const meta = ClientMetadataParser.extractClientMeta(
      request,
      this.defaultVersion
    );
    const result = await this.authService.confirmAuthenticatedEmailVerification(
      request.authUser.id,
      body.code,
      meta
    );

    return reply.code(200).send(
      this.messages.build({
        code: "AUTH_ME_EMAIL_VERIFIED",
        messageKey: "auth.me_verify.confirmed",
        lang,
        data: result,
      })
    );
  };
}
