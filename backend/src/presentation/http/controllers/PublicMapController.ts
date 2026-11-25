import { createHash } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type { ITranslationService } from "../../../domain/interfaces/index.js";
import type { PinService } from "../../../services/PinService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

const PinsQuerySchema = z.object({
  category: z.string().trim().max(120).optional(),
  region: z.string().trim().max(120).optional(),
  q: z.string().trim().max(160).optional(),
  bbox: z
    .string()
    .trim()
    .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?,-?\d+(\.\d+)?,-?\d+(\.\d+)?$/)
    .optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

const PinSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(180),
});

const UpdatePinMediaBodySchema = z.object({
  gamePhotoUrl: z.string().trim().max(4000000).nullable().optional(),
  realPhotoUrl: z.string().trim().max(4000000).nullable().optional(),
  screenshotUrl: z.string().trim().max(4000000).nullable().optional(),
});

const OptimizeRouteBodySchema = z.object({
  startX: z.number().finite().optional(),
  startY: z.number().finite().optional(),
  categorySlug: z.string().trim().max(120).optional(),
  regionSlug: z.string().trim().max(120).optional(),
  excludePinIds: z.array(z.number().int().positive()).max(5000).optional(),
  maxStops: z.number().int().min(1).max(60).optional(),
});

const PlanStreetRouteBodySchema = z.object({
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
  private readonly pinService: PinService;
  private readonly messages: MessageResponseBuilder;
  private readonly translator: ITranslationService;

  constructor(pinService: PinService, translator: ITranslationService) {
    this.pinService = pinService;
    this.translator = translator;
    this.messages = new MessageResponseBuilder(translator);
  }

  public listPins = async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = PinsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "query",
          reason: issue.message,
        }))
      );
    }

    let bboxParsed:
      | { minX: number; minY: number; maxX: number; maxY: number }
      | undefined;

    if (parsed.data.bbox) {
      const [minX, minY, maxX, maxY] = parsed.data.bbox.split(",").map(Number);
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
      category: parsed.data.category,
      region: parsed.data.region,
      q: parsed.data.q,
      bbox: bboxParsed,
    });

    const isPaginated =
      parsed.data.page !== undefined || parsed.data.limit !== undefined;
    let responseData: Record<string, unknown> = collection as unknown as Record<
      string,
      unknown
    >;

    if (isPaginated) {
      const page = parsed.data.page ?? 1;
      const limit = parsed.data.limit ?? 50;
      const start = (page - 1) * limit;
      const sliced = collection.features.slice(start, start + limit);
      const totalItems = collection.features.length;
      const totalPages = Math.max(1, Math.ceil(totalItems / limit));
      responseData = {
        ...collection,
        features: sliced,
        pagination: {
          page,
          limit,
          totalItems,
          totalPages,
          hasNext: page < totalPages,
        },
      };
    }

    const lang = resolveRequestLang(request, this.translator);
    const contentDigest =
      collection.contentHash ??
      `${collection.totalCount}:${collection.features.length}:${collection.features[0]?.id ?? 0}:${collection.features[collection.features.length - 1]?.id ?? 0}`;
    const etagHash = createHash("sha1")
      .update(
        `${contentDigest}:${lang}:${parsed.data.category ?? ""}:${parsed.data.region ?? ""}:${parsed.data.q ?? ""}:${parsed.data.bbox ?? ""}:${parsed.data.page ?? ""}:${parsed.data.limit ?? ""}`
      )
      .digest("hex")
      .slice(0, 16);
    const etag = `W/"pins-${etagHash}"`;
    reply
      .header("Cache-Control", "public, no-cache")
      .header("Vary", "Accept-Language, X-Language")
      .header("ETag", etag);

    if (request.headers["if-none-match"] === etag) {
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
    const parsed = PinSlugParamSchema.safeParse(request.params);
    if (!parsed.success) {
      throw new ValidationError();
    }

    const pin = await this.pinService.getPinBySlug(parsed.data.slug);
    return reply.code(200).send(
      this.messages.build({
        code: "MAP_PIN_DETAIL",
        messageKey: "map.pin.loaded",
        lang: this.resolveLang(request),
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
        lang: this.resolveLang(request),
        data: summary,
      })
    );
  };

  public updatePinMedia = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const parsedParams = PinSlugParamSchema.safeParse(request.params);
    const parsedBody = UpdatePinMediaBodySchema.safeParse(request.body ?? {});
    if (!parsedParams.success || !parsedBody.success) {
      throw new ValidationError();
    }

    const pin = await this.pinService.updatePinMedia({
      slug: parsedParams.data.slug,
      gamePhotoUrl: parsedBody.data.gamePhotoUrl,
      realPhotoUrl: parsedBody.data.realPhotoUrl,
      screenshotUrl: parsedBody.data.screenshotUrl,
      updatedByUserId: request.authUser?.id ?? null,
    });

    return reply.code(200).send(
      this.messages.build({
        code: "MAP_PIN_MEDIA_UPDATED",
        messageKey: "map.pin.loaded",
        lang: this.resolveLang(request),
        data: { pin },
      })
    );
  };

  public optimizeRoute = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const parsed = OptimizeRouteBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "body",
          reason: issue.message,
        }))
      );
    }

    const result = await this.pinService.optimizeRoute(parsed.data);
    return reply.code(200).send(
      this.messages.build({
        code: "MAP_ROUTE_OPTIMIZED",
        messageKey: "map.route.optimized",
        lang: this.resolveLang(request),
        messageParams: { stopsCount: result.stopsCount },
        data: result,
      })
    );
  };

  public planStreetRoute = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const parsed = PlanStreetRouteBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "body",
          reason: issue.message,
        }))
      );
    }

    const result = await this.pinService.planStreetRoute(parsed.data);
    return reply.code(200).send(
      this.messages.build({
        code: "MAP_STREET_ROUTE_PLANNED",
        messageKey: "map.route.optimized",
        lang: this.resolveLang(request),
        messageParams: { stopsCount: result.stopsCount },
        data: result,
      })
    );
  };

  private resolveLang(request: FastifyRequest): string {
    return resolveRequestLang(request, this.translator);
  }
}
