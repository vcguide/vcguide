import { createHash } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type {
  IConfigProvider,
  IMessageResponseBuilder,
  IPinService,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { isIfNoneMatchSatisfied } from "../helpers/httpCaching.js";
import {
  buildPaginationMeta,
  resolvePaginationBounds,
} from "../helpers/pagination.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const PinsQuerySchema = z.object({
  category: z.string().trim().max(120).optional(),
  region: z.string().trim().max(120).optional(),
  neighborhood: z.string().trim().max(140).optional(),
  trackable: z
    .enum(["true", "false", "1", "0"])
    .transform((v) => v === "true" || v === "1")
    .optional(),
  q: z.string().trim().max(160).optional(),
  bbox: z
    .string()
    .trim()
    .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?,-?\d+(\.\d+)?,-?\d+(\.\d+)?$/)
    .optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

export const PinSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(180),
});

export const NeighborhoodSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(140),
});

export const OptimizeRouteBodySchema = z.object({
  startX: z.number().finite().optional(),
  startY: z.number().finite().optional(),
  categorySlug: z.string().trim().max(120).optional(),
  regionSlug: z.string().trim().max(120).optional(),
  excludePinIds: z.array(z.number().int().positive()).max(5000).optional(),
  maxStops: z.number().int().min(1).max(60).optional(),
});

export const PlanStreetRouteBodySchema = z.object({
  pinIds: z.array(z.number().int().positive()).min(1).max(60).optional(),
  startX: z.number().finite().optional(),
  startY: z.number().finite().optional(),
  categorySlug: z.string().trim().max(120).optional(),
  regionSlug: z.string().trim().max(120).optional(),
  excludePinIds: z.array(z.number().int().positive()).max(5000).optional(),
  maxStops: z.number().int().min(1).max(60).optional(),
  optimizeOrder: z.boolean().optional(),
  corridorRadius: z.number().min(100).max(2000).optional(),
});

export class PublicMapController {
  private readonly pinService: IPinService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;
  private readonly configProvider?: IConfigProvider;

  constructor(
    pinService: IPinService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder,
    configProvider?: IConfigProvider
  ) {
    this.pinService = pinService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
    this.configProvider = configProvider;
  }

  public listPins = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      PinsQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );

    let bboxParsed:
      | { minX: number; minY: number; maxX: number; maxY: number }
      | undefined;

    if (query.bbox) {
      const [minX, minY, maxX, maxY] = query.bbox.split(",").map(Number);
      if (
        minX !== undefined &&
        minY !== undefined &&
        maxX !== undefined &&
        maxY !== undefined
      ) {
        bboxParsed = { minX, minY, maxX, maxY };
      }
    }

    const collection = await this.pinService.getPublishedPinsGeoJson({
      category: query.category,
      region: query.region,
      neighborhood: query.neighborhood,
      trackable: query.trackable,
      q: query.q,
      bbox: bboxParsed,
    });

    const paginationCfg = this.configProvider?.getAppConfig().pagination;
    const defaultPageSize = paginationCfg?.defaultPageSize ?? 50;
    const maxPageSize = paginationCfg?.maxPageSize ?? 250;

    const isPaginated = query.page !== undefined || query.limit !== undefined;
    let responseData: Record<string, unknown> = collection as unknown as Record<
      string,
      unknown
    >;

    if (isPaginated) {
      const { page, limit, offset } = resolvePaginationBounds(
        query.page,
        query.limit,
        defaultPageSize,
        maxPageSize
      );
      const sliced = collection.features.slice(offset, offset + limit);
      const totalItems = collection.features.length;
      responseData = {
        ...collection,
        features: sliced,
        pagination: buildPaginationMeta(page, limit, totalItems),
      };
    }

    const contentDigest =
      collection.contentHash ??
      `${collection.totalCount}:${collection.features.length}:${collection.features[0]?.id ?? 0}:${collection.features[collection.features.length - 1]?.id ?? 0}`;
    const etagHash = createHash("sha1")
      .update(
        `${contentDigest}:${lang}:${query.category ?? ""}:${query.region ?? ""}:${query.neighborhood ?? ""}:${query.trackable ?? ""}:${query.q ?? ""}:${query.bbox ?? ""}:${query.page ?? ""}:${query.limit ?? ""}`
      )
      .digest("hex")
      .slice(0, 16);
    const etag = `W/"pins-${etagHash}"`;
    reply
      .header("Cache-Control", "public, no-cache")
      .header("Vary", "Accept-Language, X-Language")
      .header("ETag", etag);

    if (isIfNoneMatchSatisfied(request.headers["if-none-match"], etag)) {
      return reply.code(304).send();
    }

    return reply.code(200).send(
      this.messages.build({
        code: "MAP_PINS_LIST",
        messageKey: "map.pins.loaded",
        lang,
        data: responseData,
      })
    );
  };

  public getPinBySlug = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      PinSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );

    const pin = await this.pinService.getPinBySlug(params.slug);
    return reply.code(200).send(
      this.messages.build({
        code: "MAP_PIN_DETAIL",
        messageKey: "map.pin.loaded",
        lang,
        data: { pin },
      })
    );
  };

  public getCatalogSummary = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const summary = await this.pinService.getCatalogSummary();
    return reply.code(200).send(
      this.messages.build({
        code: "MAP_CATALOG_SUMMARY",
        messageKey: "map.catalog.loaded",
        lang: resolveRequestLang(request, this.translator),
        data: summary,
      })
    );
  };

  public listNeighborhoods = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const data = await this.pinService.getNeighborhoodsGeoJson();
    return reply
      .header("Cache-Control", "public, max-age=300, stale-while-revalidate=600")
      .code(200)
      .send(
        this.messages.build({
          code: "MAP_NEIGHBORHOODS_LIST",
          messageKey: "map.neighborhoods.loaded",
          lang: resolveRequestLang(request, this.translator),
          data,
        })
      );
  };

  public listNeighborhoodPins = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      NeighborhoodSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const data = await this.pinService.getPublishedPinsGeoJson({
      neighborhood: params.slug,
    });
    return reply.code(200).send(
      this.messages.build({
        code: "MAP_NEIGHBORHOOD_PINS",
        messageKey: "map.pins.loaded",
        lang,
        data,
      })
    );
  };

  public getPinRarityMap = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const data = await this.pinService.getPinRarityMap();
    return reply
      .header("Cache-Control", "public, max-age=120, stale-while-revalidate=300")
      .code(200)
      .send(
        this.messages.build({
          code: "MAP_PIN_RARITY",
          messageKey: "map.rarity.loaded",
          lang: resolveRequestLang(request, this.translator),
          data,
        })
      );
  };

  public optimizeRoute = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      OptimizeRouteBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const result = await this.pinService.optimizeRoute(body);
    return reply.code(200).send(
      this.messages.build({
        code: "MAP_ROUTE_OPTIMIZED",
        messageKey: "map.route.optimized",
        lang,
        messageParams: { stopsCount: result.stopsCount },
        data: result,
      })
    );
  };

  public planStreetRoute = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      PlanStreetRouteBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const result = await this.pinService.planStreetRoute(body);
    const isOptimized = body.optimizeOrder !== false;
    return reply.code(200).send(
      this.messages.build({
        code: isOptimized ? "MAP_ROUTE_OPTIMIZED" : "MAP_STREET_ROUTE_PLANNED",
        messageKey: isOptimized ? "map.route.optimized" : "map.route.planned",
        lang,
        messageParams: { stopsCount: result.stopsCount },
        data: result,
      })
    );
  };
}
