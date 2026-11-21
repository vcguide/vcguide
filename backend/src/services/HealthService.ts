import type {
  HealthProbeResult,
  IHealthRepository,
} from "../domain/interfaces/index.js";

export interface HealthReport {
  status: "ok" | "degraded";
  service: string;
  timestamp: number;
  checks: {
    postgres: HealthProbeResult;
    redis: HealthProbeResult;
  };
}

export class HealthService {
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
