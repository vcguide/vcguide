import {
  ServiceUnavailableError,
  ValidationError,
} from "../domain/errors/AppError.js";
import type {
  ContactDepartment,
  ContactMessageInput,
  ContactMessageResult,
  IContactService,
  IMailService,
} from "../domain/interfaces/services.js";

export interface ContactServiceOptions {
  mailService: IMailService;
  recipients: Record<ContactDepartment, string>;
}

const DEPARTMENT_LABELS: Record<ContactDepartment, string> = {
  support: "Suporte Geral",
  commercial: "Comercial & Anúncios",
  privacy: "Privacidade / LGPD",
  dmca: "DMCA / Direitos Autorais",
};

/**
 * Orchestrates validated public contact submissions and dispatches notifications
 * to the corresponding official `@vcguide.com.br` department mailbox.
 */
export class ContactService implements IContactService {
  private readonly mailService: IMailService;
  private readonly recipients: Record<ContactDepartment, string>;

  constructor(options: ContactServiceOptions) {
    this.mailService = options.mailService;
    this.recipients = options.recipients;
  }

  public async submitContactMessage(
    input: ContactMessageInput
  ): Promise<ContactMessageResult> {
    if (input.honeypot && input.honeypot.trim().length > 0) {
      throw new ValidationError(
        "Solicitação rejeitada pela proteção anti-spam.",
        [{ name: "honeypot", reason: "must_be_empty" }]
      );
    }

    const recipient = this.recipients[input.department];
    if (!recipient) {
      throw new ValidationError(
        "Departamento de contato inválido.",
        [{ name: "department", reason: "unsupported" }]
      );
    }

    if (!this.mailService.isConfigured()) {
      throw new ServiceUnavailableError(
        "error.mail_unavailable.detail",
        `Envio automático ainda não ativado neste servidor. Envie diretamente para ${recipient}.`
      );
    }

    const deptLabel = DEPARTMENT_LABELS[input.department];
    const cleanName = input.name.replace(/[\r\n]+/g, " ").trim();
    const cleanSubject = input.subject.replace(/[\r\n]+/g, " ").trim();

    const text = [
      `Departamento: ${deptLabel} (${recipient})`,
      `Remetente: ${cleanName} <${input.email.trim()}>`,
      `IP: ${input.ip ?? "desconhecido"}`,
      "",
      "Mensagem:",
      input.message.trim(),
    ].join("\n");

    const result = await this.mailService.send({
      to: recipient,
      replyTo: input.email.trim(),
      subject: `[VC Guide • ${deptLabel}] ${cleanSubject}`,
      text,
      audit: {
        category: "contact_form",
        department: input.department,
      },
    });

    if (!result.delivered) {
      throw new ServiceUnavailableError(
        "error.mail_unavailable.detail",
        `Não foi possível entregar automaticamente agora. Envie diretamente para ${recipient}.`
      );
    }

    return {
      accepted: true,
      department: input.department,
      recipient,
      messageId: result.messageId,
    };
  }
}
