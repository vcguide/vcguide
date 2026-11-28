import { describe, expect, it } from "vitest";
import {
  damerauLevenshteinAtMost1,
  normalizeSearchText,
  preNormalizePinText,
  scorePreNormalizedMatch,
  tokenizeSearchQuery,
} from "./TextSearchUtils.js";

describe("TextSearchUtils", () => {
  it("recognizes exact, 1-typo substitution/insertion/deletion, and adjacent transposition", () => {
    expect(damerauLevenshteinAtMost1("praia", "praia")).toBe(true);
    expect(damerauLevenshteinAtMost1("praia", "praya")).toBe(true); // substitution
    expect(damerauLevenshteinAtMost1("praia", "praa")).toBe(true); // deletion
    expect(damerauLevenshteinAtMost1("praia", "praiia")).toBe(true); // insertion
    expect(damerauLevenshteinAtMost1("beach", "baech")).toBe(true); // transposition
    expect(damerauLevenshteinAtMost1("beach", "bxxxx")).toBe(false);
  });

  it("scores multi-token queries with accents stripped and fuzzy fallback for tokens >= 4 chars", () => {
    const entry = preNormalizePinText({
      titlePt: "Delegacia de Polícia Vice Beach",
      titleEn: "Vice Beach Police Station",
      categoryNamePt: "Delegacias",
      regionNamePt: "Vice Beach",
      descriptionPt: "Ponto central próximo ao calçadão.",
    });

    const qExact = normalizeSearchText("Policia Vice");
    const sExact = scorePreNormalizedMatch(
      entry,
      qExact,
      tokenizeSearchQuery(qExact)
    );
    expect(sExact).toBeGreaterThan(20);

    /* Typo in "Polícia" -> "Polciia" (adjacent transposition) */
    const qTypo = normalizeSearchText("polciia baech");
    const sTypo = scorePreNormalizedMatch(
      entry,
      qTypo,
      tokenizeSearchQuery(qTypo)
    );
    expect(sTypo).not.toBeNull();
    expect(sExact!).toBeGreaterThan(sTypo!);

    /* Unmatched query */
    expect(
      scorePreNormalizedMatch(
        entry,
        "aeroporto",
        tokenizeSearchQuery("aeroporto")
      )
    ).toBeNull();
  });
});
