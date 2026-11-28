import { createHash } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type {
  IHealthService,
  IPublicCatalogService,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import { isIfNoneMatchSatisfied } from "../helpers/httpCaching.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const TranslationLangParamSchema = z.object({
  lang: z.string().trim().min(2).max(20),
});

export class PublicSystemController {
  private readonly healthService: IHealthService;
  private readonly catalogService: IPublicCatalogService;
  private readonly translator: ITranslationService;

  constructor(
    healthService: IHealthService,
    catalogService: IPublicCatalogService,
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
    if (isIfNoneMatchSatisfied(request.headers["if-none-match"], etag)) {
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

  public getCategories = async (_request: FastifyRequest, reply: FastifyReply) => {
    const snapshot = await this.catalogService.getConfigSnapshot();
    const categories = [...snapshot.categories.categories].sort(
      (a, b) => a.sortOrder - b.sortOrder
    );
    return reply.code(200).send({
      categories,
      totalCount: categories.length,
      timestamp: Date.now(),
    });
  };

  public getRegions = async (_request: FastifyRequest, reply: FastifyReply) => {
    const snapshot = await this.catalogService.getConfigSnapshot();
    const regions = [...snapshot.regions.regions].sort(
      (a, b) => a.sortOrder - b.sortOrder
    );
    return reply.code(200).send({
      regions,
      totalCount: regions.length,
      timestamp: Date.now(),
    });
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
    const reqLang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      TranslationLangParamSchema,
      request.params,
      this.translator,
      reqLang,
      "params"
    );
    const resolved = this.translator.resolveLanguage(params.lang);
    const messages = this.translator.getDictionary(resolved);
    return reply.code(200).send({
      language: resolved,
      messages,
      timestamp: Date.now(),
    });
  };
}
