import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { ITranslationService } from "../../domain/interfaces/index.js";

const LocaleDictionarySchema = z.record(z.string(), z.string());

/**
 * Pure JSON-only translation service (`config/locales/*.json`).
 * Zero database overhead: dictionaries are loaded into memory at startup
 * for O(1) synchronous lookup with `{key}` and `%s` interpolation.
 */
export class TranslationService implements ITranslationService {
  private readonly localesDir: string;
  private readonly defaultLocale: string;
  private readonly dictionaries = new Map<string, Record<string, string>>();

  constructor(configDir: string, defaultLocale = "pt-BR") {
    this.localesDir = path.join(path.resolve(configDir), "locales");
    this.defaultLocale = defaultLocale;
    this.reload();
  }

  public reload(): void {
    this.dictionaries.clear();
    if (!fs.existsSync(this.localesDir)) {
      return;
    }

    const entries = fs.readdirSync(this.localesDir);
    for (const file of entries) {
      if (!file.endsWith(".json")) continue;
      const lang = file.slice(0, -5);
      const raw = fs.readFileSync(path.join(this.localesDir, file), "utf-8");
      const parsed = LocaleDictionarySchema.parse(JSON.parse(raw));
      this.dictionaries.set(lang, parsed);
    }
  }

  public getAvailableLanguages(): string[] {
    return [...this.dictionaries.keys()].sort();
  }

  public getDictionary(lang?: string): Record<string, string> {
    const resolved = this.resolveLanguage(lang);
    return { ...(this.dictionaries.get(resolved) ?? {}) };
  }

  public resolveLanguage(headerOrLang?: string): string {
    if (!headerOrLang) return this.defaultLocale;

    const candidates = headerOrLang
      .split(",")
      .map((rawPart, index) => {
        const segments = rawPart.split(";").map((s) => s.trim());
        const tag = segments[0]?.replace(/_/g, "-") ?? "";
        let q = 1.0;
        for (let i = 1; i < segments.length; i += 1) {
          const seg = segments[i]!;
          const match = /^q\s*=\s*([0-9]+(?:\.[0-9]+)?)$/i.exec(seg);
          if (match) {
            const parsedQ = Number(match[1]);
            q = Number.isFinite(parsedQ) ? parsedQ : 0;
          }
        }
        return { tag, q, index };
      })
      .filter((item) => Boolean(item.tag) && item.q > 0)
      .sort((a, b) => (b.q !== a.q ? b.q - a.q : a.index - b.index));

    for (const { tag } of candidates) {
      if (tag === "*") {
        return this.defaultLocale;
      }
      if (this.dictionaries.has(tag)) {
        return tag;
      }
      const lower = tag.toLowerCase();
      for (const available of this.dictionaries.keys()) {
        if (available.toLowerCase() === lower) {
          return available;
        }
      }
      const prefix = lower.split("-")[0];
      if (prefix) {
        for (const available of this.dictionaries.keys()) {
          if (
            available.toLowerCase().startsWith(`${prefix}-`) ||
            available.toLowerCase() === prefix
          ) {
            return available;
          }
        }
      }
    }

    return this.defaultLocale;
  }

  public t(
    key: string,
    lang?: string,
    params?: Record<string, string | number> | Array<string | number>,
    fallback?: string
  ): string {
    const resolvedLang = this.resolveLanguage(lang);
    const primary = this.dictionaries.get(resolvedLang)?.[key];
    const defaultDict = this.dictionaries.get(this.defaultLocale)?.[key];
    let template = primary ?? defaultDict ?? fallback ?? key;

    if (params) {
      if (Array.isArray(params)) {
        for (const item of params) {
          template = template.replace("%s", String(item));
        }
      } else {
        for (const [paramKey, paramValue] of Object.entries(params)) {
          template = template.replaceAll(`{${paramKey}}`, String(paramValue));
        }
      }
    }

    return template;
  }
}
