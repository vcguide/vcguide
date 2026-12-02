import type {
  AppConfig,
  AssetsConfig,
  CategoriesConfig,
  CheatsSeedConfig,
  EasterEggsConfig,
  EnumsConfig,
  FashionConfig,
  MapConfig,
  NeighborhoodsConfig,
  PinsSeedConfig,
  ProgressConfig,
  PublicConfigSnapshot,
  RegionsConfig,
  RoadNetworkConfig,
  RolesConfig,
  ThemeConfig,
  VehiclesConfig,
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
  getFashionConfig(): FashionConfig;
  getVehiclesConfig(): VehiclesConfig;
  getEasterEggsConfig(): EasterEggsConfig;
  getNeighborhoodsConfig(): NeighborhoodsConfig;
  getProgressConfig(): ProgressConfig;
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
