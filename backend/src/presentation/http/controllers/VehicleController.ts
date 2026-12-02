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

export const SubmitVehicleBodySchema = z.object({
  manufacturer: z.string().trim().min(2).max(100),
  modelName: z.string().trim().min(2).max(160),
  vehicleClass: z.enum([
    "super",
    "sports",
    "muscle",
    "suv",
    "motorcycle",
    "boat",
    "aircraft",
    "offroad",
    "compact",
  ]),
  acquisitionMethod: z
    .enum([
      "street_steal",
      "dealership",
      "secret_spawn",
      "mission_reward",
      "rental",
    ])
    .default("street_steal"),
  priceUsd: z.coerce.number().int().min(0).max(50_000_000).nullable().optional(),
  topSpeedMph: z.coerce.number().int().min(10).max(400).nullable().optional(),
  accelerationScore: z.coerce.number().int().min(1).max(100).nullable().optional(),
  handlingScore: z.coerce.number().int().min(1).max(100).nullable().optional(),
  keyClonerRequired: z.boolean().default(false),
  wainkCompatible: z.boolean().default(false),
  recommendedModShopPinSlug: z.string().trim().max(180).nullable().optional(),
  imageUrl: z.string().trim().max(1_800_000).nullable().optional(),
  imageUrls: z.array(z.string().trim().max(1_800_000)).max(5).optional(),
  videoUrl: z.string().trim().max(500).nullable().optional(),
  descriptionPt: z.string().trim().min(10).max(800),
  descriptionEn: z.string().trim().max(800).nullable().optional(),
  locations: z
    .array(
      z.object({
        pinSlug: z.string().trim().min(1).max(180),
        spawnType: z
          .enum(["fixed", "random_traffic", "dealership", "mission", "mod_shop"])
          .default("fixed"),
        conditionPt: z.string().trim().max(240).nullable().optional(),
        conditionEn: z.string().trim().max(240).nullable().optional(),
      })
    )
    .min(1)
    .max(10),
});

export const ModerationVehicleQuerySchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

export const VehicleModerationIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const ReviewVehicleBodySchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

export const UpdateAdminVehicleBodySchema = z.object({
  manufacturer: z.string().trim().min(2).max(100).optional(),
  modelName: z.string().trim().min(2).max(160).optional(),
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
  acquisitionMethod: z
    .enum(["street_steal", "dealership", "secret_spawn", "mission_reward", "rental"])
    .optional(),
  priceUsd: z.coerce.number().int().min(0).max(50_000_000).nullable().optional(),
  topSpeedMph: z.coerce.number().int().min(10).max(400).nullable().optional(),
  accelerationScore: z.coerce.number().int().min(1).max(100).nullable().optional(),
  handlingScore: z.coerce.number().int().min(1).max(100).nullable().optional(),
  keyClonerRequired: z.boolean().optional(),
  wainkCompatible: z.boolean().optional(),
  imageUrl: z.string().trim().max(1_800_000).nullable().optional(),
  imageUrls: z.array(z.string().trim().max(1_800_000)).max(5).optional(),
  videoUrl: z.string().trim().max(500).nullable().optional(),
  descriptionPt: z.string().trim().min(4).max(1500).optional(),
  descriptionEn: z.string().trim().max(1500).nullable().optional(),
  verified: z.boolean().optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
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
    const userId = request.authUser!.id;
    const [entries, garageVehicles, likedVehicles] = await Promise.all([
      this.vehicleService.listUserGarage(userId),
      this.vehicleService.listUserGarageVehicles(userId),
      this.vehicleService.listUserLikedVehicles(userId),
    ]);
    return reply.code(200).send(
      this.messages.build({
        code: "GARAGE_LIST",
        messageKey: "vehicle.garage.listed",
        lang,
        data: {
          entries,
          vehicleIds: entries.map((e) => e.vehicleId),
          totalCount: entries.length,
          garageVehicles,
          likedVehicles,
          likedVehicleIds: likedVehicles.map((v) => v.id),
          likedVehicleSlugs: likedVehicles.map((v) => v.slug),
        },
      })
    );
  };

  public toggleVote = async (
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
    const result = await this.vehicleService.toggleVote(
      params.slug,
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "VEHICLE_VOTED",
        messageKey: "vehicle.voted",
        lang,
        data: result,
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

  public submitVehicle = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      SubmitVehicleBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const run = async () => {
      const vehicle = await this.vehicleService.submitVehicle({
        manufacturer: body.manufacturer,
        modelName: body.modelName,
        vehicleClass: body.vehicleClass,
        acquisitionMethod: body.acquisitionMethod,
        priceUsd: body.priceUsd ?? null,
        topSpeedMph: body.topSpeedMph ?? null,
        accelerationScore: body.accelerationScore ?? null,
        handlingScore: body.handlingScore ?? null,
        keyClonerRequired: body.keyClonerRequired,
        wainkCompatible: body.wainkCompatible,
        recommendedModShopPinSlug: body.recommendedModShopPinSlug ?? null,
        imageUrl: body.imageUrl ?? null,
        imageUrls: body.imageUrls,
        videoUrl: body.videoUrl ?? null,
        descriptionPt: body.descriptionPt,
        descriptionEn: body.descriptionEn ?? null,
        locations: body.locations,
        actor: request.authUser!,
      });

      return {
        statusCode: 201,
        location: `/v1/public/vehicles/${encodeURIComponent(vehicle.slug)}`,
        body: this.messages.build({
          code: "VEHICLE_CREATED",
          messageKey: "vehicle.created",
          lang,
          data: { vehicle },
        }),
      };
    };

    if (this.idempotency) {
      await this.idempotency.execute(
        request,
        reply,
        {
          scope: "vehicle_submit",
          actorKey: String(request.authUser!.id),
          payload: body,
        },
        run
      );
      return;
    }

    const out = await run();
    return reply.code(out.statusCode).header("Location", out.location).send(out.body);
  };

  public listModerationVehicles = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      ModerationVehicleQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );
    const vehicles = await this.vehicleService.listVehiclesForModeration(
      query.status ?? "pending"
    );
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_VEHICLES_LIST",
        messageKey: "vehicle.listed",
        lang,
        data: { vehicles, totalCount: vehicles.length },
      })
    );
  };

  public reviewVehicle = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      VehicleModerationIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      ReviewVehicleBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const vehicle = await this.vehicleService.reviewVehicle(
      params.id,
      body.decision
    );
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_VEHICLE_REVIEWED",
        messageKey: "vehicle.reviewed",
        lang,
        data: { vehicle },
      })
    );
  };

  public updateAdminVehicle = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      VehicleModerationIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      UpdateAdminVehicleBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    if (Object.keys(body).length === 0) {
      throw new ValidationError(undefined, [
        { name: "body", reason: "Informe ao menos um campo para atualizar." },
      ]);
    }
    const vehicle = await this.vehicleService.updateAdminVehicle(params.id, body);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_VEHICLE_UPDATED",
        messageKey: "admin.catalog.updated",
        lang,
        data: { vehicle },
      })
    );
  };

  public deleteAdminVehicle = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      VehicleModerationIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    await this.vehicleService.deleteAdminVehicle(params.id);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_VEHICLE_DELETED",
        messageKey: "admin.catalog.deleted",
        lang,
        data: { deleted: true, id: params.id },
      })
    );
  };
}
