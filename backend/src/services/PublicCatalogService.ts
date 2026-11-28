import type {
  AssetsConfig,
  EnumsConfig,
  PublicConfigSnapshot,
} from "../config/ConfigSchemas.js";
import type {
  ICacheService,
  IConfigProvider,
  IPublicCatalogService,
} from "../domain/interfaces/index.js";

/**
 * Serves dynamic JSON configuration, ENUM contracts, and extensible asset catalogs
 * directly from in-memory `IConfigProvider` (already Zod-validated in RAM, avoiding Redis round-trips).
 */
export class PublicCatalogService implements IPublicCatalogService {
  private readonly configProvider: IConfigProvider;

  constructor(configProvider: IConfigProvider, _cache?: ICacheService) {
    this.configProvider = configProvider;
    void _cache;
  }

  public async getConfigSnapshot(): Promise<PublicConfigSnapshot> {
    return this.configProvider.getSnapshot();
  }

  public async getEnums(): Promise<EnumsConfig> {
    return this.configProvider.getEnumsConfig();
  }

  public async getAssets(): Promise<AssetsConfig> {
    return this.configProvider.getAssetsConfig();
  }
}
