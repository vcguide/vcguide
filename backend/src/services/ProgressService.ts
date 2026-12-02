import { randomUUID } from "node:crypto";
import { CacheKeys } from "../config/CacheKeys.js";
import type { ProgressConfig } from "../config/ConfigSchemas.js";
import { NotFoundError, ValidationError } from "../domain/errors/AppError.js";
import type {
  ICacheService,
  IChecklistRepository,
  IConfigProvider,
  IProgressRepository,
  IProgressService,
  IVehicleRepository,
  ProgressEntryInputDto,
  UserProgressBundleDto,
} from "../domain/interfaces/index.js";

const PROGRESS_CATALOG_TTL_SECONDS = 3600;
const USER_PROGRESS_TTL_SECONDS = 300;
const MAX_SAVE_SLOTS_PER_USER = 5;

export class ProgressService implements IProgressService {
  private readonly progressRepo: IProgressRepository;
  private readonly checklistRepo: IChecklistRepository;
  private readonly vehicleRepo: IVehicleRepository;
  private readonly configProvider: IConfigProvider;
  private readonly cache: ICacheService;

  constructor(
    progressRepo: IProgressRepository,
    checklistRepo: IChecklistRepository,
    vehicleRepo: IVehicleRepository,
    configProvider: IConfigProvider,
    cache: ICacheService
  ) {
    this.progressRepo = progressRepo;
    this.checklistRepo = checklistRepo;
    this.vehicleRepo = vehicleRepo;
    this.configProvider = configProvider;
    this.cache = cache;
  }

  public async getCatalog(): Promise<ProgressConfig> {
    const cacheKey = CacheKeys.progressCatalog();
    const cached = await this.cache.getJson<ProgressConfig>(cacheKey);
    if (cached) return cached;

    const catalog = this.configProvider.getProgressConfig();
    await this.cache.setJson(cacheKey, catalog, PROGRESS_CATALOG_TTL_SECONDS);
    return catalog;
  }

  public async listSaveSlots(
    userId: number
  ): Promise<UserProgressBundleDto["saveSlots"]> {
    await this.progressRepo.ensureDefaultSaveSlot(userId);
    return this.progressRepo.listSaveSlots(userId);
  }

  public async createSaveSlot(
    userId: number,
    input: { name: string; isPublic?: boolean }
  ): Promise<UserProgressBundleDto["activeSaveSlot"]> {
    const existing = await this.listSaveSlots(userId);
    if (existing.length >= MAX_SAVE_SLOTS_PER_USER) {
      throw new ValidationError(undefined, [
        {
          name: "name",
          reason: `Limite máximo de ${MAX_SAVE_SLOTS_PER_USER} slots de save atingido.`,
        },
      ]);
    }
    const shareSlug = `vcg-${userId}-${randomUUID().slice(0, 8)}`;
    const created = await this.progressRepo.createSaveSlot({
      userId,
      name: input.name.trim(),
      shareSlug,
      isPublic: input.isPublic ?? true,
    });
    await this.invalidateUserProgressCache(userId);
    return created;
  }

  public async updateSaveSlot(
    userId: number,
    slotId: number,
    input: { name?: string; isDefault?: boolean; isPublic?: boolean }
  ): Promise<UserProgressBundleDto["activeSaveSlot"]> {
    const updated = await this.progressRepo.updateSaveSlot(userId, slotId, {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
      ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
    });
    if (!updated) {
      throw new NotFoundError("progress.save.not_found");
    }
    await this.invalidateUserProgressCache(userId);
    return updated;
  }

  public async deleteSaveSlot(userId: number, slotId: number): Promise<void> {
    const slots = await this.listSaveSlots(userId);
    if (slots.length <= 1) {
      throw new ValidationError(undefined, [
        {
          name: "saveSlotId",
          reason: "Você precisa manter ao menos um slot de save ativo.",
        },
      ]);
    }
    const ok = await this.progressRepo.deleteSaveSlot(userId, slotId);
    if (!ok) {
      throw new NotFoundError("progress.save.not_found");
    }
    await this.invalidateUserProgressCache(userId);
  }

  public async getUserProgress(
    userId: number,
    saveSlotId?: number
  ): Promise<UserProgressBundleDto> {
    const saveSlots = await this.listSaveSlots(userId);
    const activeSaveSlot = saveSlotId
      ? saveSlots.find((s) => s.id === saveSlotId) ?? null
      : saveSlots.find((s) => s.isDefault) ?? saveSlots[0]!;

    if (!activeSaveSlot) {
      throw new NotFoundError("progress.save.not_found");
    }

    const cacheKey = CacheKeys.userProgress(userId, activeSaveSlot.id);
    const cached = await this.cache.getJson<UserProgressBundleDto>(cacheKey);
    if (cached) return cached;

    const [entries, foundPinIds, garageRows] = await Promise.all([
      this.progressRepo.listEntries(activeSaveSlot.id),
      this.checklistRepo.getFoundPinIds(userId),
      this.vehicleRepo.listUserGarage(userId),
    ]);

    const payload: UserProgressBundleDto = {
      activeSaveSlot,
      saveSlots,
      entries: entries.map((e) => ({
        domainType: e.domainType,
        itemSlug: e.itemSlug,
        completedCount: e.completedCount,
        completed: e.completed,
        metadata: e.metadata,
        updatedAt: e.updatedAt,
      })),
      checklistCount: foundPinIds.length,
      garageVehicleIds: garageRows.map((g) => g.vehicleId),
    };

    await this.cache.setJson(cacheKey, payload, USER_PROGRESS_TTL_SECONDS);
    return payload;
  }

  public async upsertEntry(
    userId: number,
    saveSlotId: number | undefined,
    entry: ProgressEntryInputDto
  ): Promise<UserProgressBundleDto> {
    const slot = await this.resolveTargetSlot(userId, saveSlotId);
    await this.progressRepo.upsertEntry({
      userId,
      saveSlotId: slot.id,
      domainType: entry.domainType,
      itemSlug: entry.itemSlug.trim(),
      completedCount: Math.max(0, Math.round(entry.completedCount)),
      completed: entry.completed,
      metadata: entry.metadata ?? {},
    });
    await this.invalidateUserProgressCache(userId);
    return this.getUserProgress(userId, slot.id);
  }

  public async syncProgress(
    userId: number,
    saveSlotId: number | undefined,
    entries: ProgressEntryInputDto[]
  ): Promise<UserProgressBundleDto> {
    const slot = await this.resolveTargetSlot(userId, saveSlotId);
    const sanitized = entries.slice(0, 1000).map((e) => ({
      domainType: e.domainType,
      itemSlug: e.itemSlug.trim(),
      completedCount: Math.max(0, Math.round(e.completedCount)),
      completed: Boolean(e.completed),
      metadata: e.metadata ?? {},
    }));
    await this.progressRepo.bulkMergeEntries(userId, slot.id, sanitized);
    await this.invalidateUserProgressCache(userId);
    return this.getUserProgress(userId, slot.id);
  }

  public async getSharedProgress(shareSlug: string): Promise<{
    ownerUsername: string;
    ownerDisplayName: string | null;
    saveSlot: UserProgressBundleDto["activeSaveSlot"];
    entries: UserProgressBundleDto["entries"];
  }> {
    const found = await this.progressRepo.findSaveSlotByShareSlug(shareSlug);
    if (!found) {
      throw new NotFoundError("progress.save.not_found");
    }
    const entries = await this.progressRepo.listEntries(found.slot.id);
    return {
      ownerUsername: found.ownerUsername,
      ownerDisplayName: found.ownerDisplayName,
      saveSlot: found.slot,
      entries: entries.map((e) => ({
        domainType: e.domainType,
        itemSlug: e.itemSlug,
        completedCount: e.completedCount,
        completed: e.completed,
        metadata: e.metadata,
        updatedAt: e.updatedAt,
      })),
    };
  }

  private async resolveTargetSlot(
    userId: number,
    saveSlotId?: number
  ): Promise<UserProgressBundleDto["activeSaveSlot"]> {
    if (saveSlotId !== undefined) {
      const slot = await this.progressRepo.findSaveSlotById(userId, saveSlotId);
      if (!slot) {
        throw new NotFoundError("progress.save.not_found");
      }
      return slot;
    }
    return this.progressRepo.ensureDefaultSaveSlot(userId);
  }

  private async invalidateUserProgressCache(userId: number): Promise<void> {
    await this.cache.deleteByPrefix(`gta6maps:user:${userId}:save:`);
  }
}
