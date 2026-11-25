import { createHash } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ITranslationService } from "../../../domain/interfaces/index.js";
import type { HealthService } from "../../../services/HealthService.js";
import type { PublicCatalogService } from "../../../services/PublicCatalogService.js";

export class PublicSystemController {
  private readonly healthService: HealthService;
  private readonly catalogService: PublicCatalogService;
  private readonly translator: ITranslationService;

  constructor(
    healthService: HealthService,
    catalogService: PublicCatalogService,
    translator: ITranslationService
  ) {
    this.healthService = healthService;
    this.catalogService = catalogService;
    this.translator = translator;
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
      languages: this.translator.getAvailableLanguages(),
      features: snapshot.app.features,
      timestamp: Date.now(),
    });
  };

  public getConfig = async (request: FastifyRequest, reply: FastifyReply) => {
    const snapshot = await this.catalogService.getConfigSnapshot();
    const etagHash = createHash("sha1")
      .update(JSON.stringify(snapshot))
      .digest("hex")
      .slice(0, 16);
    const etag = `W/"cfg-${etagHash}"`;
    reply
      .header("Cache-Control", "public, max-age=120, stale-while-revalidate=600")
      .header("ETag", etag);
    if (request.headers["if-none-match"] === etag) {
      return reply.code(304).send();
    }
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

  public listTranslations = async (
    _request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const snapshot = await this.catalogService.getConfigSnapshot();
    const languages = this.translator.getAvailableLanguages();
    return reply.code(200).send({
      defaultLanguage: snapshot.app.locale || "pt-BR",
      languages,
      timestamp: Date.now(),
    });
  };

  public getTranslationDictionary = async (
    request: FastifyRequest<{ Params: { lang: string } }>,
    reply: FastifyReply
  ) => {
    const resolved = this.translator.resolveLanguage(request.params.lang);
    const messages = this.translator.getDictionary(resolved);
    return reply.code(200).send({
      language: resolved,
      messages,
      timestamp: Date.now(),
    });
  };
}
