import type {
  HealthProbeResult,
  ICacheService,
  IDatabaseClient,
  IHealthRepository,
} from "../domain/interfaces/index.js";

/**
 * Isolates dependency connectivity probes from business services and HTTP controllers.
 */
export class HealthRepository implements IHealthRepository {
  private readonly database: IDatabaseClient;
  private readonly cache: ICacheService;

  constructor(database: IDatabaseClient, cache: ICacheService) {
    this.database = database;
    this.cache = cache;
  }

  public async checkDependencies(): Promise<{
    postgres: HealthProbeResult;
    redis: HealthProbeResult;
  }> {
    const [postgres, redis] = await Promise.all([
      this.database.ping(),
      this.cache.ping(),
    ]);
    return { postgres, redis };
  }
}
