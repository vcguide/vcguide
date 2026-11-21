import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type { ITranslationService } from "../../../domain/interfaces/index.js";
import type { CheatService } from "../../../services/CheatService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";

const CheatsQuerySchema = z.object({
  category: z.string().trim().max(48).optional(),
  q: z.string().trim().max(120).optional(),
});

export class CheatController {
  private readonly cheatService: CheatService;
  private readonly translator: ITranslationService;
  private readonly messages: MessageResponseBuilder;

  constructor(cheatService: CheatService, translator: ITranslationService) {
    this.cheatService = cheatService;
    this.translator = translator;
    this.messages = new MessageResponseBuilder(translator);
  }

  public listCheats = async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = CheatsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      throw new ValidationError();
    }

    const cheats = await this.cheatService.listCheats(parsed.data);
    return reply.code(200).send(
      this.messages.build({
        code: "CHEATS_LIST",
        messageKey: "cheats.list.success",
        lang: this.resolveLang(request),
        data: { cheats, totalCount: cheats.length },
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
