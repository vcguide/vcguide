import { describe, expect, it } from "vitest";
import { detectDeviceLanguage } from "./languageDetection";

describe("detectDeviceLanguage", () => {
  const available = ["pt-BR", "en-US"];

  it("matches English variants like en-GB and en directly to en-US", () => {
    expect(detectDeviceLanguage(["en-GB", "fr-FR"], available)).toEqual({
      language: "en-US",
      matchedFromDevice: true,
    });
    expect(detectDeviceLanguage(["en"], available)).toEqual({
      language: "en-US",
      matchedFromDevice: true,
    });
  });

  it("matches Portuguese variants like pt-PT and pt-BR directly to pt-BR", () => {
    expect(detectDeviceLanguage(["pt-PT", "en-US"], available)).toEqual({
      language: "pt-BR",
      matchedFromDevice: true,
    });
    expect(detectDeviceLanguage(["pt-BR"], available)).toEqual({
      language: "pt-BR",
      matchedFromDevice: true,
    });
  });

  it("respects priority order in navigator.languages and falls back cleanly on unknown locales", () => {
    expect(detectDeviceLanguage(["es-ES", "en-US", "pt-BR"], available)).toEqual({
      language: "en-US",
      matchedFromDevice: true,
    });
    expect(detectDeviceLanguage(["ja-JP", "ko-KR"], available)).toEqual({
      language: "pt-BR",
      matchedFromDevice: false,
    });
    expect(detectDeviceLanguage(undefined, available)).toEqual({
      language: "pt-BR",
      matchedFromDevice: false,
    });
  });
});
