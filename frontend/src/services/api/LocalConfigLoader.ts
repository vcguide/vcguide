import fs from "node:fs";
import path from "node:path";
import { projectPointToPlanarIdentity } from "@/data/planarProjection";
import type {
  EasterEggGuideDetailDto,
  EasterEggsMetaDto,
  EasterEggStepDto,
  FashionCharacterCode,
  FashionMetaDto,
  FashionSlotCode,
  OutfitDetailDto,
  OutfitItemDetailDto,
  ShoppingStoreStopDto,
  StoreItemDto,
  VehicleDto,
  VehicleLocationDto,
  VehiclesMetaDto,
} from "@/types/catalog";
import type {
  AppConfigDto,
  AssetsConfigDto,
  CategoriesConfigDto,
  CheatsSeedConfigDto,
  EasterEggsMetaSnapshotDto,
  FashionMetaSnapshotDto,
  MapConfigDto,
  NeighborhoodGeoJsonCollectionDto,
  NeighborhoodGeoJsonFeatureDto,
  NeighborhoodsConfigDto,
  PinFeatureCollectionDto,
  PinFeatureDto,
  PinsSeedConfigDto,
  ProgressCatalogDto,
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

  public static getNeighborhoodsConfig(): NeighborhoodsConfigDto {
    return LocalConfigLoader.readJson<NeighborhoodsConfigDto>(
      "neighborhoods.config.json"
    );
  }

  public static getProgressCatalog(): ProgressCatalogDto {
    return LocalConfigLoader.readJson<ProgressCatalogDto>(
      "progress.config.json"
    );
  }

  public static getCollectiblePinIdsByCategory(): Record<string, number[]> {
    const catalog = LocalConfigLoader.getProgressCatalog();
    const targetCategories = new Set(
      catalog.collectibleSets.map((s) => s.categorySlug)
    );
    const pins = LocalConfigLoader.getPinsSeedConfig().pins;
    const grouped: Record<string, number[]> = {};
    for (const cat of targetCategories) {
      grouped[cat] = [];
    }
    pins.forEach((pin, idx) => {
      if (targetCategories.has(pin.categorySlug)) {
        grouped[pin.categorySlug]!.push(idx + 1);
      }
    });
    return grouped;
  }

  public static buildFallbackNeighborhoodsGeoJson(): NeighborhoodGeoJsonCollectionDto {
    const mapConfig = LocalConfigLoader.getMapConfig();
    const neighborhoods = LocalConfigLoader.getNeighborhoodsConfig().neighborhoods;
    const pinsSeed = LocalConfigLoader.getPinsSeedConfig().pins;
    const categories = LocalConfigLoader.getCategoriesConfig().categories;
    const trackableCategoryMap = new Map(
      categories.map((c) => [c.slug, c.isTrackable ?? true])
    );

    const counts = new Map<string, { totalPins: number; trackablePins: number }>();
    for (const pin of pinsSeed) {
      const nSlug = pin.neighborhoodSlug;
      if (!nSlug) continue;
      const prev = counts.get(nSlug) ?? { totalPins: 0, trackablePins: 0 };
      prev.totalPins += 1;
      const isTrackable =
        pin.isTrackable ?? trackableCategoryMap.get(pin.categorySlug) ?? true;
      if (isTrackable) {
        prev.trackablePins += 1;
      }
      counts.set(nSlug, prev);
    }

    const features: NeighborhoodGeoJsonFeatureDto[] = neighborhoods.map(
      (n, index) => {
        const id = index + 1;
        const center = projectPointToPlanarIdentity(
          n.centerX,
          n.centerY,
          mapConfig.bounds,
          mapConfig.planarExtent
        );
        const coordinates = n.rings.map((ring) => [
          ring.map(([rx, ry]) =>
            projectPointToPlanarIdentity(
              rx,
              ry,
              mapConfig.bounds,
              mapConfig.planarExtent
            )
          ),
        ]);
        const c = counts.get(n.slug) ?? { totalPins: 0, trackablePins: 0 };

        return {
          type: "Feature",
          id,
          geometry: {
            type: "MultiPolygon",
            coordinates,
          },
          properties: {
            id,
            slug: n.slug,
            regionSlug: n.regionSlug,
            countyCode: n.countyCode,
            countyNamePt: n.countyNamePt,
            namePt: n.namePt,
            nameEn: n.nameEn,
            isCounty: Boolean(n.isCounty),
            centerCoordinates: center,
            areaScore: n.areaScore,
            totalPins: c.totalPins,
            trackablePins: c.trackablePins,
          },
        };
      }
    );

    return {
      type: "FeatureCollection",
      totalCount: features.length,
      features,
    };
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
    const neighborhoodMap = new Map(
      LocalConfigLoader.getNeighborhoodsConfig().neighborhoods.map((n) => [
        n.slug,
        n,
      ])
    );

    const features: PinFeatureDto[] = seed.pins.map((item, idx) => {
      const cat = categoryMap.get(item.categorySlug);
      const reg = regionMap.get(item.regionSlug);
      const nbh = item.neighborhoodSlug
        ? neighborhoodMap.get(item.neighborhoodSlug)
        : undefined;
      const coordinates = projectPointToPlanarIdentity(
        item.x,
        item.y,
        mapConfig.bounds,
        mapConfig.planarExtent
      );
      const id = idx + 1;
      const videoCount = item.videos?.length ?? 0;
      const isTrackable = item.isTrackable ?? cat?.isTrackable ?? true;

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
          neighborhoodSlug: item.neighborhoodSlug ?? null,
          neighborhoodNamePt: nbh?.namePt ?? null,
          x: item.x,
          y: item.y,
          elevationHint: item.elevationHint ?? "ground",
          verified: item.verified,
          isTrackable,
          isMissable: Boolean(item.isMissable),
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

  public static buildFallbackFashionCatalog(): {
    meta: FashionMetaDto;
    items: StoreItemDto[];
    outfits: OutfitDetailDto[];
  } {
    interface RawFashionFile extends FashionMetaDto {
      items: Array<{
        slug: string;
        storePinSlug: string;
        characterCode: FashionCharacterCode;
        slotCode: FashionSlotCode;
        namePt: string;
        nameEn?: string | null;
        brandName?: string | null;
        priceUsd: number;
        colorNamePt?: string | null;
        colorNameEn?: string | null;
        imageUrl?: string | null;
        unlockRequirementPt?: string | null;
        unlockRequirementEn?: string | null;
        verified: boolean;
      }>;
      outfits: Array<{
        slug: string;
        characterCode: FashionCharacterCode;
        titlePt: string;
        titleEn?: string | null;
        descriptionPt?: string | null;
        descriptionEn?: string | null;
        styleTag: string;
        totalPriceUsd: number;
        coverImageUrl?: string | null;
        featured: boolean;
        verified: boolean;
        status: string;
        items: Array<{
          itemSlug: string;
          slotCode: FashionSlotCode;
          sortOrder: number;
          notesPt?: string | null;
          notesEn?: string | null;
        }>;
      }>;
    }

    const raw = LocalConfigLoader.readJson<RawFashionFile>("fashion.config.json");
    const pinsSeed = LocalConfigLoader.getPinsSeedConfig().pins;
    const pinLookup = new Map(
      pinsSeed.map((p, idx) => [p.slug, { id: idx + 1, slug: p.slug, titlePt: p.titlePt }])
    );
    const now = 1764300000000;

    const items: StoreItemDto[] = raw.items.map((item, idx) => {
      const pin = pinLookup.get(item.storePinSlug);
      return {
        id: idx + 1,
        slug: item.slug,
        storePinId: pin?.id ?? idx + 1,
        storePinSlug: item.storePinSlug,
        storePinTitlePt: pin?.titlePt ?? item.storePinSlug,
        characterCode: item.characterCode,
        slotCode: item.slotCode,
        namePt: item.namePt,
        nameEn: item.nameEn ?? null,
        brandName: item.brandName ?? null,
        priceUsd: item.priceUsd,
        colorNamePt: item.colorNamePt ?? null,
        colorNameEn: item.colorNameEn ?? null,
        imageUrl: item.imageUrl ?? null,
        unlockRequirementPt: item.unlockRequirementPt ?? null,
        unlockRequirementEn: item.unlockRequirementEn ?? null,
        status: "approved",
        verified: item.verified,
        submittedByUserId: null,
        createdAt: now,
        updatedAt: now,
      };
    });

    const itemBySlug = new Map(items.map((it) => [it.slug, it]));
    const outfits: OutfitDetailDto[] = raw.outfits.map((outfit, idx) => {
      const detailedItems: OutfitItemDetailDto[] = outfit.items
        .map((piece, pIdx): OutfitItemDetailDto | null => {
          const found = itemBySlug.get(piece.itemSlug);
          if (!found) return null;
          return {
            id: pIdx + 1,
            storeItemId: found.id,
            itemSlug: found.slug,
            slotCode: piece.slotCode,
            sortOrder: piece.sortOrder,
            namePt: found.namePt,
            nameEn: found.nameEn,
            brandName: found.brandName,
            priceUsd: found.priceUsd,
            colorNamePt: found.colorNamePt,
            colorNameEn: found.colorNameEn,
            imageUrl: found.imageUrl,
            storePinId: found.storePinId,
            storePinSlug: found.storePinSlug,
            storePinTitlePt: found.storePinTitlePt,
            notesPt: piece.notesPt ?? null,
            notesEn: piece.notesEn ?? null,
          };
        })
        .filter((x): x is OutfitItemDetailDto => x !== null);

      const stopsMap = new Map<number, ShoppingStoreStopDto>();
      for (const piece of detailedItems) {
        const existing = stopsMap.get(piece.storePinId);
        if (existing) {
          existing.itemsCount += 1;
          existing.subtotalUsd += piece.priceUsd;
        } else {
          stopsMap.set(piece.storePinId, {
            order: stopsMap.size + 1,
            storePinId: piece.storePinId,
            storePinSlug: piece.storePinSlug,
            storePinTitlePt: piece.storePinTitlePt,
            itemsCount: 1,
            subtotalUsd: piece.priceUsd,
          });
        }
      }

      const shoppingStops = Array.from(stopsMap.values());
      return {
        id: idx + 1,
        slug: outfit.slug,
        authorUserId: null,
        authorUsername: null,
        characterCode: outfit.characterCode,
        titlePt: outfit.titlePt,
        titleEn: outfit.titleEn ?? null,
        descriptionPt: outfit.descriptionPt ?? null,
        descriptionEn: outfit.descriptionEn ?? null,
        styleTag: outfit.styleTag,
        totalPriceUsd: outfit.totalPriceUsd,
        coverImageUrl: outfit.coverImageUrl ?? null,
        imageUrls: outfit.coverImageUrl ? [outfit.coverImageUrl] : [],
        videoUrl: null,
        votesCount: 1,
        savesCount: 0,
        featured: outfit.featured,
        verified: outfit.verified,
        status: outfit.status,
        itemsCount: detailedItems.length,
        storePinSlugs: shoppingStops.map((s) => s.storePinSlug),
        items: detailedItems,
        shoppingStops,
        createdAt: now,
        updatedAt: now,
      };
    });

    return {
      meta: {
        version: raw.version,
        characters: raw.characters,
        slots: raw.slots,
        stores: raw.stores,
      },
      items,
      outfits,
    };
  }

  public static buildFallbackVehiclesCatalog(): {
    meta: VehiclesMetaDto;
    vehicles: VehicleDto[];
  } {
    interface RawVehiclesFile extends VehiclesMetaDto {
      vehicles: Array<{
        slug: string;
        manufacturer: string;
        modelName: string;
        vehicleClass: string;
        acquisitionMethod: string;
        priceUsd?: number | null;
        topSpeedMph?: number | null;
        accelerationScore?: number | null;
        handlingScore?: number | null;
        keyClonerRequired: boolean;
        wainkCompatible: boolean;
        recommendedModShopPinSlug?: string | null;
        imageUrl?: string | null;
        descriptionPt: string;
        descriptionEn?: string | null;
        verified: boolean;
        locations: Array<{
          pinSlug: string;
          spawnType: string;
          conditionPt?: string | null;
          conditionEn?: string | null;
        }>;
      }>;
    }

    const raw = LocalConfigLoader.readJson<RawVehiclesFile>("vehicles.config.json");
    const pinsSeed = LocalConfigLoader.getPinsSeedConfig().pins;
    const pinLookup = new Map(
      pinsSeed.map((p, idx) => [
        p.slug,
        {
          id: idx + 1,
          slug: p.slug,
          titlePt: p.titlePt,
          regionSlug: p.regionSlug,
          x: p.x,
          y: p.y,
        },
      ])
    );
    const now = 1764300000000;

    const vehicles: VehicleDto[] = raw.vehicles.map((v, idx) => {
      const modShop = v.recommendedModShopPinSlug
        ? pinLookup.get(v.recommendedModShopPinSlug)
        : undefined;
      const locations: VehicleLocationDto[] = v.locations.map((loc, lIdx) => {
        const pin = pinLookup.get(loc.pinSlug);
        return {
          id: lIdx + 1,
          pinId: pin?.id ?? lIdx + 1,
          pinSlug: loc.pinSlug,
          pinTitlePt: pin?.titlePt ?? loc.pinSlug,
          regionSlug: pin?.regionSlug ?? null,
          x: pin?.x ?? 0,
          y: pin?.y ?? 0,
          spawnType: loc.spawnType,
          conditionPt: loc.conditionPt ?? null,
          conditionEn: loc.conditionEn ?? null,
        };
      });

      return {
        id: idx + 1,
        slug: v.slug,
        manufacturer: v.manufacturer,
        modelName: v.modelName,
        vehicleClass: v.vehicleClass,
        acquisitionMethod: v.acquisitionMethod,
        priceUsd: v.priceUsd ?? null,
        topSpeedMph: v.topSpeedMph ?? null,
        accelerationScore: v.accelerationScore ?? null,
        handlingScore: v.handlingScore ?? null,
        keyClonerRequired: v.keyClonerRequired,
        wainkCompatible: v.wainkCompatible,
        recommendedModShopPinId: modShop?.id ?? null,
        recommendedModShopPinSlug: modShop?.slug ?? null,
        recommendedModShopTitlePt: modShop?.titlePt ?? null,
        imageUrl: v.imageUrl ?? null,
        imageUrls: v.imageUrl ? [v.imageUrl] : [],
        videoUrl: null,
        descriptionPt: v.descriptionPt,
        descriptionEn: v.descriptionEn ?? null,
        votesCount: 0,
        authorUserId: null,
        authorUsername: null,
        verified: v.verified,
        status: "approved",
        locations,
        createdAt: now,
        updatedAt: now,
      };
    });

    return {
      meta: {
        version: raw.version,
        classes: raw.classes,
        acquisitionMethods: raw.acquisitionMethods,
        builds: raw.builds ?? [],
        bestCarFor: raw.bestCarFor ?? [],
      },
      vehicles,
    };
  }

  public static buildFallbackEasterEggsCatalog(): {
    meta: EasterEggsMetaDto;
    guides: EasterEggGuideDetailDto[];
  } {
    interface RawEasterEggsFile extends EasterEggsMetaDto {
      guides: Array<{
        slug: string;
        pinSlug: string;
        categoryCode: string;
        difficulty: string;
        titlePt: string;
        titleEn?: string | null;
        summaryPt: string;
        summaryEn?: string | null;
        triggerTimeWindow?: string | null;
        triggerWeather?: string | null;
        chapterRequirementPt?: string | null;
        chapterRequirementEn?: string | null;
        rewardDescriptionPt?: string | null;
        rewardDescriptionEn?: string | null;
        coverImageUrl?: string | null;
        videoUrl?: string | null;
        spoilerWarning: boolean;
        verified: boolean;
        status: string;
        steps: Array<{
          stepOrder: number;
          titlePt: string;
          titleEn?: string | null;
          instructionPt: string;
          instructionEn?: string | null;
          actionVerb: string;
          requiredItemPt?: string | null;
          requiredItemEn?: string | null;
          pinSlug?: string | null;
        }>;
      }>;
    }

    const raw = LocalConfigLoader.readJson<RawEasterEggsFile>("easter-eggs.config.json");
    const pinsSeed = LocalConfigLoader.getPinsSeedConfig().pins;
    const pinLookup = new Map(
      pinsSeed.map((p, idx) => [p.slug, { id: idx + 1, slug: p.slug, titlePt: p.titlePt }])
    );
    const now = 1764300000000;
    let stepSeq = 1;

    const guides: EasterEggGuideDetailDto[] = raw.guides.map((g, idx) => {
      const guideId = idx + 1;
      const pin = pinLookup.get(g.pinSlug);
      const steps: EasterEggStepDto[] = g.steps.map((s) => {
        const stepPin = s.pinSlug ? pinLookup.get(s.pinSlug) : undefined;
        return {
          id: stepSeq++,
          guideId,
          stepOrder: s.stepOrder,
          titlePt: s.titlePt,
          titleEn: s.titleEn ?? null,
          instructionPt: s.instructionPt,
          instructionEn: s.instructionEn ?? null,
          actionVerb: s.actionVerb,
          requiredItemPt: s.requiredItemPt ?? null,
          requiredItemEn: s.requiredItemEn ?? null,
          pinId: stepPin?.id ?? null,
          pinSlug: s.pinSlug ?? null,
          pinTitlePt: stepPin?.titlePt ?? null,
          createdAt: now,
        };
      });

      return {
        id: guideId,
        slug: g.slug,
        pinId: pin?.id ?? guideId,
        pinSlug: g.pinSlug,
        pinTitlePt: pin?.titlePt ?? g.pinSlug,
        categoryCode: g.categoryCode,
        difficulty: g.difficulty,
        titlePt: g.titlePt,
        titleEn: g.titleEn ?? null,
        summaryPt: g.summaryPt,
        summaryEn: g.summaryEn ?? null,
        triggerTimeWindow: g.triggerTimeWindow ?? null,
        triggerWeather: g.triggerWeather ?? null,
        chapterRequirementPt: g.chapterRequirementPt ?? null,
        chapterRequirementEn: g.chapterRequirementEn ?? null,
        rewardDescriptionPt: g.rewardDescriptionPt ?? null,
        rewardDescriptionEn: g.rewardDescriptionEn ?? null,
        coverImageUrl: g.coverImageUrl ?? null,
        imageUrls: g.coverImageUrl ? [g.coverImageUrl] : [],
        videoUrl: g.videoUrl ?? null,
        votesCount: 0,
        authorUserId: null,
        authorUsername: null,
        spoilerWarning: g.spoilerWarning,
        verified: g.verified,
        status: g.status,
        stepsCount: steps.length,
        steps,
        createdAt: now,
        updatedAt: now,
      };
    });

    return {
      meta: {
        version: raw.version,
        categories: raw.categories,
        difficulties: raw.difficulties,
      },
      guides,
    };
  }
}
