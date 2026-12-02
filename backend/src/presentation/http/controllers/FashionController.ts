import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type {
  CharacterCode,
  IConfigProvider,
  IFashionService,
  IMessageResponseBuilder,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import type { IdempotencyService } from "../../../infrastructure/http/IdempotencyService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import {
  buildPaginationMeta,
  resolvePaginationBounds,
} from "../helpers/pagination.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

const CharacterCodeSchema = z.enum(["lucia", "jason", "unisex"]);
const CHARACTER_CODE_SET = new Set<string>(["lucia", "jason", "unisex"]);
const STYLE_TOKEN_REGEX = /^[a-z0-9_-]{1,40}$/;

function splitCommaTokens(raw?: string): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
    )
  ).sort();
}

const SlotCodeSchema = z.enum([
  "head",
  "eyewear",
  "top",
  "outerwear",
  "bottom",
  "footwear",
  "accessory",
  "hair",
  "tattoo",
]);

export const StorePinSlugParamSchema = z.object({
  pinSlug: z.string().trim().min(1).max(180),
});

export const OutfitSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(180),
});

export const StoreItemsQuerySchema = z.object({
  character: CharacterCodeSchema.optional(),
  slot: SlotCodeSchema.optional(),
});

export const ApprovedStoreItemsQuerySchema = z.object({
  character: CharacterCodeSchema.optional(),
  slot: SlotCodeSchema.optional(),
  q: z.string().trim().max(120).optional(),
});

export const OutfitsQuerySchema = z.object({
  character: z
    .string()
    .trim()
    .max(64)
    .refine(
      (val) => {
        const tokens = splitCommaTokens(val);
        return (
          tokens.length === 0 ||
          tokens.every((token) => CHARACTER_CODE_SET.has(token))
        );
      },
      { message: "Invalid character filter value." }
    )
    .optional(),
  style: z
    .string()
    .trim()
    .max(240)
    .refine(
      (val) => {
        const tokens = splitCommaTokens(val);
        return (
          tokens.length === 0 ||
          (tokens.length <= 15 &&
            tokens.every((token) => STYLE_TOKEN_REGEX.test(token)))
        );
      },
      { message: "Invalid style filter value." }
    )
    .optional(),
  q: z.string().trim().max(120).optional(),
  sort: z.enum(["popular", "recent"]).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const CreateOutfitBodySchema = z.object({
  characterCode: CharacterCodeSchema,
  titlePt: z.string().trim().min(3).max(140),
  titleEn: z.string().trim().min(2).max(140).nullable().optional(),
  descriptionPt: z.string().trim().max(600).nullable().optional(),
  descriptionEn: z.string().trim().max(600).nullable().optional(),
  styleTag: z.string().trim().min(2).max(40).default("streetwear"),
  coverImageUrl: z.string().trim().max(1_800_000).nullable().optional(),
  imageUrls: z.array(z.string().trim().max(1_800_000)).max(5).optional(),
  videoUrl: z.string().trim().max(500).nullable().optional(),
  items: z
    .array(
      z.object({
        storeItemId: z.coerce.number().int().positive(),
        notesPt: z.string().trim().max(240).nullable().optional(),
        notesEn: z.string().trim().max(240).nullable().optional(),
      })
    )
    .max(12)
    .default([]),
  customItems: z
    .array(
      z.object({
        storePinSlug: z.string().trim().min(1).max(180),
        slotCode: SlotCodeSchema,
        namePt: z.string().trim().min(2).max(140),
        nameEn: z.string().trim().max(140).nullable().optional(),
        brandName: z.string().trim().max(100).nullable().optional(),
        priceUsd: z.coerce.number().int().min(0).max(1_000_000).default(0),
        colorNamePt: z.string().trim().max(80).nullable().optional(),
        notesPt: z.string().trim().max(240).nullable().optional(),
        notesEn: z.string().trim().max(240).nullable().optional(),
      })
    )
    .max(12)
    .optional(),
});

export const SubmitStoreItemBodySchema = z.object({
  storePinSlug: z.string().trim().min(1).max(180),
  characterCode: CharacterCodeSchema,
  slotCode: SlotCodeSchema,
  namePt: z.string().trim().min(2).max(140),
  nameEn: z.string().trim().max(140).nullable().optional(),
  brandName: z.string().trim().max(100).nullable().optional(),
  priceUsd: z.coerce.number().int().min(0).max(1_000_000).default(0),
  colorNamePt: z.string().trim().max(80).nullable().optional(),
  colorNameEn: z.string().trim().max(80).nullable().optional(),
  imageUrl: z.string().trim().max(1_500_000).nullable().optional(),
  unlockRequirementPt: z.string().trim().max(240).nullable().optional(),
  unlockRequirementEn: z.string().trim().max(240).nullable().optional(),
});

export const ModerationFashionQuerySchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

export const FashionItemIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const ReviewFashionItemBodySchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

export const UpdateAdminOutfitBodySchema = z.object({
  characterCode: CharacterCodeSchema.optional(),
  titlePt: z.string().trim().min(2).max(160).optional(),
  titleEn: z.string().trim().max(160).nullable().optional(),
  descriptionPt: z.string().trim().max(1000).nullable().optional(),
  descriptionEn: z.string().trim().max(1000).nullable().optional(),
  styleTag: z.string().trim().min(2).max(40).optional(),
  totalPriceUsd: z.coerce.number().int().min(0).max(5_000_000).optional(),
  coverImageUrl: z.string().trim().max(1_800_000).nullable().optional(),
  imageUrls: z.array(z.string().trim().max(1_800_000)).max(5).optional(),
  videoUrl: z.string().trim().max(500).nullable().optional(),
  featured: z.boolean().optional(),
  verified: z.boolean().optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

export const UpdateAdminStoreItemBodySchema = z.object({
  characterCode: CharacterCodeSchema.optional(),
  slotCode: SlotCodeSchema.optional(),
  namePt: z.string().trim().min(2).max(160).optional(),
  nameEn: z.string().trim().max(160).nullable().optional(),
  brandName: z.string().trim().max(120).nullable().optional(),
  priceUsd: z.coerce.number().int().min(0).max(1_000_000).optional(),
  colorNamePt: z.string().trim().max(80).nullable().optional(),
  colorNameEn: z.string().trim().max(80).nullable().optional(),
  imageUrl: z.string().trim().max(1_800_000).nullable().optional(),
  unlockRequirementPt: z.string().trim().max(240).nullable().optional(),
  unlockRequirementEn: z.string().trim().max(240).nullable().optional(),
  verified: z.boolean().optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

export class FashionController {
  private readonly fashionService: IFashionService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;
  private readonly configProvider?: IConfigProvider;
  private readonly idempotency?: IdempotencyService;

  constructor(
    fashionService: IFashionService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder,
    configProvider?: IConfigProvider,
    idempotency?: IdempotencyService
  ) {
    this.fashionService = fashionService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
    this.configProvider = configProvider;
    this.idempotency = idempotency;
  }

  public getConfig = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    return reply.code(200).send(
      this.messages.build({
        code: "FASHION_CONFIG",
        messageKey: "fashion.config.loaded",
        lang,
        data: this.fashionService.getFashionConfigMeta(),
      })
    );
  };

  public listStoreItemsByPin = async (
    request: FastifyRequest<{ Params: { pinSlug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      StorePinSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const query = parseOrThrow(
      StoreItemsQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );
    const result = await this.fashionService.listStoreItemsByPinSlug(
      params.pinSlug,
      {
        characterCode: query.character,
        slotCode: query.slot,
      }
    );
    return reply.code(200).send(
      this.messages.build({
        code: "FASHION_STORE_ITEMS",
        messageKey: "fashion.items.listed",
        lang,
        data: {
          ...result,
          totalCount: result.items.length,
        },
      })
    );
  };

  public listApprovedItems = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      ApprovedStoreItemsQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );
    const items = await this.fashionService.listApprovedStoreItems({
      characterCode: query.character,
      slotCode: query.slot,
      q: query.q,
    });
    return reply.code(200).send(
      this.messages.build({
        code: "FASHION_ITEMS_LIST",
        messageKey: "fashion.items.listed",
        lang,
        data: { items, totalCount: items.length },
      })
    );
  };

  public listOutfits = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      OutfitsQuerySchema,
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
    const characterCodes = splitCommaTokens(query.character) as CharacterCode[];
    const styleTags = splitCommaTokens(query.style);
    const result = await this.fashionService.listOutfits({
      characterCode:
        characterCodes.length === 1 ? characterCodes[0] : undefined,
      characterCodes: characterCodes.length > 0 ? characterCodes : undefined,
      styleTag: styleTags.length === 1 ? styleTags[0] : undefined,
      styleTags: styleTags.length > 0 ? styleTags : undefined,
      q: query.q,
      sort: query.sort ?? "popular",
      limit,
      offset,
    });

    return reply.code(200).send(
      this.messages.build({
        code: "OUTFITS_LIST",
        messageKey: "outfit.listed",
        lang,
        data: {
          outfits: result.items,
          totalCount: result.total,
          pagination: buildPaginationMeta(page, limit, result.total),
        },
      })
    );
  };

  public getOutfitBySlug = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      OutfitSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const outfit = await this.fashionService.getOutfitBySlug(params.slug);
    return reply.code(200).send(
      this.messages.build({
        code: "OUTFIT_DETAIL",
        messageKey: "outfit.detail",
        lang,
        data: { outfit },
      })
    );
  };

  public createOutfit = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      CreateOutfitBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const run = async () => {
      const outfit = await this.fashionService.createOutfit({
        characterCode: body.characterCode as CharacterCode,
        titlePt: body.titlePt,
        titleEn: body.titleEn ?? null,
        descriptionPt: body.descriptionPt ?? null,
        descriptionEn: body.descriptionEn ?? null,
        styleTag: body.styleTag,
        coverImageUrl: body.coverImageUrl ?? null,
        imageUrls: body.imageUrls,
        videoUrl: body.videoUrl ?? null,
        items: body.items,
        customItems: body.customItems,
        actor: request.authUser!,
      });

      return {
        statusCode: 201,
        location: `/v1/public/outfits/${encodeURIComponent(outfit.slug)}`,
        body: this.messages.build({
          code: "OUTFIT_CREATED",
          messageKey: "outfit.created",
          lang,
          data: { outfit },
        }),
      };
    };

    if (this.idempotency) {
      await this.idempotency.execute(
        request,
        reply,
        {
          scope: "outfit_create",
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

  public toggleVote = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      OutfitSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const result = await this.fashionService.toggleVote(
      params.slug,
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "OUTFIT_VOTED",
        messageKey: "outfit.voted",
        lang,
        data: result,
      })
    );
  };

  public saveOutfit = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      OutfitSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const result = await this.fashionService.saveOutfit(
      params.slug,
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "OUTFIT_SAVED",
        messageKey: "outfit.saved",
        lang,
        data: result,
      })
    );
  };

  public unsaveOutfit = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      OutfitSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const result = await this.fashionService.unsaveOutfit(
      params.slug,
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "OUTFIT_UNSAVED",
        messageKey: "outfit.unsaved",
        lang,
        data: result,
      })
    );
  };

  public listMyOutfits = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const result = await this.fashionService.listUserOutfits(
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "MY_OUTFITS_LIST",
        messageKey: "outfit.me_listed",
        lang,
        data: {
          ...result,
          savedSlugs: result.saved.map((o) => o.slug),
          likedSlugs: result.liked.map((o) => o.slug),
        },
      })
    );
  };

  public submitStoreItem = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      SubmitStoreItemBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const item = await this.fashionService.submitStoreItem({
      storePinSlug: body.storePinSlug,
      characterCode: body.characterCode as CharacterCode,
      slotCode: body.slotCode,
      namePt: body.namePt,
      nameEn: body.nameEn ?? null,
      brandName: body.brandName ?? null,
      priceUsd: body.priceUsd,
      colorNamePt: body.colorNamePt ?? null,
      colorNameEn: body.colorNameEn ?? null,
      imageUrl: body.imageUrl ?? null,
      unlockRequirementPt: body.unlockRequirementPt ?? null,
      unlockRequirementEn: body.unlockRequirementEn ?? null,
      actor: request.authUser!,
    });
    return reply.code(201).send(
      this.messages.build({
        code: "FASHION_ITEM_SUBMITTED",
        messageKey: "fashion.item.created",
        lang,
        data: { item },
      })
    );
  };

  public listModerationStoreItems = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      ModerationFashionQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );
    const items = await this.fashionService.listStoreItemsForModeration(
      query.status ?? "pending"
    );
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_FASHION_ITEMS_LIST",
        messageKey: "fashion.items.listed",
        lang,
        data: { items, totalCount: items.length },
      })
    );
  };

  public reviewStoreItem = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      FashionItemIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      ReviewFashionItemBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const item = await this.fashionService.reviewStoreItem(
      params.id,
      body.decision
    );
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_FASHION_ITEM_REVIEWED",
        messageKey: "fashion.item.reviewed",
        lang,
        data: { item },
      })
    );
  };

  public listModerationOutfits = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      ModerationFashionQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );
    const outfits = await this.fashionService.listOutfitsForModeration(
      query.status ?? "pending"
    );
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_OUTFITS_LIST",
        messageKey: "outfit.listed",
        lang,
        data: { outfits, totalCount: outfits.length },
      })
    );
  };

  public reviewOutfit = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      FashionItemIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      ReviewFashionItemBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const outfit = await this.fashionService.reviewOutfit(
      params.id,
      body.decision
    );
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_OUTFIT_REVIEWED",
        messageKey: "outfit.reviewed",
        lang,
        data: { outfit },
      })
    );
  };

  public updateAdminOutfit = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      FashionItemIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      UpdateAdminOutfitBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    if (Object.keys(body).length === 0) {
      throw new ValidationError(undefined, [
        { name: "body", reason: "Informe ao menos um campo para atualizar." },
      ]);
    }
    const outfit = await this.fashionService.updateAdminOutfit(params.id, {
      ...body,
      characterCode: body.characterCode as CharacterCode | undefined,
    });
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_OUTFIT_UPDATED",
        messageKey: "admin.catalog.updated",
        lang,
        data: { outfit },
      })
    );
  };

  public deleteAdminOutfit = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      FashionItemIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    await this.fashionService.deleteAdminOutfit(params.id);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_OUTFIT_DELETED",
        messageKey: "admin.catalog.deleted",
        lang,
        data: { deleted: true, id: params.id },
      })
    );
  };

  public updateAdminStoreItem = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      FashionItemIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      UpdateAdminStoreItemBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    if (Object.keys(body).length === 0) {
      throw new ValidationError(undefined, [
        { name: "body", reason: "Informe ao menos um campo para atualizar." },
      ]);
    }
    const item = await this.fashionService.updateAdminStoreItem(params.id, {
      ...body,
      characterCode: body.characterCode as CharacterCode | undefined,
    });
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_FASHION_ITEM_UPDATED",
        messageKey: "admin.catalog.updated",
        lang,
        data: { item },
      })
    );
  };

  public deleteAdminStoreItem = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      FashionItemIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    await this.fashionService.deleteAdminStoreItem(params.id);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_FASHION_ITEM_DELETED",
        messageKey: "admin.catalog.deleted",
        lang,
        data: { deleted: true, id: params.id },
      })
    );
  };
}
