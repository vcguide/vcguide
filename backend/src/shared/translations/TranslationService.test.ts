import path from "node:path";
import { describe, expect, it } from "vitest";
import { TranslationService } from "./TranslationService.js";

describe("TranslationService", () => {
  const configDir = path.resolve(import.meta.dirname, "../../../../config");
  const translator = new TranslationService(configDir, "pt-BR");

  it("sorts Accept-Language options by q-weight instead of header position", () => {
    expect(
      translator.resolveLanguage("fr-FR;q=0.5, en-US;q=0.9, pt-BR;q=0.8")
    ).toBe("en-US");

    expect(
      translator.resolveLanguage("en-US;q=0.4, pt-BR;q=0.95, es-ES;q=0.8")
    ).toBe("pt-BR");

    expect(translator.resolveLanguage("en;q=0.9, pt-BR;q=0.7")).toBe("en-US");
  });

  it("ignores q=0 languages and preserves order on tie weights", () => {
    expect(translator.resolveLanguage("en-US;q=0, pt-BR;q=0.6")).toBe("pt-BR");
    expect(translator.resolveLanguage("en_US, pt_BR")).toBe("en-US");
    expect(translator.resolveLanguage("xx-YY;q=0.8")).toBe("pt-BR");
  });
});
