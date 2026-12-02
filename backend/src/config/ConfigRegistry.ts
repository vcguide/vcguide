import fs from "node:fs";
import path from "node:path";
import type { z } from "zod";
import {
  AppConfigSchema,
  AssetsConfigSchema,
  CategoriesConfigSchema,
  CheatsSeedConfigSchema,
  EasterEggsConfigSchema,
  EnumsConfigSchema,
  FashionConfigSchema,
  MapConfigSchema,
  NeighborhoodsConfigSchema,
  PinsSeedConfigSchema,
  ProgressConfigSchema,
  RegionsConfigSchema,
  RoadNetworkConfigSchema,
  RolesConfigSchema,
  ThemeConfigSchema,
  VehiclesConfigSchema,
  VideoProvidersConfigSchema,
  type AppConfig,
  type AssetsConfig,
  type CategoriesConfig,
  type CheatsSeedConfig,
  type EasterEggsConfig,
  type EnumsConfig,
  type FashionConfig,
  type MapConfig,
  type NeighborhoodsConfig,
  type PinsSeedConfig,
  type ProgressConfig,
  type PublicConfigSnapshot,
  type RegionsConfig,
  type RoadNetworkConfig,
  type RolesConfig,
  type ThemeConfig,
  type VehiclesConfig,
  type VideoProvidersConfig,
} from "./ConfigSchemas.js";
import type { IConfigProvider } from "../domain/interfaces/index.js";

/**
 * Reads and Zod-validates external JSON configuration files so no domain
 * metadata, assets, regions, categories, roles, or theme tokens are hardcoded.
 */
export class ConfigRegistry implements IConfigProvider {
  private readonly configDir: string;
  private appConfig!: AppConfig;
  private mapConfig!: MapConfig;
  private assetsConfig!: AssetsConfig;
  private themeConfig!: ThemeConfig;
  private regionsConfig!: RegionsConfig;
  private categoriesConfig!: CategoriesConfig;
  private videoProvidersConfig!: VideoProvidersConfig;
  private rolesConfig!: RolesConfig;
  private enumsConfig!: EnumsConfig;
  private pinsSeedConfig!: PinsSeedConfig;
  private cheatsSeedConfig!: CheatsSeedConfig;
  private roadNetworkConfig!: RoadNetworkConfig;
  private fashionConfig!: FashionConfig;
  private vehiclesConfig!: VehiclesConfig;
  private easterEggsConfig!: EasterEggsConfig;
  private neighborhoodsConfig!: NeighborhoodsConfig;
  private progressConfig!: ProgressConfig;

  constructor(configDir: string) {
    this.configDir = path.resolve(configDir);
    this.reload();
  }

  public getConfigDir(): string {
    return this.configDir;
  }

  public reload(): void {
    this.appConfig = this.loadJson("app.config.json", AppConfigSchema);
    this.mapConfig = this.loadJson("map.config.json", MapConfigSchema);
    this.assetsConfig = this.loadJson("assets.config.json", AssetsConfigSchema);
    this.themeConfig = this.loadJson("theme.config.json", ThemeConfigSchema);
    this.regionsConfig = this.loadJson("regions.config.json", RegionsConfigSchema);
    this.categoriesConfig = this.loadJson(
      "categories.config.json",
      CategoriesConfigSchema
    );
    this.videoProvidersConfig = this.loadJson(
      "video-providers.config.json",
      VideoProvidersConfigSchema
    );
    this.rolesConfig = this.loadJson("roles.config.json", RolesConfigSchema);
    this.enumsConfig = this.loadJson("enums.config.json", EnumsConfigSchema);
    this.pinsSeedConfig = this.loadJson("pins.seed.json", PinsSeedConfigSchema);
    this.cheatsSeedConfig = this.loadJson(
      "cheats.seed.json",
      CheatsSeedConfigSchema
    );
    this.roadNetworkConfig = this.loadJson(
      "road-network.config.json",
      RoadNetworkConfigSchema
    );
    this.fashionConfig = this.loadJson(
      "fashion.config.json",
      FashionConfigSchema
    );
    this.vehiclesConfig = this.loadJson(
      "vehicles.config.json",
      VehiclesConfigSchema
    );
    this.easterEggsConfig = this.loadJson(
      "easter-eggs.config.json",
      EasterEggsConfigSchema
    );
    this.neighborhoodsConfig = this.loadJson(
      "neighborhoods.config.json",
      NeighborhoodsConfigSchema
    );
    this.progressConfig = this.loadJson(
      "progress.config.json",
      ProgressConfigSchema
    );
  }

  public getSnapshot(): PublicConfigSnapshot {
    return {
      app: this.appConfig,
      map: this.mapConfig,
      theme: this.themeConfig,
      regions: this.regionsConfig,
      categories: this.categoriesConfig,
      videoProviders: this.videoProvidersConfig,
      fashionMeta: {
        version: this.fashionConfig.version,
        characters: this.fashionConfig.characters,
        slots: this.fashionConfig.slots,
        stores: this.fashionConfig.stores,
      },
      vehiclesMeta: {
        version: this.vehiclesConfig.version,
        classes: this.vehiclesConfig.classes,
        acquisitionMethods: this.vehiclesConfig.acquisitionMethods,
        builds: this.vehiclesConfig.builds ?? [],
        bestCarFor: this.vehiclesConfig.bestCarFor ?? [],
      },
      easterEggsMeta: {
        version: this.easterEggsConfig.version,
        categories: this.easterEggsConfig.categories,
        difficulties: this.easterEggsConfig.difficulties,
      },
    };
  }

  public getFashionConfig(): FashionConfig {
    return this.fashionConfig;
  }

  public getVehiclesConfig(): VehiclesConfig {
    return this.vehiclesConfig;
  }

  public getEasterEggsConfig(): EasterEggsConfig {
    return this.easterEggsConfig;
  }

  public getNeighborhoodsConfig(): NeighborhoodsConfig {
    return this.neighborhoodsConfig;
  }

  public getProgressConfig(): ProgressConfig {
    return this.progressConfig;
  }

  public getAppConfig(): AppConfig {
    return this.appConfig;
  }

  public getMapConfig(): MapConfig {
    return this.mapConfig;
  }

  public getAssetsConfig(): AssetsConfig {
    return this.assetsConfig;
  }

  public getThemeConfig(): ThemeConfig {
    return this.themeConfig;
  }

  public getRegionsConfig(): RegionsConfig {
    return this.regionsConfig;
  }

  public getCategoriesConfig(): CategoriesConfig {
    return this.categoriesConfig;
  }

  public getVideoProvidersConfig(): VideoProvidersConfig {
    return this.videoProvidersConfig;
  }

  public getRolesConfig(): RolesConfig {
    return this.rolesConfig;
  }

  public getEnumsConfig(): EnumsConfig {
    return this.enumsConfig;
  }

  public getPinsSeedConfig(): PinsSeedConfig {
    return this.pinsSeedConfig;
  }

  public getCheatsSeedConfig(): CheatsSeedConfig {
    return this.cheatsSeedConfig;
  }

  public getRoadNetworkConfig(): RoadNetworkConfig {
    return this.roadNetworkConfig;
  }

  private loadJson<T extends z.ZodTypeAny>(filename: string, schema: T): z.infer<T> {
    const filePath = path.join(this.configDir, filename);
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed: unknown = JSON.parse(raw);
    return schema.parse(parsed);
  }
}
