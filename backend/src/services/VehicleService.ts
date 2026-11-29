import { createHash, randomUUID } from "node:crypto";
import { CacheKeys } from "../config/CacheKeys.js";
import type { VehiclesMetaSnapshot } from "../config/ConfigSchemas.js";
import {
  canAutoApproveCatalogSubmission,
  slugifyCatalogTitle,
} from "../domain/algorithms/CatalogDomainUtils.js";
import { SafeUrlValidator } from "../domain/algorithms/SafeUrlValidator.js";
import {
  NotFoundError,
  RateLimitError,
  ValidationError,
} from "../domain/errors/AppError.js";
import type {
  AuthenticatedUser,
  GarageEntryRecord,
  ICacheService,
  IConfigProvider,
  IPinRepository,
  IVehicleRepository,
  IVehicleService,
  PaginatedResult,
  VehicleListQuery,
  VehicleRecord,
} from "../domain/interfaces/index.js";

function hashQuery(query: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(query))
    .digest("hex")
    .slice(0, 16);
}

/**
 * Application service for Leonida vehicles, spawn pins, WAiNK / Key Cloner metadata,
 * and authenticated player garage tracking.
 */
export class VehicleService implements IVehicleService {
  private readonly vehicleRepo: IVehicleRepository;
  private readonly pinRepo: IPinRepository;
  private readonly configProvider: IConfigProvider;
  private readonly cache: ICacheService;

  constructor(
    vehicleRepo: IVehicleRepository,
    pinRepo: IPinRepository,
    configProvider: IConfigProvider,
    cache: ICacheService
  ) {
    this.vehicleRepo = vehicleRepo;
    this.pinRepo = pinRepo;
    this.configProvider = configProvider;
    this.cache = cache;
  }

  public getVehiclesConfigMeta(): VehiclesMetaSnapshot {
    return this.configProvider.getSnapshot().vehiclesMeta;
  }

  public async listVehicles(
    query: VehicleListQuery
  ): Promise<PaginatedResult<VehicleRecord>> {
    const cacheKey = CacheKeys.vehiclesCatalog(hashQuery(query));
    const cached = await this.cache.getJson<PaginatedResult<VehicleRecord>>(cacheKey);
    if (cached) return cached;

    const result = await this.vehicleRepo.listVehicles(query);
    await this.cache.setJson(cacheKey, result, 180);
    return result;
  }

  public async getVehicleBySlug(slug: string): Promise<VehicleRecord> {
    const cacheKey = CacheKeys.vehicleDetail(slug);
    const cached = await this.cache.getJson<VehicleRecord>(cacheKey);
    if (cached) return cached;

    const vehicle = await this.vehicleRepo.findVehicleBySlug(slug);
    if (!vehicle) {
      throw new NotFoundError("vehicle.error.not_found");
    }

    await this.cache.setJson(cacheKey, vehicle, 300);
    return vehicle;
  }

  public async listVehiclesByPinSlug(pinSlug: string): Promise<VehicleRecord[]> {
    const pinId = await this.pinRepo.findPublishedIdBySlug(pinSlug);
    if (!pinId) {
      throw new NotFoundError("map.pin.not_found");
    }

    const cacheKey = `${CacheKeys.prefixes.vehicles}pin:${pinSlug}`;
    const cached = await this.cache.getJson<VehicleRecord[]>(cacheKey);
    if (cached) return cached;

    const result = await this.vehicleRepo.listVehiclesByPinId(pinId);
    await this.cache.setJson(cacheKey, result, 180);
    return result;
  }

  public async submitVehicle(input: {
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
    locations: Array<{
      pinSlug: string;
      spawnType: string;
      conditionPt?: string | null;
      conditionEn?: string | null;
    }>;
    actor: AuthenticatedUser;
  }): Promise<VehicleRecord> {
    const rate = await this.cache.checkRateLimit(
      "vehicle_submit",
      String(input.actor.id),
      10,
      3600
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    if (input.imageUrl && !SafeUrlValidator.isSafeImageSource(input.imageUrl)) {
      throw new ValidationError("vehicle.error.invalid_image_url");
    }

    let recommendedModShopPinId: number | null = null;
    if (input.recommendedModShopPinSlug) {
      const modShopId = await this.pinRepo.findPublishedIdBySlug(
        input.recommendedModShopPinSlug
      );
      if (!modShopId) {
        throw new NotFoundError("map.pin.not_found");
      }
      recommendedModShopPinId = modShopId;
    }

    const seenPinIds = new Set<number>();
    const resolvedLocations: Array<{
      pinId: number;
      spawnType: string;
      conditionPt?: string | null;
      conditionEn?: string | null;
    }> = [];
    for (const loc of input.locations) {
      const pinId = await this.pinRepo.findPublishedIdBySlug(loc.pinSlug);
      if (!pinId) {
        throw new NotFoundError("map.pin.not_found");
      }
      if (seenPinIds.has(pinId)) continue;
      seenPinIds.add(pinId);
      resolvedLocations.push({
        pinId,
        spawnType: loc.spawnType,
        conditionPt: loc.conditionPt?.trim() ?? null,
        conditionEn: loc.conditionEn?.trim() ?? null,
      });
    }

    const autoApproved = canAutoApproveCatalogSubmission(
      input.actor.permissions,
      "vehicles:moderate"
    );
    const slug = slugifyCatalogTitle(
      `${input.manufacturer} ${input.modelName}`,
      randomUUID().slice(0, 6)
    );

    const created = await this.vehicleRepo.createVehicle({
      slug,
      manufacturer: input.manufacturer.trim(),
      modelName: input.modelName.trim(),
      vehicleClass: input.vehicleClass,
      acquisitionMethod: input.acquisitionMethod,
      priceUsd:
        input.priceUsd !== undefined && input.priceUsd !== null
          ? Math.max(0, Math.round(input.priceUsd))
          : null,
      topSpeedMph:
        input.topSpeedMph !== undefined && input.topSpeedMph !== null
          ? Math.max(0, Math.round(input.topSpeedMph))
          : null,
      accelerationScore: input.accelerationScore ?? null,
      handlingScore: input.handlingScore ?? null,
      keyClonerRequired: input.keyClonerRequired,
      wainkCompatible: input.wainkCompatible,
      recommendedModShopPinId,
      imageUrl: input.imageUrl?.trim() ?? null,
      descriptionPt: input.descriptionPt.trim(),
      descriptionEn: input.descriptionEn?.trim() ?? null,
      authorUserId: input.actor.id,
      verified: autoApproved,
      status: autoApproved ? "approved" : "pending",
      locations: resolvedLocations,
    });

    if (autoApproved) {
      await this.cache.deleteByPrefix(CacheKeys.prefixes.vehicles);
    }
    return created;
  }

  public async listVehiclesForModeration(
    status: "pending" | "approved" | "rejected" = "pending"
  ): Promise<VehicleRecord[]> {
    return this.vehicleRepo.listVehiclesByStatus(status);
  }

  public async reviewVehicle(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<VehicleRecord> {
    const updated = await this.vehicleRepo.reviewVehicle(id, decision);
    if (!updated) {
      throw new NotFoundError("vehicle.error.not_found");
    }
    await this.cache.deleteByPrefix(CacheKeys.prefixes.vehicles);
    return updated;
  }

  public async listUserGarage(userId: number): Promise<GarageEntryRecord[]> {
    return this.vehicleRepo.listUserGarage(userId);
  }

  public async addToGarage(
    userId: number,
    vehicleId: number,
    nickname?: string | null
  ): Promise<GarageEntryRecord> {
    const exists = await this.vehicleRepo.existsVehicleById(vehicleId);
    if (!exists) {
      throw new NotFoundError("vehicle.error.not_found");
    }
    return this.vehicleRepo.addToGarage(
      userId,
      vehicleId,
      nickname?.trim() ?? null
    );
  }

  public async removeFromGarage(userId: number, vehicleId: number): Promise<void> {
    const exists = await this.vehicleRepo.existsVehicleById(vehicleId);
    if (!exists) {
      throw new NotFoundError("vehicle.error.not_found");
    }
    await this.vehicleRepo.removeFromGarage(userId, vehicleId);
  }
}
