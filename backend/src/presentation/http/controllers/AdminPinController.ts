import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type {
  IMessageResponseBuilder,
  IPinService,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import {
  buildPaginationMeta,
  resolvePaginationBounds,
} from "../helpers/pagination.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const AdminPinsQuerySchema = z.object({
  status: z.enum(["ALL", "published", "pending", "archived"]).optional(),
  category: z.string().trim().max(120).optional(),
  region: z.string().trim().max(120).optional(),
  q: z.string().trim().max(160).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const AdminPinIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const CreateAdminPinBodySchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/)
    .min(2)
    .max(160)
    .optional(),
  titlePt: z.string().trim().min(2).max(160),
  titleEn: z.string().trim().max(160).nullable().optional(),
  descriptionPt: z.string().trim().max(2000).nullable().optional(),
  howToReachPt: z.string().trim().max(2000).nullable().optional(),
  floridaRefPt: z.string().trim().max(1000).nullable().optional(),
  categorySlug: z.string().trim().min(2).max(120),
  regionSlug: z.string().trim().max(120).nullable().optional(),
  x: z.number().finite().min(-16384).max(16384),
  y: z.number().finite().min(-16384).max(16384),
  elevationHint: z.string().trim().max(32).optional(),
  status: z.enum(["published", "pending", "archived"]).optional(),
  verified: z.boolean().optional(),
  screenshotUrl: z.string().trim().max(4_000_000).nullable().optional(),
  gamePhotoUrl: z.string().trim().max(4_000_000).nullable().optional(),
  realPhotoUrl: z.string().trim().max(4_000_000).nullable().optional(),
});

export const UpdateAdminPinBodySchema = CreateAdminPinBodySchema.omit({
  slug: true,
}).partial();

function slugifyPinTitle(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export class AdminPinController {
  private readonly pinService: IPinService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;

  constructor(
    pinService: IPinService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder
  ) {
    this.pinService = pinService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
  }

  public listPins = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      AdminPinsQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );
    const { page, limit, offset } = resolvePaginationBounds(
      query.page,
      query.limit,
      50,
      200
    );
    const result = await this.pinService.listAdminPins({
      status: query.status,
      categorySlug: query.category,
      regionSlug: query.region,
      query: query.q,
      limit,
      offset,
    });

    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_PINS_LIST",
        messageKey: "admin.pins.loaded",
        lang,
        data: {
          pins: result.items,
          totalCount: result.total,
          pagination: buildPaginationMeta(page, limit, result.total),
        },
      })
    );
  };

  public createPin = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      CreateAdminPinBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const slug =
      body.slug?.trim().toLowerCase() ||
      `admin-${slugifyPinTitle(body.titlePt) || "pin"}-${Date.now().toString(36)}`;

    const pin = await this.pinService.createAdminPin({
      ...body,
      slug,
      createdByUserId: request.authUser?.id ?? null,
    });

    return reply
      .code(201)
      .header("Location", `/v1/public/pins/${encodeURIComponent(pin.slug)}`)
      .send(
        this.messages.build({
          code: "ADMIN_PIN_CREATED",
          messageKey: "admin.pins.created",
          lang,
          data: { pin },
        })
      );
  };

  public updatePin = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      AdminPinIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      UpdateAdminPinBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    if (Object.keys(body).length === 0) {
      throw new ValidationError(undefined, [
        { name: "body", reason: "Informe ao menos um campo para atualizar." },
      ]);
    }

    const pin = await this.pinService.updateAdminPin(params.id, {
      ...body,
      updatedByUserId: request.authUser?.id ?? null,
    });

    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_PIN_UPDATED",
        messageKey: "admin.pins.updated",
        lang,
        data: { pin },
      })
    );
  };

  public deletePin = async (
    request: FastifyRequest<{
      Params: { id: string };
      Querystring: { hard?: string };
    }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      AdminPinIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const hardDelete = request.query?.hard === "1";

    if (hardDelete) {
      await this.pinService.deleteAdminPinHard(params.id);
    } else {
      await this.pinService.archiveAdminPin(
        params.id,
        request.authUser?.id ?? null
      );
    }

    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_PIN_DELETED",
        messageKey: hardDelete ? "admin.pins.deleted" : "admin.pins.archived",
        lang,
        data: {
          id: params.id,
          archived: !hardDelete,
          deleted: hardDelete,
        },
      })
    );
  };
}
