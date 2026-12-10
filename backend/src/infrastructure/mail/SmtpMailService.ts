import nodemailer, { type Transporter } from "nodemailer";
import type {
  IMailService,
  SendMailInput,
  SendMailResult,
} from "../../domain/interfaces/services.js";

export interface SmtpMailServiceOptions {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  defaultFrom: string;
  pool?: boolean;
  connectionTimeoutMs?: number;
  transporter?: Transporter;
}

/**
 * Infrastructure mail adapter backed by SMTP (`nodemailer`) for self-hosted Stalwart.
 * Fails closed without crashing when SMTP credentials are not configured.
 */
export class SmtpMailService implements IMailService {
  private readonly host: string;
  private readonly port: number;
  private readonly secure: boolean;
  private readonly user: string;
  private readonly pass: string;
  private readonly defaultFrom: string;
  private readonly pool: boolean;
  private readonly connectionTimeoutMs: number;
  private transporter: Transporter | null;

  constructor(options: SmtpMailServiceOptions) {
    this.host = options.host.trim();
    this.port = options.port;
    this.secure = options.secure;
    this.user = options.user.trim();
    this.pass = options.pass;
    this.defaultFrom = options.defaultFrom.trim();
    this.pool = options.pool ?? true;
    this.connectionTimeoutMs = options.connectionTimeoutMs ?? 10_000;
    this.transporter = options.transporter ?? null;
  }

  public isConfigured(): boolean {
    if (this.transporter) {
      return this.defaultFrom.length > 0;
    }
    return (
      this.host.length > 0 &&
      this.port > 0 &&
      this.user.length > 0 &&
      this.pass.length > 0 &&
      this.defaultFrom.length > 0
    );
  }

  private getTransporter(): Transporter {
    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host: this.host,
        port: this.port,
        secure: this.secure,
        pool: this.pool,
        maxConnections: 5,
        maxMessages: 100,
        connectionTimeout: this.connectionTimeoutMs,
        greetingTimeout: this.connectionTimeoutMs,
        socketTimeout: this.connectionTimeoutMs + 5_000,
        auth: {
          user: this.user,
          pass: this.pass,
        },
        tls: {
          minVersion: "TLSv1.2",
        },
      });
    }
    return this.transporter;
  }

  public async send(input: SendMailInput): Promise<SendMailResult> {
    if (!this.isConfigured()) {
      return { delivered: false, provider: "noop" };
    }

    const transporter = this.getTransporter();
    const info = await transporter.sendMail({
      from: input.from ?? this.defaultFrom,
      to: input.to,
      replyTo: input.replyTo,
      subject: input.subject,
      text: input.text,
      ...(input.html ? { html: input.html } : {}),
    });

    return {
      delivered: true,
      provider: "smtp",
      messageId: info.messageId,
    };
  }

  public async close(): Promise<void> {
    if (this.transporter && typeof this.transporter.close === "function") {
      this.transporter.close();
    }
    this.transporter = null;
  }
}
