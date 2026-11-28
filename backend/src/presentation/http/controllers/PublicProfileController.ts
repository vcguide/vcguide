import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type {
  IMessageResponseBuilder,
  IPublicProfileService,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const PublicUsernameParamSchema = z.object({
  username: z.string().trim().min(2).max(40),
});

export class PublicProfileController {
  private readonly profileService: IPublicProfileService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;

  constructor(
    profileService: IPublicProfileService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder
  ) {
    this.profileService = profileService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
  }

  public getPublicProfile = async (
    request: FastifyRequest<{ Params: { username: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      PublicUsernameParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const profile = await this.profileService.getPublicUserProfile(
      params.username
    );
    return reply.code(200).send(
      this.messages.build({
        code: "USER_PUBLIC_PROFILE",
        messageKey: "profile.loaded",
        lang,
        data: { profile },
      })
    );
  };
}
