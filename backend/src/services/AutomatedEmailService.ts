import {
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from "../domain/errors/AppError.js";
import type {
  AutomatedEmailBroadcastResultDto,
  AutomatedEmailListResultDto,
  AutomatedEmailTemplateDto,
  AutomatedEmailTemplateVariableDto,
  AutomatedEmailTestResultDto,
  IAutomatedEmailRepository,
  IAutomatedEmailService,
  ICacheService,
  IConfigProvider,
  IMailService,
} from "../domain/interfaces/index.js";
import { DEFAULT_AUTOMATED_EMAIL_TEMPLATES } from "../infrastructure/mail/DefaultAutomatedEmailTemplates.js";

export interface AutomatedEmailServiceOptions {
  repo: IAutomatedEmailRepository;
  mailService: IMailService;
  cache: ICacheService;
  configProvider: IConfigProvider;
  testRecipient: string;
  broadcastThrottleMs?: number;
}

interface TemplateVariableValues {
  user: string;
  username: string;
  progress: string;
  progressPercent: number;
  pinsFound: number;
  pinsTotal: number;
  pinsRemaining: number;
  siteUrl: string;
}

const TEMPLATE_VARIABLES: AutomatedEmailTemplateVariableDto[] = [
  {
    token: "{user}",
    label: "Nome de exibição ou @username",
    example: "Lucas",
  },
  {
    token: "{username}",
    label: "Username sem @",
    example: "lucas",
  },
  {
    token: "{progress}",
    label: "Progresso formatado em %",
    example: "12.5%",
  },
  {
    token: "{progress_percent}",
    label: "Número 0–100 (barra CSS)",
    example: "12.5",
  },
  {
    token: "{pins_found}",
    label: "Pinos encontrados pelo usuário",
    example: "42",
  },
  {
    token: "{pins_total}",
    label: "Total de pinos publicados",
    example: "336",
  },
  {
    token: "{pins_remaining}",
    label: "Pinos restantes para 100%",
    example: "294",
  },
  {
    token: "{site_url}",
    label: "URL canônica do VC Guide",
    example: "https://vcguide.com.br",
  },
];

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function interpolateTemplate(
  raw: string,
  vars: TemplateVariableValues,
  escapeTextValues: boolean
): string {
  const userVal = escapeTextValues ? escapeHtml(vars.user) : vars.user;
  const usernameVal = escapeTextValues
    ? escapeHtml(vars.username)
    : vars.username;
  const siteUrlVal = escapeTextValues
    ? escapeHtml(vars.siteUrl)
    : vars.siteUrl;

  return raw
    .replaceAll("{user}", userVal)
    .replaceAll("{username}", usernameVal)
    .replaceAll("{progress}", vars.progress)
    .replaceAll("{progress_percent}", String(vars.progressPercent))
    .replaceAll("{pins_found}", String(vars.pinsFound))
    .replaceAll("{pins_total}", String(vars.pinsTotal))
    .replaceAll("{pins_remaining}", String(vars.pinsRemaining))
    .replaceAll("{site_url}", siteUrlVal);
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<\/(p|div|h1|h2|h3|h4|tr|li)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&nbsp;", " ")
    .replaceAll("&bull;", "•")
    .replaceAll("&mdash;", "—")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Manages editable automated HTML email templates, test dispatch to contato@vcguide.com.br,
 * and personalized broadcast delivery to all registered users.
 */
export class AutomatedEmailService implements IAutomatedEmailService {
  private readonly repo: IAutomatedEmailRepository;
  private readonly mailService: IMailService;
  private readonly cache: ICacheService;
  private readonly configProvider: IConfigProvider;
  private readonly testRecipient: string;
  private readonly broadcastThrottleMs: number;
  private readonly activeLocalLocks = new Set<string>();

  constructor(options: AutomatedEmailServiceOptions) {
    this.repo = options.repo;
    this.mailService = options.mailService;
    this.cache = options.cache;
    this.configProvider = options.configProvider;
    this.testRecipient = options.testRecipient.trim().toLowerCase();
    this.broadcastThrottleMs = options.broadcastThrottleMs ?? 300;
  }

  private buildTemplateVars(input: {
    username: string;
    displayName: string | null;
    pinsFound: number;
    pinsTotal: number;
  }): TemplateVariableValues {
    const canonicalUrl = this.configProvider
      .getAppConfig()
      .operationalUrls.canonicalUrl.replace(/\/+$/, "");
    const safePinsTotal = Math.max(0, input.pinsTotal);
    const safePinsFound = Math.max(
      0,
      safePinsTotal > 0 ? Math.min(input.pinsFound, safePinsTotal) : input.pinsFound
    );
    const pinsRemaining = Math.max(0, safePinsTotal - safePinsFound);
    const pct =
      safePinsTotal > 0
        ? Math.min(100, Math.round((safePinsFound / safePinsTotal) * 1000) / 10)
        : 0;
    const progressFormatted = `${pct.toFixed(1).replace(/\.0$/, "")}%`;
    const userDisplay = input.displayName?.trim() || `@${input.username}`;

    return {
      user: userDisplay,
      username: input.username,
      progress: progressFormatted,
      progressPercent: pct,
      pinsFound: safePinsFound,
      pinsTotal: safePinsTotal,
      pinsRemaining,
      siteUrl: canonicalUrl,
    };
  }

  public async listTemplates(): Promise<AutomatedEmailListResultDto> {
    const [templates, totalRecipients, totalPublishedPins] = await Promise.all([
      this.repo.listTemplates(),
      this.repo.countBroadcastRecipients(),
      this.repo.getPublishedPinsCount(),
    ]);

    return {
      templates,
      totalRecipients,
      totalPublishedPins,
      testRecipient: this.testRecipient,
      mailConfigured: this.mailService.isConfigured(),
      variables: TEMPLATE_VARIABLES,
    };
  }

  public async updateTemplate(
    slug: string,
    input: {
      name?: string;
      description?: string;
      subject: string;
      htmlBody: string;
      enabled?: boolean;
    },
    actorUserId: number
  ): Promise<AutomatedEmailTemplateDto> {
    const cleanSubject = input.subject.replace(/[\r\n]+/g, " ").trim();
    const cleanHtml = input.htmlBody.trim();
    if (!cleanSubject) {
      throw new ValidationError("O título do e-mail é obrigatório.");
    }
    if (!cleanHtml) {
      throw new ValidationError("O HTML/CSS do e-mail é obrigatório.");
    }

    const updated = await this.repo.updateTemplate(slug, {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined
        ? { description: input.description.trim() }
        : {}),
      subject: cleanSubject,
      htmlBody: cleanHtml,
      enabled: input.enabled,
      updatedByUserId: actorUserId,
      updatedAt: Date.now(),
    });

    if (!updated) {
      throw new NotFoundError(`Template '${slug}' não encontrado.`);
    }

    return updated;
  }

  public async resetTemplate(
    slug: string,
    actorUserId: number
  ): Promise<AutomatedEmailTemplateDto> {
    const clean = slug.trim().toLowerCase();
    const fallback = DEFAULT_AUTOMATED_EMAIL_TEMPLATES.find(
      (item) => item.slug.toLowerCase() === clean
    );
    if (!fallback) {
      throw new NotFoundError(
        `Template padrão não encontrado para '${slug}'.`
      );
    }

    const updated = await this.repo.updateTemplate(clean, {
      name: fallback.name,
      description: fallback.description,
      subject: fallback.subject,
      htmlBody: fallback.htmlBody,
      enabled: true,
      updatedByUserId: actorUserId,
      updatedAt: Date.now(),
    });

    if (!updated) {
      throw new NotFoundError(`Template '${slug}' não encontrado no banco.`);
    }

    return updated;
  }

  public async sendTestEmail(
    slug: string,
    actor: { id: number; username: string; displayName: string | null },
    draft?: { subject?: string; htmlBody?: string }
  ): Promise<AutomatedEmailTestResultDto> {
    if (!this.mailService.isConfigured()) {
      throw new ServiceUnavailableError(
        "error.mail_unavailable.detail",
        "Serviço de e-mail SMTP não configurado neste ambiente."
      );
    }

    const template = await this.repo.findBySlug(slug);
    if (!template) {
      throw new NotFoundError(`Template '${slug}' não encontrado.`);
    }

    const rawSubject = (draft?.subject ?? template.subject)
      .replace(/[\r\n]+/g, " ")
      .trim();
    const rawHtml = (draft?.htmlBody ?? template.htmlBody).trim();
    if (!rawSubject || !rawHtml) {
      throw new ValidationError(
        "Título e HTML do e-mail são obrigatórios para enviar o teste."
      );
    }

    const [pinsTotal, pinsFound] = await Promise.all([
      this.repo.getPublishedPinsCount(),
      this.repo.getUserPinsFound(actor.id),
    ]);

    const vars = this.buildTemplateVars({
      username: actor.username,
      displayName: actor.displayName,
      pinsFound,
      pinsTotal,
    });

    const renderedSubjectBase = interpolateTemplate(rawSubject, vars, false);
    const subject = renderedSubjectBase.startsWith("[TESTE]")
      ? renderedSubjectBase
      : `[TESTE] ${renderedSubjectBase}`;
    const html = interpolateTemplate(rawHtml, vars, true);
    const text = htmlToPlainText(html);

    const sendResult = await this.mailService.send({
      to: this.testRecipient,
      subject,
      html,
      text,
      audit: {
        category: "automated_campaign",
        userId: actor.id,
        language: "pt-BR",
      },
    });

    if (!sendResult.delivered) {
      throw new ServiceUnavailableError(
        "error.mail_unavailable.detail",
        `Não foi possível entregar o teste para ${this.testRecipient}.`
      );
    }

    const sentAt = Date.now();
    await this.repo.markTestSent(template.slug, sentAt);

    return {
      sent: true,
      slug: template.slug,
      to: this.testRecipient,
      subject,
      messageId: sendResult.messageId,
      sentAt,
    };
  }

  public async sendBroadcast(
    slug: string
  ): Promise<AutomatedEmailBroadcastResultDto> {
    if (!this.mailService.isConfigured()) {
      throw new ServiceUnavailableError(
        "error.mail_unavailable.detail",
        "Serviço de e-mail SMTP não configurado neste ambiente."
      );
    }

    const template = await this.repo.findBySlug(slug);
    if (!template) {
      throw new NotFoundError(`Template '${slug}' não encontrado.`);
    }

    const lockKey = this.cache.key("mail", "broadcast_lock", template.slug);
    if (this.activeLocalLocks.has(template.slug)) {
      throw new ConflictError(
        "Já existe um envio em massa em andamento para este template."
      );
    }
    this.activeLocalLocks.add(template.slug);

    const acquiredRedis = await this.cache
      .setIfNotExists(lockKey, { startedAt: Date.now() }, 300)
      .catch(() => true);
    if (!acquiredRedis) {
      this.activeLocalLocks.delete(template.slug);
      throw new ConflictError(
        "Já existe um envio em massa em andamento para este template."
      );
    }

    try {
      const [recipients, pinsTotal] = await Promise.all([
        this.repo.listBroadcastRecipients(),
        this.repo.getPublishedPinsCount(),
      ]);

      let sentCount = 0;
      let failedCount = 0;
      const failures: Array<{ username: string; error: string }> = [];

      for (let i = 0; i < recipients.length; i += 1) {
        const recipient = recipients[i]!;
        if (i > 0 && this.broadcastThrottleMs > 0) {
          await sleep(this.broadcastThrottleMs);
        }

        const vars = this.buildTemplateVars({
          username: recipient.username,
          displayName: recipient.displayName,
          pinsFound: recipient.pinsFound,
          pinsTotal,
        });

        const subject = interpolateTemplate(template.subject, vars, false);
        const html = interpolateTemplate(template.htmlBody, vars, true);
        const text = htmlToPlainText(html);

        try {
          const sendResult = await this.mailService.send({
            to: recipient.email,
            subject,
            html,
            text,
            audit: {
              category: "automated_campaign",
              userId: recipient.userId,
              language: recipient.preferredLanguage,
            },
          });

          if (!sendResult.delivered) {
            throw new Error(`Falha SMTP (${sendResult.provider})`);
          }
          sentCount += 1;
        } catch (err) {
          failedCount += 1;
          failures.push({
            username: recipient.username,
            error:
              err instanceof Error ? err.message : "Erro desconhecido no envio",
          });
        }
      }

      const sentAt = Date.now();
      await this.repo.markBroadcastSent(template.slug, sentAt, sentCount);

      return {
        slug: template.slug,
        totalRecipients: recipients.length,
        sentCount,
        failedCount,
        sentAt,
        failures,
      };
    } finally {
      this.activeLocalLocks.delete(template.slug);
      await this.cache.del(lockKey).catch(() => undefined);
    }
  }
}
