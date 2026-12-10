import { describe, expect, it, vi } from "vitest";
import type {
  IMailObservabilityRepository,
  IMailService,
  MailDeliveryLogInput,
} from "../../domain/interfaces/index.js";
import { AuditedMailService } from "./AuditedMailService.js";

function createMockRepo(): {
  repo: IMailObservabilityRepository;
  logs: MailDeliveryLogInput[];
} {
  const logs: MailDeliveryLogInput[] = [];
  return {
    logs,
    repo: {
      recordDeliveryLog: vi.fn(async (input) => {
        logs.push(input);
      }),
      upsertMailboxSnapshot: vi.fn(async () => undefined),
      upsertServerMessagesBatch: vi.fn(async () => 0),
    },
  };
}

describe("AuditedMailService", () => {
  it("records delivered transactional email with domain-only recipient and metadata", async () => {
    const inner: IMailService = {
      isConfigured: () => true,
      send: vi.fn(async () => ({
        delivered: true,
        provider: "smtp" as const,
        messageId: "<msg-1@vcguide.com.br>",
      })),
    };
    const { repo, logs } = createMockRepo();
    const service = new AuditedMailService({
      inner,
      repo,
      defaultFrom: "VC Guide <noreply@vcguide.com.br>",
    });

    const result = await service.send({
      to: "User Name <User.Test@Gmail.com>",
      subject: "Verify email",
      text: "Code 123456",
      audit: {
        category: "email_verification",
        userId: 42,
        language: "pt-BR",
      },
    });

    expect(result.delivered).toBe(true);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      direction: "outbound",
      category: "email_verification",
      provider: "smtp",
      status: "delivered",
      userId: 42,
      fromMailbox: "noreply@vcguide.com.br",
      recipientDomain: "gmail.com",
      language: "pt-BR",
      messageId: "<msg-1@vcguide.com.br>",
    });
    expect(logs[0]!.recipientHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("preserves official @vcguide.com.br mailbox for contact_form submissions", async () => {
    const inner: IMailService = {
      isConfigured: () => true,
      send: vi.fn(async () => ({
        delivered: true,
        provider: "smtp" as const,
        messageId: "<contact-1@vcguide.com.br>",
      })),
    };
    const { repo, logs } = createMockRepo();
    const service = new AuditedMailService({
      inner,
      repo,
      defaultFrom: "noreply@vcguide.com.br",
    });

    await service.send({
      to: "contato@vcguide.com.br",
      subject: "Duvida",
      text: "Oi",
      audit: {
        category: "contact_form",
        department: "support",
      },
    });

    expect(logs[0]?.recipientDomain).toBe("contato@vcguide.com.br");
    expect(logs[0]?.department).toBe("support");
  });

  it("records failed status when inner send throws and rethrows original error", async () => {
    const inner: IMailService = {
      isConfigured: () => true,
      send: vi.fn(async () => {
        throw new Error("SMTP connection refused");
      }),
    };
    const { repo, logs } = createMockRepo();
    const service = new AuditedMailService({
      inner,
      repo,
      defaultFrom: "noreply@vcguide.com.br",
    });

    await expect(
      service.send({
        to: "user@example.com",
        subject: "Reset",
        text: "Code",
        audit: { category: "password_reset", userId: 7 },
      })
    ).rejects.toThrow("SMTP connection refused");

    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      category: "password_reset",
      provider: "smtp",
      status: "failed",
      userId: 7,
      errorMessage: "SMTP connection refused",
    });
  });

  it("never breaks email delivery when database audit logging fails", async () => {
    const inner: IMailService = {
      isConfigured: () => true,
      send: vi.fn(async () => ({
        delivered: true,
        provider: "smtp" as const,
        messageId: "<ok-1@vcguide.com.br>",
      })),
    };
    const failingRepo: IMailObservabilityRepository = {
      recordDeliveryLog: vi.fn(async () => {
        throw new Error("PG write timeout");
      }),
      upsertMailboxSnapshot: vi.fn(async () => undefined),
      upsertServerMessagesBatch: vi.fn(async () => 0),
    };
    const service = new AuditedMailService({
      inner,
      repo: failingRepo,
      defaultFrom: "noreply@vcguide.com.br",
    });

    const result = await service.send({
      to: "player@hotmail.com",
      subject: "Welcome",
      text: "Welcome!",
      audit: { category: "welcome", userId: 10 },
    });

    expect(result.delivered).toBe(true);
    expect(result.messageId).toBe("<ok-1@vcguide.com.br>");
  });
});
