import type {
  IMailService,
  SendMailResult,
} from "../../domain/interfaces/services.js";

/**
 * Safe no-op mail adapter used when mail delivery is explicitly disabled (`MAIL_PROVIDER=noop`).
 */
export class NoopMailService implements IMailService {
  public isConfigured(): boolean {
    return false;
  }

  public async send(): Promise<SendMailResult> {
    return { delivered: false, provider: "noop" };
  }
}
