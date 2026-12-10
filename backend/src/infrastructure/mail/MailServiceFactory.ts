import type { EnvConfig } from "../../config/EnvConfig.js";
import type { IMailService } from "../../domain/interfaces/services.js";
import { NoopMailService } from "./NoopMailService.js";
import { ResendMailService } from "./ResendMailService.js";
import { SmtpMailService } from "./SmtpMailService.js";

/**
 * Selects the configured `IMailService` implementation from `MAIL_PROVIDER`
 * (`smtp`, `resend`, or `noop`), falling back gracefully when credentials are absent.
 */
export class MailServiceFactory {
  public static create(env: EnvConfig): IMailService {
    const provider = env.values.MAIL_PROVIDER;

    if (provider === "noop") {
      return new NoopMailService();
    }

    if (provider === "resend") {
      return new ResendMailService({
        apiKey: env.values.RESEND_API_KEY,
        defaultFrom: env.values.MAIL_FROM,
      });
    }

    return new SmtpMailService({
      host: env.values.SMTP_HOST,
      port: env.values.SMTP_PORT,
      secure: env.values.SMTP_SECURE,
      user: env.values.SMTP_USER,
      pass: env.values.SMTP_PASS,
      defaultFrom: env.values.MAIL_FROM,
      pool: env.values.SMTP_POOL,
      connectionTimeoutMs: env.values.SMTP_CONNECTION_TIMEOUT_MS,
    });
  }
}
