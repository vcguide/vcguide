import { describe, expect, it } from "vitest";
import {
  parseBoolFilterParam,
  parseMultiFilterParam,
  parsePositiveIntParam,
  parseSingleFilterParam,
  serializeListParam,
  toggleMultiFilterValue,
} from "./urlFilters";

describe("urlFilters", () => {
  it("parses multi-value comma-separated params with allowed whitelist and deduplication", () => {
    const params = new URLSearchParams(
      "personagem=JASON,lucia,jason,invalido&estilo=streetwear,outback,streetwear"
    );
    const chars = parseMultiFilterParam(
      params,
      ["personagem", "character"],
      new Set(["lucia", "jason", "unisex"])
    );
    expect(chars).toEqual(["jason", "lucia"]);

    const styles = parseMultiFilterParam(params, ["estilo", "style"]);
    expect(styles).toEqual(["streetwear", "outback"]);
  });

  it("supports fallback key aliases and dot separators when enabled", () => {
    const params = new URLSearchParams("c=collectibles.mod-shops.bars");
    const cats = parseMultiFilterParam(params, ["c"], undefined, {
      allowDotSeparator: true,
    });
    expect(cats).toEqual(["collectibles", "mod-shops", "bars"]);
  });

  it("ignores 'all'/'todos' tokens and empty segments cleanly", () => {
    const params = new URLSearchParams("classe=todos,,super");
    expect(parseMultiFilterParam(params, ["classe", "class"])).toEqual(["super"]);
  });

  it("toggles values in and out of active selection without mutation", () => {
    const base = ["lucia"] as const;
    const added = toggleMultiFilterValue(base, "jason");
    expect(added).toEqual(["lucia", "jason"]);
    const removed = toggleMultiFilterValue(added, "lucia");
    expect(removed).toEqual(["jason"]);
    const cleared = toggleMultiFilterValue(removed, "jason");
    expect(cleared).toEqual([]);
  });

  it("parses booleans, integers, single enums, and serializes lists", () => {
    const params = new URLSearchParams("notas=1&ordem=RECENT&pagina=3");
    expect(parseBoolFilterParam(params, ["notas", "notes"])).toBe(true);
    expect(
      parseSingleFilterParam(
        params,
        ["ordem", "sort"],
        new Set(["popular", "recent"])
      )
    ).toBe("recent");
    expect(parsePositiveIntParam(params, ["pagina", "page"], 1)).toBe(3);
    expect(serializeListParam(["jason", "lucia"])).toBe("jason,lucia");
    expect(serializeListParam([])).toBeNull();
  });
});
