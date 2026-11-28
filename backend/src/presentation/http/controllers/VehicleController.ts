import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type {
  IConfigProvider,
  IMessageResponseBuilder,
  ITranslationService,
  IVehicleService,
} from "../../../domain/interfaces/index.js";
import type { IdempotencyService } from "../../../infrastructure/http/IdempotencyService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import {
  buildPaginationMeta,
  resolvePaginationBounds,
} from "../helpers/pagination.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const VehicleSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(180),
});

export const VehiclePinSlugParamSchema = z.object({
  pinSlug: z.string().trim().min(1).max(180),
});

export const GarageVehicleIdParamSchema = z.object({
  vehicleId: z.coerce.number().int().positive(),
});

export const VehiclesQuerySchema = z.object({
  vehicleClass: z
    .enum([
      "super",
      "sports",
      "muscle",
      "suv",
      "motorcycle",
      "boat",
      "aircraft",
      "offroad",
      "compact",
    ])
    .optional(),
  method: z
    .enum([
      "street_steal",
      "dealership",
      "secret_spawn",
      "mission_reward",
      "rental",
    ])
    .optional(),
  keyCloner: z.enum(["true", "false"]).optional(),
  waink: z.enum(["true", "false"]).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const AddGarageBodySchema = z.object({
  nickname: z.string().trim().max(80).nullable().optional(),
});

export class VehicleController {
  private readonly vehicleService: IVehicleService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;
  private readonly configProvider?: IConfigProvider;
  private readonly idempotency?: IdempotencyService;

  constructor(
    vehicleService: IVehicleService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder,
    configProvider?: IConfigProvider,
    idempotency?: IdempotencyService
  ) {
    this.vehicleService = vehicleService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
    this.configProvider = configProvider;
    this.idempotency = idempotency;
  }

  public getConfig = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    return reply.code(200).send(
      this.messages.build({
        code: "VEHICLES_CONFIG",
        messageKey: "vehicle.config.loaded",
        lang,
        data: this.vehicleService.getVehiclesConfigMeta(),
      })
    );
  };

  public listVehicles = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      VehiclesQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );
    const maxPageSize =
      this.configProvider?.getAppConfig().pagination.maxPageSize ?? 100;
    const { page, limit, offset } = resolvePaginationBounds(
      query.page,
      query.limit,
      24,
      maxPageSize
    );

    const result = await this.vehicleService.listVehicles({
      vehicleClass: query.vehicleClass,
      acquisitionMethod: query.method,
      keyClonerRequired:
        query.keyCloner !== undefined ? query.keyCloner === "true" : undefined,
      wainkCompatible:
        query.waink !== undefined ? query.waink === "true" : undefined,
      q: query.q,
      limit,
      offset,
    });

    return reply.code(200).send(
      this.messages.build({
        code: "VEHICLES_LIST",
        messageKey: "vehicle.listed",
        lang,
        data: {
          vehicles: result.items,
          totalCount: result.total,
          pagination: buildPaginationMeta(page, limit, result.total),
        },
      })
    );
  };

  public getVehicleBySlug = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      VehicleSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const vehicle = await this.vehicleService.getVehicleBySlug(params.slug);
    return reply.code(200).send(
      this.messages.build({
        code: "VEHICLE_DETAIL",
        messageKey: "vehicle.detail",
        lang,
        data: { vehicle },
      })
    );
  };

  public listVehiclesByPin = async (
    request: FastifyRequest<{ Params: { pinSlug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      VehiclePinSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const vehicles = await this.vehicleService.listVehiclesByPinSlug(
      params.pinSlug
    );
    return reply.code(200).send(
      this.messages.build({
        code: "VEHICLES_BY_PIN",
        messageKey: "vehicle.listed",
        lang,
        data: {
          pinSlug: params.pinSlug,
          vehicles,
          totalCount: vehicles.length,
        },
      })
    );
  };

  public listGarage = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const entries = await this.vehicleService.listUserGarage(
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "GARAGE_LIST",
        messageKey: "vehicle.garage.listed",
        lang,
        data: {
          entries,
          vehicleIds: entries.map((e) => e.vehicleId),
          totalCount: entries.length,
        },
      })
    );
  };

  public addToGarage = async (
    request: FastifyRequest<{ Params: { vehicleId: string } }>,
    reply: FastifyReply
  ) => {
    const vehicleId = Number(request.params.vehicleId);
    if (!Number.isInteger(vehicleId) || vehicleId <= 0) {
      throw new ValidationError();
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      AddGarageBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const run = async () => {
      const entry = await this.vehicleService.addToGarage(
        request.authUser!.id,
        vehicleId,
        body.nickname ?? null
      );
      return {
        statusCode: 200,
        body: this.messages.build({
          code: "GARAGE_ADDED",
          messageKey: "vehicle.garage.added",
          lang,
          data: { entry },
        }),
      };
    };

    if (this.idempotency) {
      await this.idempotency.execute(
        request,
        reply,
        {
          scope: `garage_add:${vehicleId}`,
          actorKey: String(request.authUser!.id),
          payload: body,
        },
        run
      );
      return;
    }

    const out = await run();
    return reply.code(out.statusCode).send(out.body);
  };

  public removeFromGarage = async (
    request: FastifyRequest<{ Params: { vehicleId: string } }>,
    reply: FastifyReply
  ) => {
    const vehicleId = Number(request.params.vehicleId);
    if (!Number.isInteger(vehicleId) || vehicleId <= 0) {
      throw new ValidationError();
    }
    const lang = resolveRequestLang(request, this.translator);
    await this.vehicleService.removeFromGarage(request.authUser!.id, vehicleId);
    return reply.code(200).send(
      this.messages.build({
        code: "GARAGE_REMOVED",
        messageKey: "vehicle.garage.removed",
        lang,
        data: { removed: true, vehicleId },
      })
    );
  };
}
