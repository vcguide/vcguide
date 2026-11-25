import { createHash } from "node:crypto";
import { CoordinateUtils, type MapBounds } from "../domain/algorithms/CoordinateUtils.js";
import { RoadGraphRouter } from "../domain/algorithms/RoadGraphRouter.js";
import { SafeUrlValidator } from "../domain/algorithms/SafeUrlValidator.js";
import { NotFoundError, ValidationError } from "../domain/errors/AppError.js";
import type {
  CategoryCountRecord,
  ICacheService,
  IConfigProvider,
  IPinRepository,
  PinDetailRecord,
  RegionCountRecord,
  RoadNetworkConfig,
} from "../domain/interfaces/index.js";

const PINS_CACHE_TTL_SECONDS = 300;
export const PINS_CACHE_KEY_VERSION = "v5";

export interface GeoJsonPinProperties {
  id: number;
  slug: string;
  titlePt: string;
  titleEn: string | null;
  descriptionPt: string | null;
  categorySlug: string;
  categoryNamePt: string;
  iconKey: string;
  colorHex: string;
  regionSlug: string | null;
  regionNamePt: string | null;
  x: number;
  y: number;
  elevationHint: string;
  verified: boolean;
  hasVideo: boolean;
  videoCount: number;
}

export interface GeoJsonPinFeature {
  type: "Feature";
  id: number;
  geometry: {
    type: "Point";
    coordinates: [number, number];
  };
  properties: GeoJsonPinProperties;
}

export interface GeoJsonPinCollection {
  type: "FeatureCollection";
  totalCount: number;
  features: GeoJsonPinFeature[];
  contentHash?: string;
}

export interface PinQueryFilter {
  category?: string;
  region?: string;
  q?: string;
  bbox?: MapBounds;
}

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * POO service orchestrating map pins, planar coordinate conversion,
 * GeoJSON output with numeric top-level IDs, and Redis cache.
 */
export class PinService {
  private readonly pinRepo: IPinRepository;
  private readonly configProvider: IConfigProvider;
  private readonly cache: ICacheService;
  private cachedRoadConfigRef: RoadNetworkConfig | null = null;
  private cachedRoadRouter: RoadGraphRouter | null = null;

  constructor(
    pinRepo: IPinRepository,
    configProvider: IConfigProvider,
    cache: ICacheService
  ) {
    this.pinRepo = pinRepo;
    this.configProvider = configProvider;
    this.cache = cache;
  }

  private getRoadRouter(): RoadGraphRouter {
    const roadConfig = this.configProvider.getRoadNetworkConfig();
    if (!this.cachedRoadRouter || this.cachedRoadConfigRef !== roadConfig) {
      this.cachedRoadConfigRef = roadConfig;
      this.cachedRoadRouter = new RoadGraphRouter(roadConfig);
    }
    return this.cachedRoadRouter;
  }

  public async getPublishedPinsGeoJson(
    filters?: PinQueryFilter
  ): Promise<GeoJsonPinCollection> {
    const baseCollection = await this.getCachedPublishedGeoJson();

    const hasFilters = Boolean(
      filters?.category || filters?.region || filters?.q || filters?.bbox
    );
    if (!hasFilters) {
      return baseCollection;
    }

    const qNorm = filters?.q ? normalizeSearchText(filters.q) : "";
    const filtered = baseCollection.features.filter((feature) => {
      const p = feature.properties;
      if (filters?.category && p.categorySlug !== filters.category) {
        return false;
      }
      if (filters?.region && p.regionSlug !== filters.region) {
        return false;
      }
      if (filters?.bbox && !CoordinateUtils.isWithinBounds({ x: p.x, y: p.y }, filters.bbox)) {
        return false;
      }
      if (qNorm) {
        const haystack = normalizeSearchText(
          `${p.titlePt} ${p.titleEn ?? ""} ${p.descriptionPt ?? ""} ${p.categoryNamePt} ${p.regionNamePt ?? ""}`
        );
        if (!haystack.includes(qNorm)) return false;
      }
      return true;
    });

    return {
      type: "FeatureCollection",
      totalCount: filtered.length,
      features: filtered,
    };
  }

  public async getPinBySlug(
    slug: string
  ): Promise<PinDetailRecord & { coordinates: [number, number] }> {
    const cacheKey = this.cache.key("pin", slug);
    const cached = await this.cache.getJson<
      PinDetailRecord & { coordinates: [number, number] }
    >(cacheKey);
    if (cached) return cached;

    const pin = await this.pinRepo.findPublishedBySlug(slug);
    if (!pin) {
      throw new NotFoundError("map.pin.not_found");
    }

    const mapCfg = this.configProvider.getMapConfig();
    const planar = CoordinateUtils.toPlanarIdentity(
      { x: pin.x, y: pin.y },
      mapCfg.bounds,
      mapCfg.planarExtent
    );

    const payload = {
      ...pin,
      coordinates: [planar.lon, planar.lat] as [number, number],
    };

    await this.cache.setJson(cacheKey, payload, PINS_CACHE_TTL_SECONDS);
    return payload;
  }

  public async getCatalogSummary(): Promise<{
    categories: CategoryCountRecord[];
    regions: RegionCountRecord[];
    totalPins: number;
    pinsHash: string;
  }> {
    const cacheKey = this.cache.key("catalog", "summary", PINS_CACHE_KEY_VERSION);
    const cached = await this.cache.getJson<{
      categories: CategoryCountRecord[];
      regions: RegionCountRecord[];
      totalPins: number;
      pinsHash: string;
    }>(cacheKey);
    if (cached && cached.pinsHash) return cached;

    const [categories, regions, base] = await Promise.all([
      this.pinRepo.listCategoryCounts(),
      this.pinRepo.listRegionCounts(),
      this.getCachedPublishedGeoJson(),
    ]);

    const result = {
      categories,
      regions,
      totalPins: base.totalCount,
      pinsHash: base.contentHash ?? String(base.totalCount),
    };
    await this.cache.setJson(cacheKey, result, PINS_CACHE_TTL_SECONDS);
    return result;
  }

  public async updatePinMedia(input: {
    slug: string;
    gamePhotoUrl?: string | null;
    realPhotoUrl?: string | null;
    screenshotUrl?: string | null;
    updatedByUserId?: number | null;
  }): Promise<PinDetailRecord & { coordinates: [number, number] }> {
    const urlFields: Array<[string, string | null | undefined]> = [
      ["gamePhotoUrl", input.gamePhotoUrl],
      ["realPhotoUrl", input.realPhotoUrl],
      ["screenshotUrl", input.screenshotUrl],
    ];
    for (const [field, val] of urlFields) {
      if (
        typeof val === "string" &&
        val.trim().length > 0 &&
        !SafeUrlValidator.isSafeImageSource(val, { allowHttp: true })
      ) {
        throw new ValidationError(undefined, [
          {
            name: field,
            reason:
              "Informe uma URL HTTPS válida ou uma imagem PNG/JPG/WebP válida.",
          },
        ]);
      }
    }

    if (this.pinRepo.updatePinMedia) {
      await this.pinRepo.updatePinMedia(input);
    }
    await this.cache.del(this.cache.key("pin", input.slug));
    return this.getPinBySlug(input.slug);
  }

  public async optimizeRoute(input: {
    startX?: number;
    startY?: number;
    categorySlug?: string;
    regionSlug?: string;
    excludePinIds?: number[];
    maxStops?: number;
  }) {
    return this.planStreetRoute({
      ...input,
      optimizeOrder: true,
    });
  }

  public async planStreetRoute(input: {
    pinIds?: number[];
    startX?: number;
    startY?: number;
    categorySlug?: string;
    regionSlug?: string;
    excludePinIds?: number[];
    maxStops?: number;
    optimizeOrder?: boolean;
    corridorRadius?: number;
  }): Promise<{
    totalDistance: number;
    estimatedDriveSeconds: number;
    stopsCount: number;
    stops: Array<{
      order: number;
      id: number;
      slug: string;
      titlePt: string;
      categorySlug: string;
      categoryNamePt: string;
      regionNamePt: string | null;
      x: number;
      y: number;
      coordinates: [number, number];
    }>;
    lineCoordinates: Array<[number, number]>;
    nearbySuggestions: Array<{
      id: number;
      slug: string;
      titlePt: string;
      categorySlug: string;
      categoryNamePt: string;
      regionNamePt: string | null;
      x: number;
      y: number;
      coordinates: [number, number];
      distanceToRoute: number;
    }>;
  }> {
    const base = await this.getCachedPublishedGeoJson();
    const excludeSet = new Set(input.excludePinIds ?? []);
    const mapCfg = this.configProvider.getMapConfig();
    const startX = input.startX ?? mapCfg.initialView.centerX;
    const startY = input.startY ?? mapCfg.initialView.centerY;
    const maxStops = Math.min(Math.max(input.maxStops ?? 25, 1), 60);

    const allById = new Map(base.features.map((f) => [f.id, f]));
    let selectedFeatures: GeoJsonPinFeature[];

    if (input.pinIds && input.pinIds.length > 0) {
      const seen = new Set<number>();
      selectedFeatures = [];
      for (const pid of input.pinIds.slice(0, 60)) {
        if (seen.has(pid)) continue;
        const feat = allById.get(pid);
        if (feat) {
          seen.add(pid);
          selectedFeatures.push(feat);
        }
      }
    } else {
      const eligible = base.features.filter((f) => {
        if (excludeSet.has(f.id)) return false;
        if (input.categorySlug && f.properties.categorySlug !== input.categorySlug) {
          return false;
        }
        if (input.regionSlug && f.properties.regionSlug !== input.regionSlug) {
          return false;
        }
        return true;
      });

      selectedFeatures = [...eligible]
        .sort(
          (a, b) =>
            CoordinateUtils.euclideanDistance(
              { x: startX, y: startY },
              { x: a.properties.x, y: a.properties.y }
            ) -
            CoordinateUtils.euclideanDistance(
              { x: startX, y: startY },
              { x: b.properties.x, y: b.properties.y }
            )
        )
        .slice(0, maxStops);
    }

    const router = this.getRoadRouter();
    const planned = router.planRoute({
      stops: selectedFeatures.map((f) => ({
        id: f.id,
        x: f.properties.x,
        y: f.properties.y,
      })),
      startPoint:
        input.startX !== undefined && input.startY !== undefined
          ? { x: startX, y: startY }
          : undefined,
      optimizeOrder: input.optimizeOrder ?? true,
    });

    const selectedById = new Map(selectedFeatures.map((f) => [f.id, f]));
    const stops = planned.orderedIds
      .map((id, idx) => {
        const feat = selectedById.get(id);
        if (!feat) return null;
        return {
          order: idx + 1,
          id: feat.id,
          slug: feat.properties.slug,
          titlePt: feat.properties.titlePt,
          categorySlug: feat.properties.categorySlug,
          categoryNamePt: feat.properties.categoryNamePt,
          regionNamePt: feat.properties.regionNamePt,
          x: feat.properties.x,
          y: feat.properties.y,
          coordinates: feat.geometry.coordinates,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);

    const lineCoordinates: Array<[number, number]> = planned.roadPoints.map((pt) => {
      const planar = CoordinateUtils.toPlanarIdentity(
        pt,
        mapCfg.bounds,
        mapCfg.planarExtent
      );
      return [planar.lon, planar.lat];
    });

    const stopIdSet = new Set(stops.map((s) => s.id));
    const corridorCandidates = base.features
      .filter((f) => !stopIdSet.has(f.id) && !excludeSet.has(f.id))
      .map((f) => ({
        id: f.id,
        x: f.properties.x,
        y: f.properties.y,
      }));

    const corridorMatches = router.findNearbyAlongRoute(
      planned.roadPoints,
      corridorCandidates,
      input.corridorRadius ?? 520,
      8
    );

    const nearbySuggestions = corridorMatches
      .map((match) => {
        const feat = allById.get(match.id);
        if (!feat) return null;
        return {
          id: feat.id,
          slug: feat.properties.slug,
          titlePt: feat.properties.titlePt,
          categorySlug: feat.properties.categorySlug,
          categoryNamePt: feat.properties.categoryNamePt,
          regionNamePt: feat.properties.regionNamePt,
          x: feat.properties.x,
          y: feat.properties.y,
          coordinates: feat.geometry.coordinates,
          distanceToRoute: match.distanceToRoute,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);

    return {
      totalDistance: planned.totalRoadDistance,
      estimatedDriveSeconds: planned.estimatedDriveSeconds,
      stopsCount: stops.length,
      stops,
      lineCoordinates,
      nearbySuggestions,
    };
  }

  private async getCachedPublishedGeoJson(): Promise<GeoJsonPinCollection> {
    const cacheKey = this.cache.key("pins", "published", PINS_CACHE_KEY_VERSION);
    const cached = await this.cache.getJson<GeoJsonPinCollection>(cacheKey);
    if (cached) return cached;

    const rows = await this.pinRepo.listPublishedPins();
    const mapCfg = this.configProvider.getMapConfig();

    const features: GeoJsonPinFeature[] = rows.map((row) => {
      const planar = CoordinateUtils.toPlanarIdentity(
        { x: row.x, y: row.y },
        mapCfg.bounds,
        mapCfg.planarExtent
      );
      return {
        type: "Feature",
        id: row.id,
        geometry: {
          type: "Point",
          coordinates: [planar.lon, planar.lat],
        },
        properties: {
          id: row.id,
          slug: row.slug,
          titlePt: row.titlePt,
          titleEn: row.titleEn,
          descriptionPt: row.descriptionPt,
          categorySlug: row.categorySlug,
          categoryNamePt: row.categoryNamePt,
          iconKey: row.iconKey,
          colorHex: row.colorHex,
          regionSlug: row.regionSlug,
          regionNamePt: row.regionNamePt,
          x: row.x,
          y: row.y,
          elevationHint: row.elevationHint,
          verified: row.verified,
          hasVideo: row.hasVideo,
          videoCount: row.videoCount,
        },
      };
    });

    const hashBuilder = createHash("sha1");
    for (const feat of features) {
      const p = feat.properties;
      hashBuilder.update(
        `${feat.id}:${p.slug}:${p.titlePt}:${p.categorySlug}:${p.x}:${p.y}:${p.videoCount};`
      );
    }
    const contentHash = hashBuilder.digest("hex").slice(0, 16);

    const collection: GeoJsonPinCollection = {
      type: "FeatureCollection",
      totalCount: features.length,
      features,
      contentHash,
    };

    await this.cache.setJson(cacheKey, collection, PINS_CACHE_TTL_SECONDS);
    return collection;
  }
}
