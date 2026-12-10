import type { Transporter } from "nodemailer";
import { describe, expect, it, vi } from "vitest";
import { SmtpMailService } from "./SmtpMailService.js";

describe("SmtpMailService", () => {
  it("reports unconfigured and fails closed when credentials are missing", async () => {
    const mailService = new SmtpMailService({
      host: "",
      port: 465,
      secure: true,
      user: "",
      pass: "",
      defaultFrom: "VC Guide <noreply@vcguide.com.br>",
    });

    expect(mailService.isConfigured()).toBe(false);
    const res = await mailService.send({
      to: "user@example.com",
      subject: "Test",
      text: "Hello",
    });
    expect(res).toEqual({ delivered: false, provider: "noop" });
  });

  it("sends html + text + replyTo through injected nodemailer transporter and closes cleanly", async () => {
    const sendMailSpy = vi.fn(async () => ({
      messageId: "<abc123@vcguide.com.br>",
    }));
    const closeSpy = vi.fn();

    const mockTransporter = {
      sendMail: sendMailSpy,
      close: closeSpy,
    } as unknown as Transporter;

    const mailService = new SmtpMailService({
      host: "mail.vcguide.com.br",
      port: 465,
      secure: true,
      user: "noreply@vcguide.com.br",
      pass: "secret",
      defaultFrom: "VC Guide <noreply@vcguide.com.br>",
      transporter: mockTransporter,
    });

    expect(mailService.isConfigured()).toBe(true);
    const res = await mailService.send({
      to: "player@example.com",
      replyTo: "contato@vcguide.com.br",
      subject: "[VC Guide] Código 123456",
      text: "Seu código: 123456",
      html: "<div>Seu código: <strong>123456</strong></div>",
    });

    expect(res).toEqual({
      delivered: true,
      provider: "smtp",
      messageId: "<abc123@vcguide.com.br>",
    });
    expect(sendMailSpy).toHaveBeenCalledWith({
      from: "VC Guide <noreply@vcguide.com.br>",
      to: "player@example.com",
      replyTo: "contato@vcguide.com.br",
      subject: "[VC Guide] Código 123456",
      text: "Seu código: 123456",
      html: "<div>Seu código: <strong>123456</strong></div>",
    });

    await mailService.close();
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });
});
