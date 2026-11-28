import fs from "node:fs";
import path from "node:path";
import { projectPointToPlanarIdentity } from "@/data/planarProjection";
import type {
  AppConfigDto,
  AssetsConfigDto,
  CategoriesConfigDto,
  CheatsSeedConfigDto,
  EasterEggsMetaSnapshotDto,
  FashionMetaSnapshotDto,
  MapConfigDto,
  PinFeatureCollectionDto,
  PinFeatureDto,
  PinsSeedConfigDto,
  RegionsConfigDto,
  ThemeConfigDto,
  VehiclesMetaSnapshotDto,
  VideoProvidersConfigDto,
} from "@/types/config";

/**
 * Reads external JSON configs and JSON-only locale dictionaries from `CONFIG_DIR`
 * (or `../config`) on the server so SSR metadata, assets, map config, fallback pins,
 * and translations stay 100% config-driven without hardcoding or database lookups.
 */
export class LocalConfigLoader {
  private static readonly jsonCache = new Map<
    string,
    { mtimeMs: number; data: unknown }
  >();

  private static resolveConfigDir(): string {
    return process.env.CONFIG_DIR ?? path.resolve(process.cwd(), "../config");
  }

  private static readJson<T>(relativePath: string): T {
    const filePath = path.join(LocalConfigLoader.resolveConfigDir(), relativePath);
    const stat = fs.statSync(filePath);
    const cached = LocalConfigLoader.jsonCache.get(filePath);
    if (cached && cached.mtimeMs === stat.mtimeMs) {
      return cached.data as T;
    }

    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw) as T;
    LocalConfigLoader.jsonCache.set(filePath, {
      mtimeMs: stat.mtimeMs,
      data: parsed,
    });
    return parsed;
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

  public static getMapConfig(): MapConfigDto {
    return LocalConfigLoader.readJson<MapConfigDto>("map.config.json");
  }

  public static getRegionsConfig(): RegionsConfigDto {
    return LocalConfigLoader.readJson<RegionsConfigDto>("regions.config.json");
  }

  public static getCategoriesConfig(): CategoriesConfigDto {
    return LocalConfigLoader.readJson<CategoriesConfigDto>(
      "categories.config.json"
    );
  }

  public static getVideoProvidersConfig(): VideoProvidersConfigDto {
    return LocalConfigLoader.readJson<VideoProvidersConfigDto>(
      "video-providers.config.json"
    );
  }

  public static getPinsSeedConfig(): PinsSeedConfigDto {
    return LocalConfigLoader.readJson<PinsSeedConfigDto>("pins.seed.json");
  }

  public static getCheatsSeedConfig(): CheatsSeedConfigDto {
    return LocalConfigLoader.readJson<CheatsSeedConfigDto>("cheats.seed.json");
  }

  public static getFashionMeta(): FashionMetaSnapshotDto {
    const raw = LocalConfigLoader.readJson<FashionMetaSnapshotDto>("fashion.config.json");
    return {
      version: raw.version,
      characters: raw.characters,
      slots: raw.slots,
      stores: raw.stores,
    };
  }

  public static getVehiclesMeta(): VehiclesMetaSnapshotDto {
    const raw = LocalConfigLoader.readJson<VehiclesMetaSnapshotDto>("vehicles.config.json");
    return {
      version: raw.version,
      classes: raw.classes,
      acquisitionMethods: raw.acquisitionMethods,
    };
  }

  public static getEasterEggsMeta(): EasterEggsMetaSnapshotDto {
    const raw = LocalConfigLoader.readJson<EasterEggsMetaSnapshotDto>("easter-eggs.config.json");
    return {
      version: raw.version,
      categories: raw.categories,
      difficulties: raw.difficulties,
    };
  }

  public static buildFallbackPinCollection(): PinFeatureCollectionDto {
    const mapConfig = LocalConfigLoader.getMapConfig();
    const categories = LocalConfigLoader.getCategoriesConfig().categories;
    const regions = LocalConfigLoader.getRegionsConfig().regions;
    const seed = LocalConfigLoader.getPinsSeedConfig();

    const categoryMap = new Map(categories.map((c) => [c.slug, c]));
    const regionMap = new Map(regions.map((r) => [r.slug, r]));

    const features: PinFeatureDto[] = seed.pins.map((item, idx) => {
      const cat = categoryMap.get(item.categorySlug);
      const reg = regionMap.get(item.regionSlug);
      const coordinates = projectPointToPlanarIdentity(
        item.x,
        item.y,
        mapConfig.bounds,
        mapConfig.planarExtent
      );
      const id = idx + 1;
      const videoCount = item.videos?.length ?? 0;

      return {
        type: "Feature",
        id,
        geometry: {
          type: "Point",
          coordinates,
        },
        properties: {
          id,
          slug: item.slug,
          titlePt: item.titlePt,
          titleEn: item.titleEn ?? null,
          descriptionPt: item.descriptionPt,
          categorySlug: item.categorySlug,
          categoryNamePt: cat?.namePt ?? item.categorySlug,
          iconKey: cat?.iconKey ?? "landmark",
          colorHex: cat?.colorHex ?? "#ec4899",
          regionSlug: item.regionSlug,
          regionNamePt: reg?.namePt ?? item.regionSlug,
          x: item.x,
          y: item.y,
          elevationHint: item.elevationHint ?? "ground",
          verified: item.verified,
          hasVideo: videoCount > 0,
          videoCount,
        },
      };
    });

    return {
      type: "FeatureCollection",
      totalCount: features.length,
      features,
    };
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
