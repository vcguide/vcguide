import type {
  IMailService,
  SendMailInput,
  SendMailResult,
} from "../../domain/interfaces/services.js";

export interface ResendMailServiceOptions {
  apiKey: string;
  defaultFrom: string;
}

/**
 * Infrastructure mail adapter backed by the Resend HTTPS API.
 * Fails closed without crashing when `RESEND_API_KEY` is not yet configured.
 */
export class ResendMailService implements IMailService {
  private readonly apiKey: string;
  private readonly defaultFrom: string;

  constructor(options: ResendMailServiceOptions) {
    this.apiKey = options.apiKey.trim();
    this.defaultFrom = options.defaultFrom.trim();
  }

  public isConfigured(): boolean {
    return this.apiKey.length > 0 && this.defaultFrom.length > 0;
  }

  public async send(input: SendMailInput): Promise<SendMailResult> {
    if (!this.isConfigured()) {
      return { delivered: false, provider: "noop" };
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: input.from ?? this.defaultFrom,
        to: [input.to],
        reply_to: input.replyTo,
        subject: input.subject,
        text: input.text,
        ...(input.html ? { html: input.html } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => "");
      throw new Error(
        `Resend API returned status ${res.status}: ${errorText.slice(0, 200)}`
      );
    }

    const parsed = (await res.json().catch(() => ({}))) as { id?: string };
    return {
      delivered: true,
      provider: "resend",
      messageId: parsed.id,
    };
  }
}
