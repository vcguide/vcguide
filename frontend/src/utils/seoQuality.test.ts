import { describe, expect, it } from "vitest";
import { isSubstantialPinGuide } from "./seoQuality";

describe("isSubstantialPinGuide", () => {
  const richDesc =
    "Localizado na esquina sul da Ocean Drive, este ponto concentra colecionáveis raros, dicas de abordagem noturna e acesso rápido pelas docas de Vice Beach.";
  const richHowToReach =
    "Siga pela avenida costeira ao sul do farol e entre na passagem lateral próxima ao pier principal.";

  it("returns true for pins with unique detailed descriptions and directions", () => {
    expect(
      isSubstantialPinGuide({
        descriptionPt: richDesc,
        howToReachPt: richHowToReach,
      })
    ).toBe(true);
  });

  it("returns false for short descriptions or missing howToReachPt", () => {
    expect(
      isSubstantialPinGuide({
        descriptionPt: "Descrição curta.",
        howToReachPt: richHowToReach,
      })
    ).toBe(false);

    expect(
      isSubstantialPinGuide({
        descriptionPt: richDesc,
        howToReachPt: "",
      })
    ).toBe(false);

    expect(
      isSubstantialPinGuide({
        descriptionPt: richDesc,
        howToReachPt: "Logo ali.",
      })
    ).toBe(false);
  });

  it("returns false for auto-generated generic template descriptions", () => {
    expect(
      isSubstantialPinGuide({
        descriptionPt:
          "Estabelecimento comercial amplo com diversas opções de entrada e saída localizado em Port Gellhorn no mapa do GTA 6.",
        howToReachPt: richHowToReach,
      })
    ).toBe(false);
  });
});
