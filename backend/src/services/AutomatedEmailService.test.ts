import { describe, expect, it, vi } from "vitest";
import { ConfigRegistry } from "../config/ConfigRegistry.js";
import type {
  AutomatedEmailRecipientRow,
  AutomatedEmailTemplateRecord,
  IAutomatedEmailRepository,
  ICacheService,
  IMailService,
  SendMailInput,
} from "../domain/interfaces/index.js";
import {
  WEEKEND_CALL_DEFAULT_HTML,
  WEEKEND_CALL_SLUG,
} from "../infrastructure/mail/DefaultAutomatedEmailTemplates.js";
import { AutomatedEmailService } from "./AutomatedEmailService.js";
import path from "node:path";

function createTestDeps() {
  const now = Date.now();
  const templates: AutomatedEmailTemplateRecord[] = [
    {
      id: 1,
      slug: WEEKEND_CALL_SLUG,
      name: "CHAMADA DO FINAL DE SEMANA",
      description: "Campanha semanal",
      subject: "O final de semana pede GTA 6!",
      htmlBody: WEEKEND_CALL_DEFAULT_HTML,
      enabled: true,
      scheduleCron: "0 18 * * 5",
      lastTestSentAt: null,
      lastBroadcastAt: null,
      lastBroadcastCount: 0,
      updatedByUserId: null,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const recipients: AutomatedEmailRecipientRow[] = [
    {
      userId: 1,
      username: "lucas",
      displayName: "Lucas <Admin>",
      email: "lucas@example.com",
      preferredLanguage: "pt-BR",
      pinsFound: 100,
    },
    {
      userId: 2,
      username: "luiza",
      displayName: null,
      email: "luiza@example.com",
      preferredLanguage: "pt-BR",
      pinsFound: 25,
    },
  ];

  const sentEmails: SendMailInput[] = [];
  const lockSet = new Set<string>();

  const repo: IAutomatedEmailRepository = {
    listTemplates: vi.fn(async () => templates),
    findBySlug: vi.fn(
      async (slug) => templates.find((t) => t.slug === slug) ?? null
    ),
    updateTemplate: vi.fn(async (slug, input) => {
      const match = templates.find((t) => t.slug === slug);
      if (!match) return null;
      match.subject = input.subject;
      match.htmlBody = input.htmlBody;
      if (input.name !== undefined) match.name = input.name;
      if (input.description !== undefined) match.description = input.description;
      if (input.enabled !== undefined) match.enabled = input.enabled;
      match.updatedByUserId = input.updatedByUserId;
      match.updatedAt = input.updatedAt;
      return match;
    }),
    markTestSent: vi.fn(async (slug, sentAt) => {
      const match = templates.find((t) => t.slug === slug);
      if (match) match.lastTestSentAt = sentAt;
    }),
    markBroadcastSent: vi.fn(async (slug, sentAt, sentCount) => {
      const match = templates.find((t) => t.slug === slug);
      if (match) {
        match.lastBroadcastAt = sentAt;
        match.lastBroadcastCount = sentCount;
      }
    }),
    getPublishedPinsCount: vi.fn(async () => 200),
    getUserPinsFound: vi.fn(async (userId) => (userId === 1 ? 100 : 25)),
    countBroadcastRecipients: vi.fn(async () => recipients.length),
    listBroadcastRecipients: vi.fn(async () => recipients),
  };

  const mailService: IMailService = {
    isConfigured: () => true,
    send: vi.fn(async (input) => {
      sentEmails.push(input);
      if (input.to === "fail@example.com") {
        throw new Error("Mailbox rejected");
      }
      return {
        delivered: true,
        provider: "smtp" as const,
        messageId: `<msg-${sentEmails.length}@vcguide.com.br>`,
      };
    }),
  };

  const cache: ICacheService = {
    key: (...parts) => `test:${parts.join(":")}`,
    isCircuitOpen: () => false,
    getJson: async () => null,
    setJson: async () => undefined,
    setIfNotExists: async (key) => {
      if (lockSet.has(key)) return false;
      lockSet.add(key);
      return true;
    },
    del: async (key) => {
      lockSet.delete(key);
    },
    deleteByPrefix: async () => 0,
    checkRateLimit: async (_s, _i, limit) => ({
      allowed: true,
      remaining: limit,
      resetAtEpochMs: Date.now() + 60_000,
    }),
    ping: async () => ({ ok: true, latencyMs: 1 }),
    close: async () => undefined,
  };

  const configDir = path.resolve(process.cwd(), "../config");
  const configProvider = new ConfigRegistry(configDir);

  const service = new AutomatedEmailService({
    repo,
    mailService,
    cache,
    configProvider,
    testRecipient: "contato@vcguide.com.br",
    broadcastThrottleMs: 0,
  });

  return { service, repo, sentEmails, recipients, templates };
}

describe("AutomatedEmailService", () => {
  it("always sends test email strictly to contato@vcguide.com.br with escaped user & real progress stats", async () => {
    const { service, sentEmails, templates } = createTestDeps();

    const res = await service.sendTestEmail(
      WEEKEND_CALL_SLUG,
      { id: 1, username: "lucas", displayName: "Lucas <Admin>" },
      {
        subject: "O final de semana pede GTA 6!",
        htmlBody: WEEKEND_CALL_DEFAULT_HTML,
      }
    );

    expect(res.sent).toBe(true);
    expect(res.to).toBe("contato@vcguide.com.br");
    expect(res.subject).toBe("[TESTE] O final de semana pede GTA 6!");
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]!.to).toBe("contato@vcguide.com.br");
    expect(sentEmails[0]!.html).toContain("Lucas &lt;Admin&gt;");
    expect(sentEmails[0]!.html).toContain("50%");
    expect(sentEmails[0]!.html).toContain("100 ");
    expect(sentEmails[0]!.html).toContain("/ 200");
    expect(sentEmails[0]!.audit?.category).toBe("automated_campaign");
    expect(templates[0]!.lastTestSentAt).not.toBeNull();
  });

  it("broadcasts personalized progress emails to all users and continues if one fails", async () => {
    const { service, sentEmails, recipients, templates } = createTestDeps();
    recipients.push({
      userId: 3,
      username: "broken",
      displayName: null,
      email: "fail@example.com",
      preferredLanguage: "pt-BR",
      pinsFound: 10,
    });

    const result = await service.sendBroadcast(WEEKEND_CALL_SLUG);

    expect(result.totalRecipients).toBe(3);
    expect(result.sentCount).toBe(2);
    expect(result.failedCount).toBe(1);
    expect(result.failures).toEqual([
      { username: "broken", error: "Mailbox rejected" },
    ]);
    expect(sentEmails).toHaveLength(3);
    expect(sentEmails[1]!.to).toBe("luiza@example.com");
    expect(sentEmails[1]!.html).toContain("@luiza");
    expect(sentEmails[1]!.html).toContain("12.5%");
    expect(sentEmails[1]!.html).toContain("Faltam <strong style=\"color:#e9e4ff;\">175</strong>");
    expect(templates[0]!.lastBroadcastCount).toBe(2);
  });

  it("updates and resets templates cleanly", async () => {
    const { service } = createTestDeps();

    const updated = await service.updateTemplate(
      WEEKEND_CALL_SLUG,
      {
        subject: "Novo título",
        htmlBody: "<p>Olá {user}, progresso {progress}</p>",
      },
      1
    );
    expect(updated.subject).toBe("Novo título");

    const reset = await service.resetTemplate(WEEKEND_CALL_SLUG, 1);
    expect(reset.subject).toBe("O final de semana pede GTA 6!");
    expect(reset.htmlBody).toContain("CHAMADA DO FINAL DE SEMANA");
  });
});
