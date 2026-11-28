import { createHash } from "node:crypto";
import { CacheKeys } from "../config/CacheKeys.js";
import type { VehiclesMetaSnapshot } from "../config/ConfigSchemas.js";
import { NotFoundError } from "../domain/errors/AppError.js";
import type {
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
