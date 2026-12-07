import { createHash } from "node:crypto";
import { CacheKeys, PINS_CACHE_KEY_VERSION } from "../config/CacheKeys.js";
import { CoordinateUtils } from "../domain/algorithms/CoordinateUtils.js";
import { RoadGraphRouter } from "../domain/algorithms/RoadGraphRouter.js";
import { SafeUrlValidator } from "../domain/algorithms/SafeUrlValidator.js";
import { SpatialGridIndex } from "../domain/algorithms/SpatialGridIndex.js";
import {
  normalizeSearchText,
  preNormalizePinText,
  scorePreNormalizedMatch,
  tokenizeSearchQuery,
  type PreNormalizedTextEntry,
} from "../domain/algorithms/TextSearchUtils.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../domain/errors/AppError.js";
import type {
  AdminPinListFilter,
  AdminPinRecord,
  CategoryCountRecord,
  CreateAdminPinInput,
  GeoJsonPinCollectionDto,
  GeoJsonPinFeatureDto,
  GeoJsonPinPropertiesDto,
  ICacheService,
  IConfigProvider,
  IPinRepository,
  IPinService,
  IRoadRouter,
  NearbyPinDuplicateDto,
  NeighborhoodGeoJsonCollectionDto,
  NeighborhoodGeoJsonFeatureDto,
  PaginatedResult,
  PinDetailRecord,
  PinQueryFilterDto,
  PinRarityMapDto,
  RegionCountRecord,
  RoadNetworkConfig,
  StreetRouteResultDto,
  UpdateAdminPinInput,
} from "../domain/interfaces/index.js";
import { extractPgErrorCode } from "../infrastructure/database/pgErrors.js";

const PINS_CACHE_TTL_SECONDS = 300;
export { PINS_CACHE_KEY_VERSION };

export type GeoJsonPinProperties = GeoJsonPinPropertiesDto;
export type GeoJsonPinFeature = GeoJsonPinFeatureDto;
export type GeoJsonPinCollection = GeoJsonPinCollectionDto;
export type PinQueryFilter = PinQueryFilterDto;

/**
 * POO service orchestrating map pins, planar coordinate conversion,
 * GeoJSON output with numeric top-level IDs, SpatialGridIndex,
 * fuzzy text search, and L1 + Redis cache.
 */
export class PinService implements IPinService {
  private static readonly L1_GEOJSON_TTL_MS = 15_000;

  private readonly pinRepo: IPinRepository;
  private readonly configProvider: IConfigProvider;
  private readonly cache: ICacheService;
  private cachedRoadConfigRef: RoadNetworkConfig | null = null;
  private cachedRoadRouter: IRoadRouter | null = null;
  private l1PublishedGeoJson: GeoJsonPinCollection | null = null;
  private l1PublishedExpiresAt = 0;
  private l1SpatialGrid: SpatialGridIndex<GeoJsonPinFeature> | null = null;
  private l1PreNormalized = new Map<number, PreNormalizedTextEntry>();
  private inflightPublishedGeoJson: Promise<GeoJsonPinCollection> | null = null;

  constructor(
    pinRepo: IPinRepository,
    configProvider: IConfigProvider,
    cache: ICacheService
  ) {
    this.pinRepo = pinRepo;
    this.configProvider = configProvider;
    this.cache = cache;
  }

  public invalidatePublishedMemoryCache(): void {
    this.l1PublishedGeoJson = null;
    this.l1PublishedExpiresAt = 0;
    this.l1SpatialGrid = null;
    this.l1PreNormalized.clear();
  }

  private getRoadRouter(): IRoadRouter {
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
      filters?.category ||
        filters?.region ||
        filters?.neighborhood ||
        filters?.trackable !== undefined ||
        filters?.q ||
        filters?.bbox
    );
    if (!hasFilters) {
      return baseCollection;
    }

    const spatialCandidates =
      filters?.bbox && this.l1SpatialGrid
        ? this.l1SpatialGrid.queryBounds(filters.bbox)
        : baseCollection.features;

    const qNorm = filters?.q ? normalizeSearchText(filters.q) : "";
    const tokens = qNorm ? tokenizeSearchQuery(qNorm) : [];

    const scoredMatches: Array<{ feature: GeoJsonPinFeature; score: number }> =
      [];

    for (const feature of spatialCandidates) {
      const p = feature.properties;
      if (filters?.category && p.categorySlug !== filters.category) {
        continue;
      }
      if (filters?.region && p.regionSlug !== filters.region) {
        continue;
      }
      if (filters?.neighborhood && p.neighborhoodSlug !== filters.neighborhood) {
        continue;
      }
      if (filters?.trackable !== undefined && p.isTrackable !== filters.trackable) {
        continue;
      }
      if (
        filters?.bbox &&
        !this.l1SpatialGrid &&
        !CoordinateUtils.isWithinBounds({ x: p.x, y: p.y }, filters.bbox)
      ) {
        continue;
      }
      if (qNorm && tokens.length > 0) {
        const entry =
          this.l1PreNormalized.get(feature.id) ??
          preNormalizePinText({
            titlePt: p.titlePt,
            titleEn: p.titleEn,
            descriptionPt: p.descriptionPt,
            categoryNamePt: p.categoryNamePt,
            regionNamePt: p.regionNamePt,
          });
        const matchScore = scorePreNormalizedMatch(entry, qNorm, tokens);
        if (matchScore === null) continue;
        scoredMatches.push({ feature, score: matchScore });
      } else {
        scoredMatches.push({ feature, score: 0 });
      }
    }

    if (qNorm) {
      scoredMatches.sort(
        (a, b) => b.score - a.score || a.feature.id - b.feature.id
      );
    }

    const filtered = scoredMatches.map((m) => m.feature);
    return {
      type: "FeatureCollection",
      totalCount: filtered.length,
      features: filtered,
    };
  }

  public async findNearbyDuplicatePins(
    x: number,
    y: number,
    categorySlug?: string,
    radius = 120
  ): Promise<NearbyPinDuplicateDto[]> {
    await this.getCachedPublishedGeoJson();
    if (!this.l1SpatialGrid) return [];

    const hits = this.l1SpatialGrid.findDuplicates(
      { x, y },
      radius,
      categorySlug
        ? (feature) => feature.properties.categorySlug === categorySlug
        : undefined
    );

    return hits.slice(0, 5).map(({ item, distance }) => ({
      id: item.id,
      slug: item.properties.slug,
      titlePt: item.properties.titlePt,
      categorySlug: item.properties.categorySlug,
      x: item.properties.x,
      y: item.properties.y,
      distance: Number(distance.toFixed(1)),
    }));
  }

  public async getPinBySlug(
    slug: string
  ): Promise<PinDetailRecord & { coordinates: [number, number] }> {
    const cacheKey = CacheKeys.pinDetail(slug);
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
    const cacheKey = CacheKeys.catalogSummary();
    const cached = await this.cache.getJson<{
      categories: CategoryCountRecord[];
      regions: RegionCountRecord[];
      totalPins: number;
      pinsHash: string;
    }>(cacheKey);
    if (cached && cached.pinsHash) return cached;

    const base = await this.getCachedPublishedGeoJson();
    const categoryCounts = new Map<string, number>();
    const regionCounts = new Map<string, number>();
    for (const feature of base.features) {
      const p = feature.properties;
      categoryCounts.set(p.categorySlug, (categoryCounts.get(p.categorySlug) ?? 0) + 1);
      if (p.regionSlug) {
        regionCounts.set(p.regionSlug, (regionCounts.get(p.regionSlug) ?? 0) + 1);
      }
    }

    const categories = [...this.configProvider.getCategoriesConfig().categories]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((cat) => ({ slug: cat.slug, count: categoryCounts.get(cat.slug) ?? 0 }));
    const regions = [...this.configProvider.getRegionsConfig().regions]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((reg) => ({ slug: reg.slug, count: regionCounts.get(reg.slug) ?? 0 }));

    const result = {
      categories,
      regions,
      totalPins: base.totalCount,
      pinsHash: base.contentHash ?? String(base.totalCount),
    };
    await this.cache.setJson(cacheKey, result, PINS_CACHE_TTL_SECONDS);
    return result;
  }

  public async getNeighborhoodsGeoJson(): Promise<NeighborhoodGeoJsonCollectionDto> {
    const cacheKey = CacheKeys.neighborhoodsGeoJson();
    const cached =
      await this.cache.getJson<NeighborhoodGeoJsonCollectionDto>(cacheKey);
    if (cached) return cached;

    const base = await this.getCachedPublishedGeoJson();
    const mapCfg = this.configProvider.getMapConfig();
    const nCfg = this.configProvider.getNeighborhoodsConfig().neighborhoods;

    const REGION_TO_COUNTY_CODE: Record<string, string> = {
      "vice-city": "vice_dale",
      "vice-beach": "vice_dale",
      "grassrivers": "mariana",
      "leonida-keys": "mariana",
      "port-gellhorn": "kelly",
      "ambrosia": "leonard",
      "mount-kalaga": "lummox",
    };

    const bySlug = new Map(nCfg.map((n) => [n.slug, n]));
    const countySlugByCode = new Map(
      nCfg
        .filter((n) => n.isCounty || n.tier === "county")
        .map((n) => [n.countyCode, n.slug])
    );

    const directCounts = new Map<
      string,
      { totalPins: number; trackablePins: number }
    >();
    const cityRollups = new Map<
      string,
      { totalPins: number; trackablePins: number }
    >();
    const countyRollups = new Map<
      string,
      { totalPins: number; trackablePins: number }
    >();

    const addCount = (
      map: Map<string, { totalPins: number; trackablePins: number }>,
      key: string,
      isTrackable: boolean
    ) => {
      const prev = map.get(key) ?? { totalPins: 0, trackablePins: 0 };
      prev.totalPins += 1;
      if (isTrackable) prev.trackablePins += 1;
      map.set(key, prev);
    };

    for (const feat of base.features) {
      const isTrackable = Boolean(feat.properties.isTrackable);
      const nSlug = feat.properties.neighborhoodSlug;
      const nInfo = nSlug ? bySlug.get(nSlug) : undefined;

      if (nSlug && nInfo) {
        addCount(directCounts, nSlug, isTrackable);

        if (nInfo.parentCitySlug && nInfo.parentCitySlug !== nSlug) {
          addCount(cityRollups, nInfo.parentCitySlug, isTrackable);
        }

        const cSlug = countySlugByCode.get(nInfo.countyCode);
        if (cSlug && !nInfo.isCounty && nInfo.tier !== "county") {
          addCount(countyRollups, cSlug, isTrackable);
        }
      } else if (feat.properties.regionSlug) {
        const cCode = REGION_TO_COUNTY_CODE[feat.properties.regionSlug];
        const cSlug = cCode ? countySlugByCode.get(cCode) : undefined;
        if (cSlug) {
          addCount(countyRollups, cSlug, isTrackable);
        }
      }
    }

    const features: NeighborhoodGeoJsonFeatureDto[] = nCfg.map((n, index) => {
      const id = index + 1;
      const tier: "county" | "city" | "district" =
        n.tier ?? (n.isCounty ? "county" : "district");
      const direct = directCounts.get(n.slug) ?? {
        totalPins: 0,
        trackablePins: 0,
      };
      const rollup =
        tier === "county"
          ? countyRollups.get(n.slug)
          : tier === "city"
            ? cityRollups.get(n.slug)
            : undefined;
      const totalPins = direct.totalPins + (rollup?.totalPins ?? 0);
      const trackablePins = direct.trackablePins + (rollup?.trackablePins ?? 0);

      const center = CoordinateUtils.toPlanarIdentity(
        { x: n.centerX, y: n.centerY },
        mapCfg.bounds,
        mapCfg.planarExtent
      );
      const coordinates = n.rings.map((ring) => [
        ring.map(([rx, ry]) => {
          const p = CoordinateUtils.toPlanarIdentity(
            { x: rx, y: ry },
            mapCfg.bounds,
            mapCfg.planarExtent
          );
          return [p.lon, p.lat] as [number, number];
        }),
      ]);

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
          tier,
          parentCitySlug: n.parentCitySlug ?? null,
          parentCityNamePt: n.parentCityNamePt ?? null,
          centerCoordinates: [center.lon, center.lat],
          areaScore: n.areaScore,
          totalPins,
          trackablePins,
        },
      };
    });

    const collection: NeighborhoodGeoJsonCollectionDto = {
      type: "FeatureCollection",
      totalCount: features.length,
      features,
    };
    await this.cache.setJson(cacheKey, collection, 3600);
    return collection;
  }

  public async getPinRarityMap(): Promise<PinRarityMapDto> {
    const cacheKey = CacheKeys.pinsRarity();
    const cached = await this.cache.getJson<PinRarityMapDto>(cacheKey);
    if (cached) return cached;

    const stats = await this.pinRepo.getPinRarityStats();
    const totalPlayers = stats.totalUsersWithChecklist;
    const rarityByPinId: Record<number, number> = {};
    if (totalPlayers > 0) {
      for (const [pinIdStr, count] of Object.entries(stats.countsByPinId)) {
        const pinId = Number(pinIdStr);
        const pct = Math.min(100, Math.round((count / totalPlayers) * 1000) / 10);
        rarityByPinId[pinId] = pct;
      }
    }
    const result: PinRarityMapDto = { totalPlayers, rarityByPinId };
    await this.cache.setJson(cacheKey, result, 900);
    return result;
  }

  public async listAdminPins(
    filter?: AdminPinListFilter
  ): Promise<PaginatedResult<AdminPinRecord>> {
    return this.pinRepo.listAdminPins(filter);
  }

  public async createAdminPin(
    input: CreateAdminPinInput
  ): Promise<PinDetailRecord & { coordinates: [number, number] }> {
    const categories = this.configProvider.getCategoriesConfig().categories;
    if (!categories.some((c) => c.slug === input.categorySlug)) {
      throw new ValidationError(undefined, [
        { name: "categorySlug", reason: "Categoria informada não existe." },
      ]);
    }
    if (
      input.regionSlug &&
      !this.configProvider
        .getRegionsConfig()
        .regions.some((r) => r.slug === input.regionSlug)
    ) {
      throw new ValidationError(undefined, [
        { name: "regionSlug", reason: "Região informada não existe." },
      ]);
    }
    this.assertValidPinImages({
      screenshotUrl: input.screenshotUrl,
      gamePhotoUrl: input.gamePhotoUrl,
      realPhotoUrl: input.realPhotoUrl,
    });

    try {
      const created = await this.pinRepo.createPin(input);
      await this.invalidateAllPinCaches(created.slug);
      return this.attachPlanarCoords(created);
    } catch (err) {
      if (extractPgErrorCode(err) === "23505") {
        throw new ConflictError("pin.error.slug_taken");
      }
      throw err;
    }
  }

  public async updateAdminPin(
    id: number,
    input: UpdateAdminPinInput
  ): Promise<PinDetailRecord & { coordinates: [number, number] }> {
    if (
      input.categorySlug !== undefined &&
      !this.configProvider
        .getCategoriesConfig()
        .categories.some((c) => c.slug === input.categorySlug)
    ) {
      throw new ValidationError(undefined, [
        { name: "categorySlug", reason: "Categoria informada não existe." },
      ]);
    }
    if (
      input.regionSlug !== undefined &&
      input.regionSlug !== null &&
      !this.configProvider
        .getRegionsConfig()
        .regions.some((r) => r.slug === input.regionSlug)
    ) {
      throw new ValidationError(undefined, [
        { name: "regionSlug", reason: "Região informada não existe." },
      ]);
    }
    this.assertValidPinImages({
      screenshotUrl: input.screenshotUrl,
      gamePhotoUrl: input.gamePhotoUrl,
      realPhotoUrl: input.realPhotoUrl,
    });

    const updated = await this.pinRepo.updatePin(id, input);
    if (!updated) {
      throw new NotFoundError("map.pin.not_found");
    }
    await this.invalidateAllPinCaches(updated.slug);
    return this.attachPlanarCoords(updated);
  }

  public async archiveAdminPin(
    id: number,
    actorUserId?: number | null
  ): Promise<void> {
    const ok = await this.pinRepo.archivePin(id, actorUserId);
    if (!ok) {
      throw new NotFoundError("map.pin.not_found");
    }
    await this.invalidateAllPinCaches();
  }

  public async deleteAdminPinHard(id: number): Promise<void> {
    const ok = await this.pinRepo.deletePinHard(id);
    if (!ok) {
      throw new NotFoundError("map.pin.not_found");
    }
    await this.invalidateAllPinCaches();
  }

  public async optimizeRoute(input: {
    startX?: number;
    startY?: number;
    categorySlug?: string;
    regionSlug?: string;
    excludePinIds?: number[];
    maxStops?: number;
  }): Promise<StreetRouteResultDto> {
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
  }): Promise<StreetRouteResultDto> {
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
    } else if (!input.categorySlug && !input.regionSlug && excludeSet.size === 0 && this.l1SpatialGrid) {
      selectedFeatures = this.l1SpatialGrid
        .queryNearest({ x: startX, y: startY }, maxStops)
        .map((hit) => hit.item);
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
        .sort((a, b) => {
          const distDiff =
            CoordinateUtils.euclideanDistance(
              { x: startX, y: startY },
              { x: a.properties.x, y: a.properties.y }
            ) -
            CoordinateUtils.euclideanDistance(
              { x: startX, y: startY },
              { x: b.properties.x, y: b.properties.y }
            );
          return Math.abs(distDiff) > 1e-9 ? distDiff : a.id - b.id;
        })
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
      usedDirectFallback: planned.usedDirectFallback,
      stopsCount: stops.length,
      stops,
      lineCoordinates,
      nearbySuggestions,
    };
  }

  private assertValidPinImages(urls: {
    screenshotUrl?: string | null;
    gamePhotoUrl?: string | null;
    realPhotoUrl?: string | null;
  }): void {
    const fields: Array<keyof typeof urls> = [
      "screenshotUrl",
      "gamePhotoUrl",
      "realPhotoUrl",
    ];
    for (const field of fields) {
      const value = urls[field];
      if (
        value !== undefined &&
        value !== null &&
        value.trim().length > 0 &&
        !SafeUrlValidator.isSafeImageSource(value)
      ) {
        throw new ValidationError(undefined, [
          {
            name: field,
            reason: "Imagem deve ser URL HTTPS segura ou imagem PNG/JPEG/WEBP válida.",
          },
        ]);
      }
    }
  }

  private attachPlanarCoords(
    pin: PinDetailRecord
  ): PinDetailRecord & { coordinates: [number, number] } {
    const mapCfg = this.configProvider.getMapConfig();
    const planar = CoordinateUtils.toPlanarIdentity(
      { x: pin.x, y: pin.y },
      mapCfg.bounds,
      mapCfg.planarExtent
    );
    return {
      ...pin,
      coordinates: [planar.lon, planar.lat],
    };
  }

  private async invalidateAllPinCaches(slug?: string): Promise<void> {
    this.invalidatePublishedMemoryCache();
    await Promise.all([
      ...(slug ? [this.cache.del(CacheKeys.pinDetail(slug))] : []),
      this.cache.del(CacheKeys.pinsPublished()),
      this.cache.del(CacheKeys.catalogSummary()),
      this.cache.del(CacheKeys.neighborhoodsGeoJson()),
    ]);
  }

  private buildSpatialAndSearchIndexes(collection: GeoJsonPinCollection): void {
    const grid = new SpatialGridIndex<GeoJsonPinFeature>(512);
    const normMap = new Map<number, PreNormalizedTextEntry>();
    for (const feature of collection.features) {
      const p = feature.properties;
      grid.insertPoint(feature, p.x, p.y, feature.id);
      normMap.set(
        feature.id,
        preNormalizePinText({
          titlePt: p.titlePt,
          titleEn: p.titleEn,
          descriptionPt: p.descriptionPt,
          categoryNamePt: p.categoryNamePt,
          regionNamePt: p.regionNamePt,
        })
      );
    }
    this.l1SpatialGrid = grid;
    this.l1PreNormalized = normMap;
  }

  private async getCachedPublishedGeoJson(): Promise<GeoJsonPinCollection> {
    const now = Date.now();
    if (this.l1PublishedGeoJson && now < this.l1PublishedExpiresAt) {
      if (!this.l1SpatialGrid) {
        this.buildSpatialAndSearchIndexes(this.l1PublishedGeoJson);
      }
      return this.l1PublishedGeoJson;
    }

    if (this.inflightPublishedGeoJson) {
      return this.inflightPublishedGeoJson;
    }

    const promise = this.loadAndCachePublishedGeoJson().finally(() => {
      if (this.inflightPublishedGeoJson === promise) {
        this.inflightPublishedGeoJson = null;
      }
    });
    this.inflightPublishedGeoJson = promise;
    return promise;
  }

  private async loadAndCachePublishedGeoJson(): Promise<GeoJsonPinCollection> {
    const cacheKey = CacheKeys.pinsPublished();
    const cached = await this.cache.getJson<GeoJsonPinCollection>(cacheKey);
    if (cached) {
      this.l1PublishedGeoJson = cached;
      this.l1PublishedExpiresAt = Date.now() + PinService.L1_GEOJSON_TTL_MS;
      this.buildSpatialAndSearchIndexes(cached);
      return cached;
    }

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
          neighborhoodSlug: row.neighborhoodSlug ?? null,
          neighborhoodNamePt: row.neighborhoodNamePt ?? null,
          x: row.x,
          y: row.y,
          elevationHint: row.elevationHint,
          verified: row.verified,
          isTrackable: row.isTrackable ?? true,
          isMissable: row.isMissable ?? false,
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
    this.l1PublishedGeoJson = collection;
    this.l1PublishedExpiresAt = Date.now() + PinService.L1_GEOJSON_TTL_MS;
    this.buildSpatialAndSearchIndexes(collection);
    return collection;
  }
}
