import type {
  HealthReportDto,
  IHealthRepository,
  IHealthService,
} from "../domain/interfaces/index.js";

export type HealthReport = HealthReportDto;

export class HealthService implements IHealthService {
  private readonly healthRepository: IHealthRepository;

  constructor(healthRepository: IHealthRepository) {
    this.healthRepository = healthRepository;
  }

  public async getHealthReport(): Promise<HealthReport> {
    const checks = await this.healthRepository.checkDependencies();
    const allHealthy = checks.postgres.ok && checks.redis.ok;

    return {
      status: allHealthy ? "ok" : "degraded",
      service: "gta6maps-backend",
      timestamp: Date.now(),
      checks,
    };
  }
}
