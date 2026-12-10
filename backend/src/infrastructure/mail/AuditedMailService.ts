import crypto from "node:crypto";
import type {
  IMailObservabilityRepository,
  IMailService,
  MailCategory,
  SendMailInput,
  SendMailResult,
} from "../../domain/interfaces/index.js";

export interface AuditedMailServiceOptions {
  inner: IMailService;
  repo: IMailObservabilityRepository | null;
  defaultFrom?: string;
}

function extractEmailAddress(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const bracketMatch = /<([^>]+)>/.exec(trimmed);
  const candidate = (bracketMatch?.[1] ?? trimmed).trim().toLowerCase();
  return candidate.includes("@") ? candidate : null;
}

function resolveRecipientDomain(toRaw: string, category: MailCategory): string | null {
  const email = extractEmailAddress(toRaw);
  if (!email) return null;
  if (category === "contact_form" && email.endsWith("@vcguide.com.br")) {
    return email.slice(0, 160);
  }
  const atIndex = email.lastIndexOf("@");
  if (atIndex === -1 || atIndex === email.length - 1) return null;
  return email.slice(atIndex + 1, atIndex + 1 + 160);
}

function hashEmail(raw: string): string | null {
  const email = extractEmailAddress(raw);
  if (!email) return null;
  return crypto.createHash("sha256").update(email).digest("hex");
}

/**
 * Decorator around `IMailService` that persists non-blocking delivery metrics
 * (category, provider, status, latency, domain-only recipient) to PostgreSQL.
 */
export class AuditedMailService implements IMailService {
  private readonly inner: IMailService;
  private readonly repo: IMailObservabilityRepository | null;
  private readonly defaultFrom?: string;

  constructor(options: AuditedMailServiceOptions) {
    this.inner = options.inner;
    this.repo = options.repo;
    this.defaultFrom = options.defaultFrom;
  }

  public isConfigured(): boolean {
    return this.inner.isConfigured();
  }

  public async send(input: SendMailInput): Promise<SendMailResult> {
    const startedAt = Date.now();
    const category: MailCategory = input.audit?.category ?? "system_other";
    const fromMailbox = extractEmailAddress(input.from ?? this.defaultFrom);
    const recipientDomain = resolveRecipientDomain(input.to, category);
    const recipientHash = hashEmail(input.to);

    try {
      const result = await this.inner.send(input);
      const latencyMs = Math.max(0, Date.now() - startedAt);
      const status = result.delivered
        ? "delivered"
        : result.provider === "noop"
          ? "skipped"
          : "failed";

      await this.recordNonBlocking({
        direction: "outbound",
        category,
        provider: result.provider,
        status,
        userId: input.audit?.userId ?? null,
        fromMailbox,
        recipientDomain,
        recipientHash,
        department: input.audit?.department ?? null,
        language: input.audit?.language ?? null,
        messageId: result.messageId ?? null,
        latencyMs,
        createdAt: Date.now(),
      });

      return result;
    } catch (error) {
      const latencyMs = Math.max(0, Date.now() - startedAt);
      const errorMessage =
        error instanceof Error ? error.message.slice(0, 500) : String(error).slice(0, 500);

      await this.recordNonBlocking({
        direction: "outbound",
        category,
        provider: this.inner.isConfigured() ? "smtp" : "noop",
        status: "failed",
        userId: input.audit?.userId ?? null,
        fromMailbox,
        recipientDomain,
        recipientHash,
        department: input.audit?.department ?? null,
        language: input.audit?.language ?? null,
        latencyMs,
        errorMessage,
        createdAt: Date.now(),
      });

      throw error;
    }
  }

  public async close(): Promise<void> {
    await this.inner.close?.();
  }

  private async recordNonBlocking(
    payload: Parameters<IMailObservabilityRepository["recordDeliveryLog"]>[0]
  ): Promise<void> {
    if (!this.repo) return;
    try {
      await this.repo.recordDeliveryLog(payload);
    } catch {
      /* Non-blocking telemetry: DB audit failures must never break e-mail delivery */
    }
  }
}
