import { randomUUID } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  ServiceUnavailableError,
  ValidationError,
} from "../../../domain/errors/AppError.js";
import type {
  IContactService,
  IMessageResponseBuilder,
  ITelemetryService,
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

type ContactOutcome = "delivered" | "unavailable" | "spam_blocked";

export class ContactController {
  private readonly contactService: IContactService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;
  private readonly telemetryService?: ITelemetryService;

  constructor(
    contactService: IContactService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder,
    telemetryService?: ITelemetryService
  ) {
    this.contactService = contactService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
    this.telemetryService = telemetryService;
  }

  /**
   * Records an anonymous, LGPD-safe contact funnel event (no name, e-mail,
   * subject, message body or IP is ever persisted in analytics_events).
   */
  private recordContactTelemetry(
    request: FastifyRequest,
    department: string,
    outcome: ContactOutcome,
    recipient?: string
  ): void {
    if (!this.telemetryService) return;

    const cfCountryRaw = request.headers["cf-ipcountry"] as string | undefined;
    const trimmed = cfCountryRaw?.trim().toUpperCase() ?? "";
    const cfCountry =
      /^[A-Z]{2}$/.test(trimmed) && !["XX", "T1"].includes(trimmed)
        ? trimmed
        : null;

    void this.telemetryService
      .ingestEvents({
        sessionKey: `contact-${randomUUID().slice(0, 16)}`,
        userId: request.authUser?.id ?? null,
        countryCode: cfCountry,
        userAgent: request.headers["user-agent"],
        events: [
          {
            eventType: "contact_form_submitted",
            pagePath: "/sobre",
            metadata: {
              department,
              outcome,
              ...(recipient ? { recipient } : {}),
              source: "api",
            },
          },
        ],
      })
      .catch(() => undefined);
  }

  public submit = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      ContactBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    let result: Awaited<ReturnType<IContactService["submitContactMessage"]>>;
    try {
      result = await this.contactService.submitContactMessage({
        ...body,
        ip: request.ip,
      });
    } catch (err) {
      if (err instanceof ServiceUnavailableError) {
        this.recordContactTelemetry(request, body.department, "unavailable");
      } else if (err instanceof ValidationError) {
        this.recordContactTelemetry(request, body.department, "spam_blocked");
      }
      throw err;
    }

    this.recordContactTelemetry(
      request,
      result.department,
      "delivered",
      result.recipient
    );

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
