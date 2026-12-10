import type {
  IConfigProvider,
  IEmailTemplateRenderer,
  ITranslationService,
  RenderedEmailTemplate,
} from "../../domain/interfaces/index.js";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

interface RenderCardOptions {
  lang: string;
  preheader: string;
  badge: string;
  heading: string;
  greeting: string;
  bodyParagraphs: string[];
  code?: string;
  codeExpiryNote?: string;
  ctaLabel?: string;
  ctaHref?: string;
  featureItems?: string[];
  ignoreNote?: string;
}

/**
 * Renders responsive, inline-styled dark violet-indigo HTML + plain-text
 * transactional emails for VC Guide in PT-BR and EN-US using JSON config & locales.
 */
export class EmailTemplateRenderer implements IEmailTemplateRenderer {
  private readonly configProvider: IConfigProvider;
  private readonly translator: ITranslationService;

  constructor(
    configProvider: IConfigProvider,
    translator: ITranslationService
  ) {
    this.configProvider = configProvider;
    this.translator = translator;
  }

  private getBrandContext() {
    const appCfg = this.configProvider.getAppConfig();
    const themeCfg = this.configProvider.getThemeConfig();
    return {
      brandName: appCfg.brand.name,
      badgeLabel: appCfg.brand.badgeLabel,
      canonicalUrl: appCfg.operationalUrls.canonicalUrl.replace(/\/+$/, ""),
      supportEmail: appCfg.contact.supportEmail,
      tokens: themeCfg.tokens,
      gradients: themeCfg.gradients,
    };
  }

  private resolveGreetingName(
    username: string,
    displayName?: string | null
  ): string {
    const cleanDisplay = displayName?.trim();
    if (cleanDisplay) return cleanDisplay;
    return `@${username}`;
  }

  private renderHtmlShell(opts: RenderCardOptions): string {
    const {
      brandName,
      badgeLabel,
      canonicalUrl,
      supportEmail,
      tokens,
      gradients,
    } = this.getBrandContext();
    const lang = this.translator.resolveLanguage(opts.lang);
    const tagline = this.translator.t("email.common.brand_tagline", lang);
    const footerAutomated = this.translator.t(
      "email.common.footer_automated",
      lang,
      { brandName, siteUrl: canonicalUrl }
    );
    const footerSupport = this.translator.t(
      "email.common.footer_support",
      lang,
      { supportEmail }
    );

    const paragraphsHtml = opts.bodyParagraphs
      .map(
        (paragraph) =>
          `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#e2dff5;">${paragraph}</p>`
      )
      .join("");

    const codeBlockHtml = opts.code
      ? `
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:22px 0 18px 0;">
          <tr>
            <td align="center" style="background-color:${tokens.backgroundDark};border:1px solid ${tokens.accentPrimary};border-radius:12px;padding:20px 16px;">
              <div style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${tokens.accentSecondary};margin-bottom:8px;">
                ${escapeHtml(this.translator.t("email.common.code_label", lang))}
              </div>
              <div style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:800;letter-spacing:10px;color:${tokens.textPrimaryDark};line-height:1.2;">
                ${escapeHtml(opts.code)}
              </div>
              ${
                opts.codeExpiryNote
                  ? `<div style="margin-top:10px;font-size:12px;line-height:1.5;color:${tokens.textMutedDark};">${escapeHtml(opts.codeExpiryNote)}</div>`
                  : ""
              }
            </td>
          </tr>
        </table>
      `
      : "";

    const featuresHtml =
      opts.featureItems && opts.featureItems.length > 0
        ? `
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:18px 0 22px 0;background-color:${tokens.backgroundDark};border:1px solid #2e2554;border-radius:10px;">
            <tr>
              <td style="padding:16px 18px;">
                ${opts.featureItems
                  .map(
                    (item) => `
                      <div style="margin:0 0 10px 0;font-size:14px;line-height:1.5;color:#e2dff5;">
                        <span style="color:${tokens.accentSecondary};font-weight:700;margin-right:8px;">&#10003;</span>${escapeHtml(item)}
                      </div>
                    `
                  )
                  .join("")}
              </td>
            </tr>
          </table>
        `
        : "";

    const ctaHtml =
      opts.ctaLabel && opts.ctaHref
        ? `
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:22px 0 8px 0;">
            <tr>
              <td align="center">
                <a href="${escapeHtml(opts.ctaHref)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:${gradients.primaryCta};background-color:${tokens.accentPrimary};color:#ffffff;font-size:14px;font-weight:800;letter-spacing:0.8px;text-transform:uppercase;text-decoration:none;padding:13px 26px;border-radius:8px;border:1px solid #9f8bff;">
                  ${escapeHtml(opts.ctaLabel)}
                </a>
              </td>
            </tr>
          </table>
        `
        : "";

    const ignoreHtml = opts.ignoreNote
      ? `<p style="margin:16px 0 0 0;font-size:12px;line-height:1.55;color:${tokens.textMutedDark};">${escapeHtml(opts.ignoreNote)}</p>`
      : "";

    return `<!doctype html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="dark" />
  <title>${escapeHtml(opts.heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:${tokens.backgroundDark};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${tokens.textPrimaryDark};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(opts.preheader)}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:${tokens.backgroundDark};padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px;background-color:${tokens.surfaceDark};border:1px solid #352b63;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="background:${gradients.sidebarHeader};background-color:#261c4b;padding:24px 26px;border-bottom:1px solid #3e3170;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td>
                    <span style="display:inline-block;background-color:#141026;border:1px solid ${tokens.accentSecondary};color:${tokens.accentSecondary};font-size:11px;font-weight:800;letter-spacing:1.2px;padding:3px 8px;border-radius:5px;text-transform:uppercase;">
                      ${escapeHtml(badgeLabel)}
                    </span>
                    <span style="margin-left:8px;font-size:14px;font-weight:800;letter-spacing:0.6px;color:#ffffff;text-transform:uppercase;">
                      ${escapeHtml(brandName)}
                    </span>
                  </td>
                  <td align="right">
                    <span style="display:inline-block;background-color:rgba(139,114,255,0.22);border:1px solid ${tokens.accentPrimary};color:#e9e4ff;font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;text-transform:uppercase;letter-spacing:0.5px;">
                      ${escapeHtml(opts.badge)}
                    </span>
                  </td>
                </tr>
              </table>
              <div style="margin-top:8px;font-size:12px;color:#c7bfe8;">${escapeHtml(tagline)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 26px 22px 26px;">
              <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;font-weight:800;color:${tokens.textPrimaryDark};">
                ${escapeHtml(opts.heading)}
              </h1>
              <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;font-weight:700;color:${tokens.accentSecondary};">
                ${opts.greeting}
              </p>
              ${paragraphsHtml}
              ${codeBlockHtml}
              ${featuresHtml}
              ${ctaHtml}
              ${ignoreHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#130e24;padding:16px 26px;border-top:1px solid #2d2452;">
              <p style="margin:0 0 6px 0;font-size:11px;line-height:1.5;color:${tokens.textMutedDark};">
                ${escapeHtml(footerAutomated)}
              </p>
              <p style="margin:0;font-size:11px;line-height:1.5;color:${tokens.textMutedDark};">
                ${escapeHtml(footerSupport)} &bull; <a href="${escapeHtml(canonicalUrl)}" style="color:${tokens.accentSecondary};text-decoration:none;">${escapeHtml(canonicalUrl)}</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  public renderEmailVerification(input: {
    lang?: string;
    username: string;
    displayName?: string | null;
    code: string;
    expiresInMinutes: number;
  }): RenderedEmailTemplate {
    const lang = this.translator.resolveLanguage(input.lang);
    const { brandName, canonicalUrl, supportEmail } = this.getBrandContext();
    const rawGreetingName = this.resolveGreetingName(
      input.username,
      input.displayName
    );
    const safeGreetingName = escapeHtml(rawGreetingName);
    const safeUsername = escapeHtml(input.username);

    const subject = this.translator.t("email.verification.subject", lang, {
      brandName,
      code: input.code,
    });
    const badge = this.translator.t("email.verification.badge", lang);
    const heading = this.translator.t("email.verification.heading", lang, {
      brandName,
    });
    const greeting = this.translator.t("email.verification.greeting", lang, {
      greetingName: safeGreetingName,
    });
    const body = this.translator.t("email.verification.body", lang, {
      brandName,
      username: safeUsername,
    });
    const expiry = this.translator.t("email.common.code_expiry", lang, {
      minutes: input.expiresInMinutes,
    });
    const ignoreNote = this.translator.t("email.common.ignore_if_not_you", lang);
    const preheader = this.translator.t("email.common.preheader_code", lang, {
      brandName,
      code: input.code,
      minutes: input.expiresInMinutes,
    });

    const html = this.renderHtmlShell({
      lang,
      preheader,
      badge,
      heading,
      greeting,
      bodyParagraphs: [body],
      code: input.code,
      codeExpiryNote: expiry,
      ignoreNote,
    });

    const text = [
      `${brandName} — ${badge}`,
      "",
      this.translator.t("email.verification.greeting", lang, {
        greetingName: rawGreetingName,
      }),
      this.translator.t("email.verification.body", lang, {
        brandName,
        username: input.username,
      }),
      "",
      `${this.translator.t("email.common.code_label", lang)}: ${input.code}`,
      expiry,
      "",
      ignoreNote,
      `${canonicalUrl} • ${supportEmail}`,
    ].join("\n");

    return { subject, text, html };
  }

  public renderWelcome(input: {
    lang?: string;
    username: string;
    displayName?: string | null;
  }): RenderedEmailTemplate {
    const lang = this.translator.resolveLanguage(input.lang);
    const { brandName, canonicalUrl, supportEmail } = this.getBrandContext();
    const rawGreetingName = this.resolveGreetingName(
      input.username,
      input.displayName
    );
    const safeGreetingName = escapeHtml(rawGreetingName);
    const safeUsername = escapeHtml(input.username);

    const subject = this.translator.t("email.welcome.subject", lang, {
      brandName,
      username: input.username,
    });
    const badge = this.translator.t("email.welcome.badge", lang);
    const heading = this.translator.t("email.welcome.heading", lang, {
      brandName,
    });
    const greeting = this.translator.t("email.welcome.greeting", lang, {
      greetingName: safeGreetingName,
      username: safeUsername,
    });
    const body = this.translator.t("email.welcome.body", lang, {
      brandName,
      username: safeUsername,
    });
    const featureItems = [
      this.translator.t("email.welcome.feature_1", lang),
      this.translator.t("email.welcome.feature_2", lang),
      this.translator.t("email.welcome.feature_3", lang),
    ];
    const ctaLabel = this.translator.t("email.welcome.cta", lang);

    const html = this.renderHtmlShell({
      lang,
      preheader: body,
      badge,
      heading,
      greeting,
      bodyParagraphs: [body],
      featureItems,
      ctaLabel,
      ctaHref: canonicalUrl,
    });

    const text = [
      `${brandName} — ${badge}`,
      "",
      this.translator.t("email.welcome.greeting", lang, {
        greetingName: rawGreetingName,
        username: input.username,
      }),
      this.translator.t("email.welcome.body", lang, {
        brandName,
        username: input.username,
      }),
      "",
      ...featureItems.map((f) => `- ${f}`),
      "",
      `${ctaLabel}: ${canonicalUrl}`,
      supportEmail,
    ].join("\n");

    return { subject, text, html };
  }

  public renderPasswordReset(input: {
    lang?: string;
    username: string;
    displayName?: string | null;
    code: string;
    expiresInMinutes: number;
  }): RenderedEmailTemplate {
    const lang = this.translator.resolveLanguage(input.lang);
    const { brandName, canonicalUrl, supportEmail } = this.getBrandContext();
    const rawGreetingName = this.resolveGreetingName(
      input.username,
      input.displayName
    );
    const safeGreetingName = escapeHtml(rawGreetingName);
    const safeUsername = escapeHtml(input.username);

    const subject = this.translator.t("email.password_reset.subject", lang, {
      brandName,
      code: input.code,
    });
    const badge = this.translator.t("email.password_reset.badge", lang);
    const heading = this.translator.t("email.password_reset.heading", lang);
    const greeting = this.translator.t("email.password_reset.greeting", lang, {
      greetingName: safeGreetingName,
    });
    const body = this.translator.t("email.password_reset.body", lang, {
      username: safeUsername,
    });
    const expiry = this.translator.t("email.common.code_expiry", lang, {
      minutes: input.expiresInMinutes,
    });
    const ignoreNote = this.translator.t("email.common.ignore_if_not_you", lang);
    const preheader = this.translator.t("email.common.preheader_code", lang, {
      brandName,
      code: input.code,
      minutes: input.expiresInMinutes,
    });

    const html = this.renderHtmlShell({
      lang,
      preheader,
      badge,
      heading,
      greeting,
      bodyParagraphs: [body],
      code: input.code,
      codeExpiryNote: expiry,
      ignoreNote,
    });

    const text = [
      `${brandName} — ${badge}`,
      "",
      this.translator.t("email.password_reset.greeting", lang, {
        greetingName: rawGreetingName,
      }),
      this.translator.t("email.password_reset.body", lang, {
        username: input.username,
      }),
      "",
      `${this.translator.t("email.common.code_label", lang)}: ${input.code}`,
      expiry,
      "",
      ignoreNote,
      `${canonicalUrl} • ${supportEmail}`,
    ].join("\n");

    return { subject, text, html };
  }

  public renderAccountRecovery(input: {
    lang?: string;
    username: string;
    displayName?: string | null;
    code: string;
    expiresInMinutes: number;
  }): RenderedEmailTemplate {
    const lang = this.translator.resolveLanguage(input.lang);
    const { brandName, canonicalUrl, supportEmail } = this.getBrandContext();
    const rawGreetingName = this.resolveGreetingName(
      input.username,
      input.displayName
    );
    const safeGreetingName = escapeHtml(rawGreetingName);
    const safeUsername = escapeHtml(input.username);

    const subject = this.translator.t("email.account_recovery.subject", lang, {
      brandName,
      username: input.username,
      code: input.code,
    });
    const badge = this.translator.t("email.account_recovery.badge", lang);
    const heading = this.translator.t("email.account_recovery.heading", lang);
    const greeting = this.translator.t(
      "email.account_recovery.greeting",
      lang,
      { greetingName: safeGreetingName }
    );
    const reminderHtml = `<strong>${this.translator.t(
      "email.account_recovery.username_reminder",
      lang,
      { username: safeUsername }
    )}</strong>`;
    const body = this.translator.t("email.account_recovery.body", lang, {
      username: safeUsername,
    });
    const expiry = this.translator.t("email.common.code_expiry", lang, {
      minutes: input.expiresInMinutes,
    });
    const ignoreNote = this.translator.t("email.common.ignore_if_not_you", lang);
    const preheader = this.translator.t("email.common.preheader_code", lang, {
      brandName,
      code: input.code,
      minutes: input.expiresInMinutes,
    });

    const html = this.renderHtmlShell({
      lang,
      preheader,
      badge,
      heading,
      greeting,
      bodyParagraphs: [reminderHtml, body],
      code: input.code,
      codeExpiryNote: expiry,
      ignoreNote,
    });

    const text = [
      `${brandName} — ${badge}`,
      "",
      this.translator.t("email.account_recovery.greeting", lang, {
        greetingName: rawGreetingName,
      }),
      this.translator.t("email.account_recovery.username_reminder", lang, {
        username: input.username,
      }),
      this.translator.t("email.account_recovery.body", lang, {
        username: input.username,
      }),
      "",
      `${this.translator.t("email.common.code_label", lang)}: ${input.code}`,
      expiry,
      "",
      ignoreNote,
      `${canonicalUrl} • ${supportEmail}`,
    ].join("\n");

    return { subject, text, html };
  }

  public renderExistingAccountVerificationInvite(input: {
    lang?: string;
    username: string;
    displayName?: string | null;
    verifyUrl: string;
  }): RenderedEmailTemplate {
    const lang = this.translator.resolveLanguage(input.lang);
    const { brandName, supportEmail } = this.getBrandContext();
    const rawGreetingName = this.resolveGreetingName(
      input.username,
      input.displayName
    );
    const safeGreetingName = escapeHtml(rawGreetingName);
    const safeUsername = escapeHtml(input.username);

    const subject = this.translator.t(
      "email.existing_verification.subject",
      lang,
      { brandName, username: input.username }
    );
    const badge = this.translator.t("email.existing_verification.badge", lang);
    const heading = this.translator.t(
      "email.existing_verification.heading",
      lang,
      { brandName }
    );
    const greeting = this.translator.t(
      "email.existing_verification.greeting",
      lang,
      { greetingName: safeGreetingName }
    );
    const bodyRegistered = this.translator.t(
      "email.existing_verification.body_registered",
      lang,
      { brandName, username: safeUsername }
    );
    const bodyVerify = this.translator.t(
      "email.existing_verification.body_verify",
      lang
    );
    const featureItems = [
      this.translator.t("email.existing_verification.feature_1", lang),
      this.translator.t("email.existing_verification.feature_2", lang),
      this.translator.t("email.existing_verification.feature_3", lang),
    ];
    const ctaLabel = this.translator.t("email.existing_verification.cta", lang);
    const ignoreNote = this.translator.t(
      "email.existing_verification.ignore_note",
      lang
    );

    const html = this.renderHtmlShell({
      lang,
      preheader: this.translator.t(
        "email.existing_verification.body_registered",
        lang,
        { brandName, username: input.username }
      ),
      badge,
      heading,
      greeting,
      bodyParagraphs: [bodyRegistered, bodyVerify],
      featureItems,
      ctaLabel,
      ctaHref: input.verifyUrl,
      ignoreNote,
    });

    const text = [
      `${brandName} — ${badge}`,
      "",
      this.translator.t("email.existing_verification.greeting", lang, {
        greetingName: rawGreetingName,
      }),
      this.translator.t("email.existing_verification.body_registered", lang, {
        brandName,
        username: input.username,
      }),
      bodyVerify,
      "",
      ...featureItems.map((f) => `- ${f}`),
      "",
      `${ctaLabel}: ${input.verifyUrl}`,
      "",
      ignoreNote,
      supportEmail,
    ].join("\n");

    return { subject, text, html };
  }
}
