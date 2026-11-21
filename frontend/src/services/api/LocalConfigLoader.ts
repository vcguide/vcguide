import fs from "node:fs";
import path from "node:path";
import type { AppConfigDto, ThemeConfigDto } from "@/types/config";

/**
 * Reads external JSON configs from `CONFIG_DIR` (or `../config`) on the server
 * so SSR metadata and initial UI stay 100% config-driven without hardcoding.
 */
export class LocalConfigLoader {
  private static resolveConfigDir(): string {
    return process.env.CONFIG_DIR ?? path.resolve(process.cwd(), "../config");
  }

  private static readJson<T>(filename: string): T {
    const filePath = path.join(LocalConfigLoader.resolveConfigDir(), filename);
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw) as T;
  }

  public static getAppConfig(): AppConfigDto {
    return LocalConfigLoader.readJson<AppConfigDto>("app.config.json");
  }

  public static getThemeConfig(): ThemeConfigDto {
    return LocalConfigLoader.readJson<ThemeConfigDto>("theme.config.json");
  }
}
