import type {
  CheatCodeRecord,
  ICacheService,
  ICheatRepository,
} from "../domain/interfaces/index.js";

const CHEATS_CACHE_TTL_SECONDS = 600;

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * POO service for public GTA 6 cheat codes with Redis cache.
 */
export class CheatService {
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
    const cacheKey = this.cache.key("cheats", "all", "v2");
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
}
