import { CacheKeys } from "../config/CacheKeys.js";
import { ConflictError, NotFoundError } from "../domain/errors/AppError.js";
import type {
  CheatCodeRecord,
  CreateCheatInput,
  ICacheService,
  ICheatRepository,
  ICheatService,
  UpdateCheatInput,
} from "../domain/interfaces/index.js";
import { extractPgErrorCode } from "../infrastructure/database/pgErrors.js";

const CHEATS_CACHE_TTL_SECONDS = 600;

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * POO service for public GTA 6 cheat codes with Redis cache & admin CRUD.
 */
export class CheatService implements ICheatService {
  private readonly cheatRepo: ICheatRepository;
  private readonly cache: ICacheService;

  constructor(cheatRepo: ICheatRepository, cache: ICacheService) {
    this.cheatRepo = cheatRepo;
    this.cache = cache;
  }

  public async listCheats(filters?: {
    category?: string;
    q?: string;
  }): Promise<CheatCodeRecord[]> {
    const cacheKey = CacheKeys.cheatsAll();
    let cheats = await this.cache.getJson<CheatCodeRecord[]>(cacheKey);

    if (!cheats) {
      cheats = await this.cheatRepo.listAll();
      await this.cache.setJson(cacheKey, cheats, CHEATS_CACHE_TTL_SECONDS);
    }

    const qNorm = filters?.q ? normalizeText(filters.q) : "";
    return cheats.filter((item) => {
      if (filters?.category && item.category !== filters.category) {
        return false;
      }
      if (qNorm) {
        const hay = normalizeText(
          `${item.titlePt} ${item.effectPt} ${item.codePc ?? ""} ${item.phoneNumber ?? ""}`
        );
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });
  }

  public async getCheatBySlug(slug: string): Promise<CheatCodeRecord> {
    const clean = slug.trim().toLowerCase();
    const cheat = await this.cheatRepo.findBySlug(clean);
    if (!cheat) {
      throw new NotFoundError("cheats.error.not_found");
    }
    return cheat;
  }

  public async createCheat(input: CreateCheatInput): Promise<CheatCodeRecord> {
    try {
      const created = await this.cheatRepo.createCheat({
        ...input,
        slug: input.slug.trim().toLowerCase(),
      });
      await this.cache.del(CacheKeys.cheatsAll());
      return created;
    } catch (err) {
      if (extractPgErrorCode(err) === "23505") {
        throw new ConflictError("cheats.error.slug_taken");
      }
      throw err;
    }
  }

  public async updateCheat(
    slug: string,
    input: UpdateCheatInput
  ): Promise<CheatCodeRecord> {
    const updated = await this.cheatRepo.updateCheat(
      slug.trim().toLowerCase(),
      input
    );
    if (!updated) {
      throw new NotFoundError("cheats.error.not_found");
    }
    await this.cache.del(CacheKeys.cheatsAll());
    return updated;
  }

  public async deleteCheat(slug: string): Promise<void> {
    const deleted = await this.cheatRepo.deleteCheat(slug.trim().toLowerCase());
    if (!deleted) {
      throw new NotFoundError("cheats.error.not_found");
    }
    await this.cache.del(CacheKeys.cheatsAll());
  }
}
