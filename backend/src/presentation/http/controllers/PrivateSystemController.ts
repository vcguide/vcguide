import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  UnauthorizedError,
  ValidationError,
} from "../../../domain/errors/AppError.js";
import type { ITranslationService } from "../../../domain/interfaces/index.js";
import type { AuthService } from "../../../services/AuthService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";

const UpdatePreferencesBodySchema = z.object({
  preferredLanguage: z.enum(["pt-BR", "en-US"]).optional(),
  hideFoundPins: z.boolean().optional(),
});

export class PrivateSystemController {
  private readonly authService: AuthService;
  private readonly translator: ITranslationService;
  private readonly messages: MessageResponseBuilder;

  constructor(authService: AuthService, translator: ITranslationService) {
    this.authService = authService;
    this.translator = translator;
    this.messages = new MessageResponseBuilder(translator);
  }

  public getMe = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }

    const lang = this.translator.resolveLanguage(
      (request.headers["x-language"] as string | undefined) ??
        request.headers["accept-language"]
    );
    const profile = await this.authService.getProfile(request.authUser.id);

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

  public updatePreferences = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }

    const parsed = UpdatePreferencesBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "body",
          reason: issue.message,
        }))
      );
    }

    const lang = this.translator.resolveLanguage(
      parsed.data.preferredLanguage ??
        (request.headers["x-language"] as string | undefined) ??
        request.headers["accept-language"]
    );
    const user = await this.authService.updateUserPreferences(
      request.authUser.id,
      parsed.data
    );

    return reply.code(200).send(
      this.messages.build({
        code: "USER_PREFERENCES_UPDATED",
        messageKey: "auth.me.success",
        lang,
        data: { user },
      })
    );
  };
}
