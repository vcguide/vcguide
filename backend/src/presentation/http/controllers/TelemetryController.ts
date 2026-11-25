import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type {
  ITokenVerifier,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import type { GeoIpResolver } from "../../../services/GeoIpResolver.js";
import type { TelemetryService } from "../../../services/TelemetryService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

const TelemetryEventSchema = z.object({
  eventType: z.string().trim().min(2).max(64),
  categorySlug: z.string().trim().max(120).nullable().optional(),
  regionSlug: z.string().trim().max(120).nullable().optional(),
  pinSlug: z.string().trim().max(180).nullable().optional(),
  routeId: z.string().trim().max(64).nullable().optional(),
  durationMs: z.number().finite().min(0).max(86_400_000).nullable().optional(),
  x: z.number().finite().min(-16384).max(16384).nullable().optional(),
  y: z.number().finite().min(-16384).max(16384).nullable().optional(),
  language: z.string().trim().max(16).nullable().optional(),
  pagePath: z.string().trim().max(255).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  createdAt: z.number().int().positive().optional(),
});

const IngestTelemetryBodySchema = z.object({
  sessionKey: z.string().trim().min(4).max(64),
  events: z.array(TelemetryEventSchema).min(1).max(50),
});

export class TelemetryController {
  private readonly telemetryService: TelemetryService;
  private readonly geoIpResolver: GeoIpResolver;
  private readonly tokenVerifier: ITokenVerifier;
  private readonly translator: ITranslationService;
  private readonly messages: MessageResponseBuilder;

  constructor(
    telemetryService: TelemetryService,
    geoIpResolver: GeoIpResolver,
    tokenVerifier: ITokenVerifier,
    translator: ITranslationService
  ) {
    this.telemetryService = telemetryService;
    this.geoIpResolver = geoIpResolver;
    this.tokenVerifier = tokenVerifier;
    this.translator = translator;
    this.messages = new MessageResponseBuilder(translator);
  }

  public ingestEvents = async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = IngestTelemetryBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "body",
          reason: issue.message,
        }))
      );
    }

    const authUser = await this.tokenVerifier.verifyRequest(
      request.headers.authorization
    );
    const headerCountry =
      (request.headers["cf-ipcountry"] as string | undefined) ??
      (request.headers["x-geo-country"] as string | undefined);
    const headerCity =
      (request.headers["cf-ipcity"] as string | undefined) ??
      (request.headers["x-geo-city"] as string | undefined);
    const headerLat = Number(
      request.headers["cf-iplatitude"] ?? request.headers["x-geo-lat"]
    );
    const headerLon = Number(
      request.headers["cf-iplongitude"] ?? request.headers["x-geo-lon"]
    );

    const geo = headerCountry
      ? {
          countryCode: headerCountry.slice(0, 8).toUpperCase(),
          city: headerCity ? headerCity.slice(0, 100) : null,
          lat: Number.isFinite(headerLat) ? headerLat : null,
          lon: Number.isFinite(headerLon) ? headerLon : null,
        }
      : await this.geoIpResolver.resolve(request.ip);

    const result = await this.telemetryService.ingestEvents({
      sessionKey: parsed.data.sessionKey,
      userId: authUser?.id ?? null,
      countryCode: geo.countryCode,
      city: geo.city,
      geoLat: geo.lat,
      geoLon: geo.lon,
      userAgent: request.headers["user-agent"],
      events: parsed.data.events,
    });

    return reply.code(202).send(
      this.messages.build({
        code: "TELEMETRY_ACCEPTED",
        messageKey: "telemetry.accepted",
        lang: resolveRequestLang(request, this.translator),
        data: result,
      })
    );
  };
}
