import type { FastifyReply, FastifyRequest } from "fastify";
import { describe, expect, it, vi } from "vitest";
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
import { ContactController } from "./ContactController.js";

const translator: ITranslationService = {
  reload: () => undefined,
  getAvailableLanguages: () => ["pt-BR"],
  getDictionary: () => ({}),
  resolveLanguage: () => "pt-BR",
  t: (key, _lang, _params, fallback) => fallback ?? key,
};

const messages: IMessageResponseBuilder = {
  build: (params) =>
    ({ ...params, message: params.fallback ?? params.messageKey }) as never,
};

const body = {
  name: "Lucas Silva",
  email: "lucas@example.com",
  department: "commercial" as const,
  subject: "Parceria e Banner",
  message: "Gostaria de anunciar minha loja gamer no VC Guide.",
};

function makeRequest(): FastifyRequest {
  return {
    body,
    ip: "203.0.113.10",
    headers: { "user-agent": "Mozilla/5.0", "cf-ipcountry": "BR" },
  } as unknown as FastifyRequest;
}

function makeReply(): FastifyReply {
  const reply = {
    code: vi.fn(() => reply),
    send: vi.fn(() => reply),
  };
  return reply as unknown as FastifyReply;
}

function makeTelemetry() {
  const ingestEvents = vi.fn<ITelemetryService["ingestEvents"]>(async () => ({
    accepted: 1,
  }));
  const telemetry = { ingestEvents } as unknown as ITelemetryService;
  return { telemetry, ingestEvents };
}

function expectNoPii(metadata: Record<string, unknown> | undefined) {
  const serialized = JSON.stringify(metadata ?? {});
  expect(serialized).not.toContain(body.email);
  expect(serialized).not.toContain(body.name);
  expect(serialized).not.toContain(body.subject);
  expect(serialized).not.toContain(body.message);
  expect(serialized).not.toContain("203.0.113.10");
}

describe("ContactController telemetry", () => {
  it("records a delivered contact_form_submitted event without PII", async () => {
    const contactService: IContactService = {
      submitContactMessage: vi.fn(async () => ({
        accepted: true,
        department: "commercial" as const,
        recipient: "comercial@vcguide.com.br",
        messageId: "re_1",
      })),
    };
    const { telemetry, ingestEvents } = makeTelemetry();
    const controller = new ContactController(
      contactService,
      translator,
      messages,
      telemetry
    );

    await controller.submit(makeRequest(), makeReply());

    expect(ingestEvents).toHaveBeenCalledTimes(1);
    const call = ingestEvents.mock.calls[0]?.[0];
    const event = call?.events[0];
    expect(event?.eventType).toBe("contact_form_submitted");
    expect(event?.metadata).toMatchObject({
      department: "commercial",
      outcome: "delivered",
      recipient: "comercial@vcguide.com.br",
    });
    expect(call?.countryCode).toBe("BR");
    expectNoPii(event?.metadata);
  });

  it("records unavailable outcome and rethrows when mail is not configured", async () => {
    const contactService: IContactService = {
      submitContactMessage: vi.fn(async () => {
        throw new ServiceUnavailableError("error.mail_unavailable.detail", "x");
      }),
    };
    const { telemetry, ingestEvents } = makeTelemetry();
    const controller = new ContactController(
      contactService,
      translator,
      messages,
      telemetry
    );

    await expect(
      controller.submit(makeRequest(), makeReply())
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
    const event = ingestEvents.mock.calls[0]?.[0]?.events[0];
    expect(event?.metadata).toMatchObject({
      department: "commercial",
      outcome: "unavailable",
    });
    expectNoPii(event?.metadata);
  });

  it("records spam_blocked outcome and rethrows on honeypot rejection", async () => {
    const contactService: IContactService = {
      submitContactMessage: vi.fn(async () => {
        throw new ValidationError("spam", [
          { name: "honeypot", reason: "must_be_empty" },
        ]);
      }),
    };
    const { telemetry, ingestEvents } = makeTelemetry();
    const controller = new ContactController(
      contactService,
      translator,
      messages,
      telemetry
    );

    await expect(
      controller.submit(makeRequest(), makeReply())
    ).rejects.toBeInstanceOf(ValidationError);
    const event = ingestEvents.mock.calls[0]?.[0]?.events[0];
    expect(event?.metadata).toMatchObject({ outcome: "spam_blocked" });
    expectNoPii(event?.metadata);
  });
});
