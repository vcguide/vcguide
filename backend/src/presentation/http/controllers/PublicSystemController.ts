import type { FastifyReply, FastifyRequest } from "fastify";
import type { HealthService } from "../../../services/HealthService.js";
import type { PublicCatalogService } from "../../../services/PublicCatalogService.js";

export class PublicSystemController {
  private readonly healthService: HealthService;
  private readonly catalogService: PublicCatalogService;

  constructor(healthService: HealthService, catalogService: PublicCatalogService) {
    this.healthService = healthService;
    this.catalogService = catalogService;
  }

  public getHealth = async (
    request: FastifyRequest<{ Querystring: { strict?: string } }>,
    reply: FastifyReply
  ) => {
    const report = await this.healthService.getHealthReport();
    const strict = request.query.strict === "1";
    const statusCode = strict && report.status !== "ok" ? 503 : 200;

    return reply
      .code(statusCode)
      .header("Cache-Control", "no-store")
      .send(report);
  };

  public getStatus = async (_request: FastifyRequest, reply: FastifyReply) => {
    const snapshot = await this.catalogService.getConfigSnapshot();
    return reply.code(200).send({
      status: "ok",
      service: "gta6maps-backend",
      brand: snapshot.app.brand.name,
      version: snapshot.app.version,
      locale: snapshot.app.locale,
      features: snapshot.app.features,
      timestamp: Date.now(),
    });
  };

  public getConfig = async (_request: FastifyRequest, reply: FastifyReply) => {
    const snapshot = await this.catalogService.getConfigSnapshot();
    return reply.code(200).send(snapshot);
  };

  public getEnums = async (_request: FastifyRequest, reply: FastifyReply) => {
    const enums = await this.catalogService.getEnums();
    return reply.code(200).send(enums);
  };

  public getAssets = async (_request: FastifyRequest, reply: FastifyReply) => {
    const assets = await this.catalogService.getAssets();
    return reply.code(200).send(assets);
  };
}
