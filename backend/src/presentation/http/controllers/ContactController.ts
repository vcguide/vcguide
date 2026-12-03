import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type {
  IContactService,
  IMessageResponseBuilder,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const ContactBodySchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(180),
  department: z.enum(["support", "commercial", "privacy", "dmca"]),
  subject: z.string().trim().min(4).max(140),
  message: z.string().trim().min(10).max(3000),
  honeypot: z.string().max(120).optional(),
});

export class ContactController {
  private readonly contactService: IContactService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;

  constructor(
    contactService: IContactService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder
  ) {
    this.contactService = contactService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
  }

  public submit = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      ContactBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const result = await this.contactService.submitContactMessage({
      ...body,
      ip: request.ip,
    });

    return reply.code(202).send(
      this.messages.build({
        code: "CONTACT_MESSAGE_SENT",
        messageKey: "message.contact.sent",
        lang,
        data: result,
        messageParams: { recipient: result.recipient },
        fallback: `Mensagem enviada com sucesso para ${result.recipient}.`,
      })
    );
  };
}
