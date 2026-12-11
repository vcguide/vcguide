import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type {
  IAutomatedEmailService,
  IMessageResponseBuilder,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const AutomatedEmailSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(80),
});

export const UpdateAutomatedEmailBodySchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  description: z.string().trim().max(400).optional(),
  subject: z.string().trim().min(2).max(200),
  htmlBody: z.string().trim().min(10).max(120_000),
  enabled: z.boolean().optional(),
});

export const SendTestAutomatedEmailBodySchema = z.object({
  subject: z.string().trim().min(2).max(200).optional(),
  htmlBody: z.string().trim().min(10).max(120_000).optional(),
});

export const SendBroadcastAutomatedEmailBodySchema = z.object({
  confirm: z.literal(true),
});

/**
 * Admin controller exposing editable automated email templates, test dispatch
 * (`contato@vcguide.com.br`), and full user-base broadcasts.
 */
export class AdminEmailController {
  private readonly service: IAutomatedEmailService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;

  constructor(
    service: IAutomatedEmailService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder
  ) {
    this.service = service;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
  }

  public listTemplates = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const data = await this.service.listTemplates();
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_EMAILS_LISTED",
        messageKey: "admin.emails.loaded",
        lang: resolveRequestLang(request, this.translator),
        data,
      })
    );
  };

  public updateTemplate = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      AutomatedEmailSlugParamSchema,
      request.params,
      this.translator,
      lang
    );
    const body = parseOrThrow(
      UpdateAutomatedEmailBodySchema,
      request.body,
      this.translator,
      lang
    );

    const data = await this.service.updateTemplate(
      params.slug,
      body,
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_EMAIL_UPDATED",
        messageKey: "admin.emails.updated",
        lang,
        data,
      })
    );
  };

  public resetTemplate = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      AutomatedEmailSlugParamSchema,
      request.params,
      this.translator,
      lang
    );

    const data = await this.service.resetTemplate(
      params.slug,
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_EMAIL_RESET",
        messageKey: "admin.emails.reset",
        lang,
        data,
      })
    );
  };

  public sendTestEmail = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      AutomatedEmailSlugParamSchema,
      request.params,
      this.translator,
      lang
    );
    const body = parseOrThrow(
      SendTestAutomatedEmailBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const actor = request.authUser!;
    const data = await this.service.sendTestEmail(
      params.slug,
      {
        id: actor.id,
        username: actor.username,
        displayName: null,
      },
      body
    );

    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_EMAIL_TEST_SENT",
        messageKey: "admin.emails.test_sent",
        lang,
        data,
      })
    );
  };

  public sendBroadcast = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      AutomatedEmailSlugParamSchema,
      request.params,
      this.translator,
      lang
    );
    parseOrThrow(
      SendBroadcastAutomatedEmailBodySchema,
      request.body,
      this.translator,
      lang
    );

    const data = await this.service.sendBroadcast(params.slug);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_EMAIL_BROADCAST_SENT",
        messageKey: "admin.emails.broadcast_sent",
        lang,
        data,
      })
    );
  };
}
