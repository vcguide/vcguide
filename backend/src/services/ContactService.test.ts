import { describe, expect, it, vi } from "vitest";
import {
  ServiceUnavailableError,
  ValidationError,
} from "../domain/errors/AppError.js";
import type { IMailService } from "../domain/interfaces/services.js";
import { ContactService } from "./ContactService.js";

describe("ContactService", () => {
  const recipients = {
    support: "contato@vcguide.com.br",
    commercial: "comercial@vcguide.com.br",
    privacy: "privacidade@vcguide.com.br",
    dmca: "dmca@vcguide.com.br",
  };

  it("routes department messages cleanly when mail provider is configured", async () => {
    const sendSpy = vi.fn<IMailService["send"]>(async () => ({
      delivered: true,
      provider: "resend" as const,
      messageId: "re_test_123",
    }));
    const mailService: IMailService = {
      isConfigured: () => true,
      send: sendSpy,
    };

    const service = new ContactService({ mailService, recipients });
    const res = await service.submitContactMessage({
      name: "Lucas Silva",
      email: "lucas@example.com",
      department: "commercial",
      subject: "Parceria e Banner",
      message: "Gostaria de anunciar minha loja gamer no VC Guide.",
      ip: "203.0.113.10",
    });

    expect(res).toEqual({
      accepted: true,
      department: "commercial",
      recipient: "comercial@vcguide.com.br",
      messageId: "re_test_123",
    });
    expect(sendSpy).toHaveBeenCalledTimes(1);
    const mailPayload = sendSpy.mock.calls[0]?.[0];
    expect(mailPayload?.to).toBe("comercial@vcguide.com.br");
    expect(mailPayload?.replyTo).toBe("lucas@example.com");
    expect(mailPayload?.subject).toContain("Comercial & Anúncios");
  });

  it("rejects spam honeypot submissions with ValidationError", async () => {
    const mailService: IMailService = {
      isConfigured: () => true,
      send: vi.fn(),
    };
    const service = new ContactService({ mailService, recipients });

    await expect(
      service.submitContactMessage({
        name: "Bot",
        email: "bot@example.com",
        department: "support",
        subject: "Spam",
        message: "Automated bot spam message text",
        honeypot: "i-am-a-bot",
      })
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("throws ServiceUnavailableError when mail provider is not configured", async () => {
    const mailService: IMailService = {
      isConfigured: () => false,
      send: vi.fn(),
    };
    const service = new ContactService({ mailService, recipients });

    await expect(
      service.submitContactMessage({
        name: "Visitante",
        email: "user@example.com",
        department: "dmca",
        subject: "Remoção de imagem",
        message: "Solicito verificação de direitos autorais.",
      })
    ).rejects.toBeInstanceOf(ServiceUnavailableError);
  });
});
