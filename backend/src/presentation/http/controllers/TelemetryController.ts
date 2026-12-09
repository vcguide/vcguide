import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type {
  IGeoIpResolver,
  IMessageResponseBuilder,
  ITelemetryService,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import { extractClientIp } from "../../../services/GeoIpResolver.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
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

export const IngestTelemetryBodySchema = z.object({
  sessionKey: z.string().trim().min(4).max(64),
  events: z.array(TelemetryEventSchema).min(1).max(50),
});

export class TelemetryController {
  private readonly telemetryService: ITelemetryService;
  private readonly geoIpResolver: IGeoIpResolver;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;

  constructor(
    telemetryService: ITelemetryService,
    geoIpResolver: IGeoIpResolver,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder
  ) {
    this.telemetryService = telemetryService;
    this.geoIpResolver = geoIpResolver;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
  }

  public ingestEvents = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      IngestTelemetryBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const cfCountryRaw = request.headers["cf-ipcountry"] as string | undefined;
    const cfCountry =
      cfCountryRaw &&
      /^[A-Za-z]{2}$/.test(cfCountryRaw.trim()) &&
      !["XX", "T1"].includes(cfCountryRaw.trim().toUpperCase())
        ? cfCountryRaw.trim().toUpperCase()
        : null;
    const headerCity = request.headers["cf-ipcity"] as string | undefined;
    const headerLat = Number(request.headers["cf-iplatitude"]);
    const headerLon = Number(request.headers["cf-iplongitude"]);

    const clientIp = extractClientIp(request.headers, request.ip);
    const geo = cfCountry
      ? {
          countryCode: cfCountry,
          city: headerCity ? headerCity.slice(0, 100) : null,
          lat: Number.isFinite(headerLat) ? headerLat : null,
          lon: Number.isFinite(headerLon) ? headerLon : null,
        }
      : await this.geoIpResolver.resolve(clientIp);

    const result = await this.telemetryService.ingestEvents({
      sessionKey: body.sessionKey,
      userId: request.authUser?.id ?? null,
      countryCode: geo.countryCode,
      city: geo.city,
      geoLat: geo.lat,
      geoLon: geo.lon,
      userAgent: request.headers["user-agent"],
      events: body.events,
    });

    return reply.code(202).send(
      this.messages.build({
        code: "TELEMETRY_ACCEPTED",
        messageKey: "telemetry.accepted",
        lang,
        data: result,
      })
    );
  };
}
