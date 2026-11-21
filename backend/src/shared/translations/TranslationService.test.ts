import path from "node:path";
import { describe, expect, it } from "vitest";
import { TranslationService } from "./TranslationService.js";

describe("TranslationService (JSON-only)", () => {
  const configDir = path.resolve(import.meta.dirname, "../../../../config");
  const service = new TranslationService(configDir, "pt-BR");

  it("discovers available JSON locales automatically without database", () => {
    const langs = service.getAvailableLanguages();
    expect(langs).toContain("pt-BR");
    expect(langs).toContain("en-US");
  });

  it("resolves Accept-Language headers accurately", () => {
    expect(service.resolveLanguage("en-US,en;q=0.9,pt-BR;q=0.8")).toBe("en-US");
    expect(service.resolveLanguage("pt_BR")).toBe("pt-BR");
    expect(service.resolveLanguage("fr-FR")).toBe("pt-BR");
  });

  it("interpolates {named} parameters in pt-BR and en-US", () => {
    expect(
      service.t("auth.register.success", "pt-BR", { username: "lucas" })
    ).toBe("Conta @lucas criada com sucesso.");

    expect(
      service.t("auth.register.success", "en-US", { username: "lucas" })
    ).toBe("Account @lucas created successfully.");
  });
});
