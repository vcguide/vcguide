import type {
  AssetsConfig,
  EnumsConfig,
  PublicConfigSnapshot,
} from "../config/ConfigSchemas.js";
import type { ICacheService, IConfigProvider } from "../domain/interfaces/index.js";

const PUBLIC_CACHE_TTL_SECONDS = 3600;

/**
 * Serves dynamic JSON configuration, ENUM contracts, and extensible asset catalogs
 * through Redis cache with non-blocking fallback to `IConfigProvider`.
 */
export class PublicCatalogService {
  private readonly configProvider: IConfigProvider;
  private readonly cache: ICacheService;

  constructor(configProvider: IConfigProvider, cache: ICacheService) {
    this.configProvider = configProvider;
    this.cache = cache;
  }

  public async getConfigSnapshot(): Promise<PublicConfigSnapshot> {
    const cacheKey = this.cache.key("public", "config");
    const cached = await this.cache.getJson<PublicConfigSnapshot>(cacheKey);
    if (cached) return cached;

    const snapshot = this.configProvider.getSnapshot();
    await this.cache.setJson(cacheKey, snapshot, PUBLIC_CACHE_TTL_SECONDS);
    return snapshot;
  }

  public async getEnums(): Promise<EnumsConfig> {
    const cacheKey = this.cache.key("public", "enums");
    const cached = await this.cache.getJson<EnumsConfig>(cacheKey);
    if (cached) return cached;

    const enums = this.configProvider.getEnumsConfig();
    await this.cache.setJson(cacheKey, enums, PUBLIC_CACHE_TTL_SECONDS);
    return enums;
  }

  public async getAssets(): Promise<AssetsConfig> {
    const cacheKey = this.cache.key("public", "assets");
    const cached = await this.cache.getJson<AssetsConfig>(cacheKey);
    if (cached) return cached;

    const assets = this.configProvider.getAssetsConfig();
    await this.cache.setJson(cacheKey, assets, PUBLIC_CACHE_TTL_SECONDS);
    return assets;
  }
}
