import type {
  AppConfig,
  AssetsConfig,
  CategoriesConfig,
  CheatsSeedConfig,
  EnumsConfig,
  MapConfig,
  PinsSeedConfig,
  PublicConfigSnapshot,
  RegionsConfig,
  RoadNetworkConfig,
  RolesConfig,
  ThemeConfig,
  VideoProvidersConfig,
} from "../../config/ConfigSchemas.js";

export type { RoadNetworkConfig };

export interface IConfigProvider {
  getConfigDir(): string;
  getSnapshot(): PublicConfigSnapshot;
  getAppConfig(): AppConfig;
  getMapConfig(): MapConfig;
  getAssetsConfig(): AssetsConfig;
  getThemeConfig(): ThemeConfig;
  getRegionsConfig(): RegionsConfig;
  getCategoriesConfig(): CategoriesConfig;
  getVideoProvidersConfig(): VideoProvidersConfig;
  getRolesConfig(): RolesConfig;
  getEnumsConfig(): EnumsConfig;
  getPinsSeedConfig(): PinsSeedConfig;
  getCheatsSeedConfig(): CheatsSeedConfig;
  getRoadNetworkConfig(): RoadNetworkConfig;
  reload(): void;
}

export interface ITranslationService {
  reload(): void;
  getAvailableLanguages(): string[];
  getDictionary(lang?: string): Record<string, string>;
  resolveLanguage(headerOrLang?: string): string;
  t(
    key: string,
    lang?: string,
    params?: Record<string, string | number> | Array<string | number>,
    fallback?: string
  ): string;
}
