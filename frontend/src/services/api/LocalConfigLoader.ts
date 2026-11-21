import fs from "node:fs";
import path from "node:path";
import type {
  AppConfigDto,
  AssetsConfigDto,
  ThemeConfigDto,
} from "@/types/config";

/**
 * Reads external JSON configs and JSON-only locale dictionaries from `CONFIG_DIR`
 * (or `../config`) on the server so SSR metadata, assets, and translations
 * stay 100% config-driven without hardcoding or database lookups.
 */
export class LocalConfigLoader {
  private static resolveConfigDir(): string {
    return process.env.CONFIG_DIR ?? path.resolve(process.cwd(), "../config");
  }

  private static readJson<T>(relativePath: string): T {
    const filePath = path.join(LocalConfigLoader.resolveConfigDir(), relativePath);
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw) as T;
  }

  public static getAppConfig(): AppConfigDto {
    return LocalConfigLoader.readJson<AppConfigDto>("app.config.json");
  }

  public static getThemeConfig(): ThemeConfigDto {
    return LocalConfigLoader.readJson<ThemeConfigDto>("theme.config.json");
  }

  public static getAssetsConfig(): AssetsConfigDto {
    return LocalConfigLoader.readJson<AssetsConfigDto>("assets.config.json");
  }

  public static getAvailableLocales(): string[] {
    const localesDir = path.join(LocalConfigLoader.resolveConfigDir(), "locales");
    if (!fs.existsSync(localesDir)) return ["pt-BR"];
    return fs
      .readdirSync(localesDir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.slice(0, -5))
      .sort();
  }

  public static getAllLocaleDictionaries(): Record<string, Record<string, string>> {
    const localesDir = path.join(LocalConfigLoader.resolveConfigDir(), "locales");
    const result: Record<string, Record<string, string>> = {};
    if (!fs.existsSync(localesDir)) return result;

    for (const file of fs.readdirSync(localesDir)) {
      if (!file.endsWith(".json")) continue;
      const lang = file.slice(0, -5);
      result[lang] = LocalConfigLoader.readJson<Record<string, string>>(
        path.join("locales", file)
      );
    }
    return result;
  }
}
