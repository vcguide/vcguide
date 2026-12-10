import path from "node:path";
import { describe, expect, it } from "vitest";
import { ConfigRegistry } from "../../config/ConfigRegistry.js";
import { TranslationService } from "../../shared/translations/TranslationService.js";
import { EmailTemplateRenderer } from "./EmailTemplateRenderer.js";

describe("EmailTemplateRenderer", () => {
  const configDir = path.resolve(import.meta.dirname, "../../../../config");
  const config = new ConfigRegistry(configDir);
  const translator = new TranslationService(configDir, "pt-BR");
  const renderer = new EmailTemplateRenderer(config, translator);

  it("renders all 4 transactional templates in PT-BR and EN-US with dark violet-indigo VC Guide styling", () => {
    const theme = config.getThemeConfig();

    const verPt = renderer.renderEmailVerification({
      lang: "pt-BR",
      username: "LuciaVice",
      displayName: "Lucia Caminos",
      code: "482910",
      expiresInMinutes: 15,
    });
    expect(verPt.subject).toContain("482910");
    expect(verPt.html).toContain("482910");
    expect(verPt.html).toContain(theme.tokens.backgroundDark);
    expect(verPt.html).toContain(theme.tokens.accentPrimary);
    expect(verPt.html).toContain("Confirme sua conta");
    expect(verPt.text).toContain("482910");

    const verEn = renderer.renderEmailVerification({
      lang: "en-US",
      username: "LuciaVice",
      displayName: "Lucia Caminos",
      code: "482910",
      expiresInMinutes: 15,
    });
    expect(verEn.subject).toContain("Verification code");
    expect(verEn.html).toContain("Verify your VC Guide account");
    expect(verEn.text).toContain("482910");

    const welcomePt = renderer.renderWelcome({
      lang: "pt-BR",
      username: "LuciaVice",
      displayName: "Lucia Caminos",
    });
    expect(welcomePt.subject).toContain("@LuciaVice");
    expect(welcomePt.html).toContain("Bem-vindo(a) ao VC Guide!");
    expect(welcomePt.html).toContain("https://vcguide.com.br");
    expect(welcomePt.text).toContain("https://vcguide.com.br");

    const welcomeEn = renderer.renderWelcome({
      lang: "en-US",
      username: "LuciaVice",
    });
    expect(welcomeEn.html).toContain("Welcome to VC Guide!");
    expect(welcomeEn.text).toContain("Explore Interactive Map");

    const resetPt = renderer.renderPasswordReset({
      lang: "pt-BR",
      username: "JasonDuval",
      code: "739104",
      expiresInMinutes: 15,
    });
    expect(resetPt.subject).toContain("739104");
    expect(resetPt.html).toContain("Redefina sua senha");
    expect(resetPt.text).toContain("739104");

    const recEn = renderer.renderAccountRecovery({
      lang: "en-US",
      username: "JasonDuval",
      code: "991205",
      expiresInMinutes: 15,
    });
    expect(recEn.subject).toContain("@JasonDuval");
    expect(recEn.html).toContain("@JasonDuval");
    expect(recEn.html).toContain("991205");
    expect(recEn.text).toContain("@JasonDuval");
  });

  it("escapes HTML injection payloads in displayName and username", () => {
    const rendered = renderer.renderEmailVerification({
      lang: "pt-BR",
      username: "user_xss",
      displayName: '<script>alert("xss")</script>',
      code: "123456",
      expiresInMinutes: 15,
    });

    expect(rendered.html).not.toContain("<script>");
    expect(rendered.html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
  });
});
