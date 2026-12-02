import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type {
  IConfigProvider,
  IEasterEggService,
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

export const EasterEggSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(180),
});

export const EasterEggPinSlugParamSchema = z.object({
  pinSlug: z.string().trim().min(1).max(180),
});

export const EasterEggGuideIdParamSchema = z.object({
  guideId: z.coerce.number().int().positive(),
});

export const EasterEggStepParamsSchema = z.object({
  guideId: z.coerce.number().int().positive(),
  stepId: z.coerce.number().int().positive(),
});

export const EasterEggsQuerySchema = z.object({
  category: z
    .enum(["myth", "reference", "ufo", "secret_event", "underwater"])
    .optional(),
  difficulty: z.enum(["easy", "medium", "hard", "secret"]).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const SubmitEasterEggStepBodySchema = z.object({
  titlePt: z.string().trim().min(3).max(160),
  titleEn: z.string().trim().max(160).nullable().optional(),
  instructionPt: z.string().trim().min(6).max(600),
  instructionEn: z.string().trim().max(600).nullable().optional(),
  actionVerb: z.string().trim().min(2).max(40).default("visit"),
  requiredItemPt: z.string().trim().max(120).nullable().optional(),
  requiredItemEn: z.string().trim().max(120).nullable().optional(),
  pinSlug: z.string().trim().max(180).nullable().optional(),
});

export const SubmitEasterEggGuideBodySchema = z.object({
  pinSlug: z.string().trim().min(1).max(180),
  categoryCode: z.enum(["myth", "reference", "ufo", "secret_event", "underwater"]),
  difficulty: z.enum(["easy", "medium", "hard", "secret"]).default("medium"),
  titlePt: z.string().trim().min(3).max(180),
  titleEn: z.string().trim().max(180).nullable().optional(),
  summaryPt: z.string().trim().min(10).max(800),
  summaryEn: z.string().trim().max(800).nullable().optional(),
  triggerTimeWindow: z.string().trim().max(60).nullable().optional(),
  triggerWeather: z.string().trim().max(60).nullable().optional(),
  chapterRequirementPt: z.string().trim().max(140).nullable().optional(),
  chapterRequirementEn: z.string().trim().max(140).nullable().optional(),
  rewardDescriptionPt: z.string().trim().max(400).nullable().optional(),
  rewardDescriptionEn: z.string().trim().max(400).nullable().optional(),
  coverImageUrl: z.string().trim().max(1_800_000).nullable().optional(),
  imageUrls: z.array(z.string().trim().max(1_800_000)).max(5).optional(),
  videoUrl: z.string().trim().max(500).nullable().optional(),
  spoilerWarning: z.boolean().default(false),
  steps: z.array(SubmitEasterEggStepBodySchema).min(1).max(12),
});

export const ModerationEasterEggQuerySchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

export const EasterEggModerationIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const ReviewEasterEggGuideBodySchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

export const UpdateAdminEasterEggBodySchema = z.object({
  categoryCode: z
    .enum(["myth", "reference", "ufo", "secret_event", "underwater"])
    .optional(),
  difficulty: z.enum(["easy", "medium", "hard", "secret"]).optional(),
  titlePt: z.string().trim().min(2).max(180).optional(),
  titleEn: z.string().trim().max(180).nullable().optional(),
  summaryPt: z.string().trim().min(4).max(1500).optional(),
  summaryEn: z.string().trim().max(1500).nullable().optional(),
  triggerTimeWindow: z.string().trim().max(60).nullable().optional(),
  triggerWeather: z.string().trim().max(60).nullable().optional(),
  chapterRequirementPt: z.string().trim().max(140).nullable().optional(),
  chapterRequirementEn: z.string().trim().max(140).nullable().optional(),
  rewardDescriptionPt: z.string().trim().max(400).nullable().optional(),
  rewardDescriptionEn: z.string().trim().max(400).nullable().optional(),
  coverImageUrl: z.string().trim().max(1_800_000).nullable().optional(),
  imageUrls: z.array(z.string().trim().max(1_800_000)).max(5).optional(),
  videoUrl: z.string().trim().max(500).nullable().optional(),
  spoilerWarning: z.boolean().optional(),
  verified: z.boolean().optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  steps: z.array(SubmitEasterEggStepBodySchema).min(1).max(12).optional(),
});

export class EasterEggController {
  private readonly easterEggService: IEasterEggService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;
  private readonly configProvider?: IConfigProvider;
  private readonly idempotency?: IdempotencyService;

  constructor(
    easterEggService: IEasterEggService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder,
    configProvider?: IConfigProvider,
    idempotency?: IdempotencyService
  ) {
    this.easterEggService = easterEggService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
    this.configProvider = configProvider;
    this.idempotency = idempotency;
  }

  public getConfig = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    return reply.code(200).send(
      this.messages.build({
        code: "EASTER_EGGS_CONFIG",
        messageKey: "easter_egg.config.loaded",
        lang,
        data: this.easterEggService.getEasterEggsConfigMeta(),
      })
    );
  };

  public listGuides = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      EasterEggsQuerySchema,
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

    const result = await this.easterEggService.listGuides({
      categoryCode: query.category,
      difficulty: query.difficulty,
      q: query.q,
      limit,
      offset,
    });

    return reply.code(200).send(
      this.messages.build({
        code: "EASTER_EGG_GUIDES_LIST",
        messageKey: "easter_egg.listed",
        lang,
        data: {
          guides: result.items,
          totalCount: result.total,
          pagination: buildPaginationMeta(page, limit, result.total),
        },
      })
    );
  };

  public getGuideBySlug = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      EasterEggSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const guide = await this.easterEggService.getGuideBySlug(params.slug);
    return reply.code(200).send(
      this.messages.build({
        code: "EASTER_EGG_GUIDE_DETAIL",
        messageKey: "easter_egg.detail",
        lang,
        data: { guide },
      })
    );
  };

  public getGuideByPin = async (
    request: FastifyRequest<{ Params: { pinSlug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      EasterEggPinSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const guide = await this.easterEggService.getGuideByPinSlug(params.pinSlug);
    return reply.code(200).send(
      this.messages.build({
        code: "EASTER_EGG_GUIDE_BY_PIN",
        messageKey: "easter_egg.detail",
        lang,
        data: { guide },
      })
    );
  };

  public listMyProgress = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const userId = request.authUser!.id;
    const [entries, likedGuides] = await Promise.all([
      this.easterEggService.listUserProgress(userId),
      this.easterEggService.listUserLikedGuides(userId),
    ]);
    return reply.code(200).send(
      this.messages.build({
        code: "EASTER_EGG_PROGRESS_LIST",
        messageKey: "easter_egg.progress.listed",
        lang,
        data: {
          entries,
          completedStepIds: entries.map((e) => e.stepId),
          totalCount: entries.length,
          likedGuides,
          likedGuideIds: likedGuides.map((g) => g.id),
          likedGuideSlugs: likedGuides.map((g) => g.slug),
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
      EasterEggSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const result = await this.easterEggService.toggleVote(
      params.slug,
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "EASTER_EGG_VOTED",
        messageKey: "easter_egg.voted",
        lang,
        data: result,
      })
    );
  };

  public markStepCompleted = async (
    request: FastifyRequest<{ Params: { guideId: string; stepId: string } }>,
    reply: FastifyReply
  ) => {
    const guideId = Number(request.params.guideId);
    const stepId = Number(request.params.stepId);
    if (
      !Number.isInteger(guideId) ||
      guideId <= 0 ||
      !Number.isInteger(stepId) ||
      stepId <= 0
    ) {
      throw new ValidationError();
    }
    const lang = resolveRequestLang(request, this.translator);
    const result = await this.easterEggService.markStepCompleted(
      request.authUser!.id,
      guideId,
      stepId
    );
    return reply.code(200).send(
      this.messages.build({
        code: "EASTER_EGG_STEP_COMPLETED",
        messageKey: "easter_egg.step.completed",
        lang,
        data: result,
      })
    );
  };

  public unmarkStepCompleted = async (
    request: FastifyRequest<{ Params: { guideId: string; stepId: string } }>,
    reply: FastifyReply
  ) => {
    const guideId = Number(request.params.guideId);
    const stepId = Number(request.params.stepId);
    if (
      !Number.isInteger(guideId) ||
      guideId <= 0 ||
      !Number.isInteger(stepId) ||
      stepId <= 0
    ) {
      throw new ValidationError();
    }
    const lang = resolveRequestLang(request, this.translator);
    const result = await this.easterEggService.unmarkStepCompleted(
      request.authUser!.id,
      guideId,
      stepId
    );
    return reply.code(200).send(
      this.messages.build({
        code: "EASTER_EGG_STEP_UNCOMPLETED",
        messageKey: "easter_egg.step.uncompleted",
        lang,
        data: result,
      })
    );
  };

  public submitStep = async (
    request: FastifyRequest<{ Params: { guideId: string } }>,
    reply: FastifyReply
  ) => {
    const guideId = Number(request.params.guideId);
    if (!Number.isInteger(guideId) || guideId <= 0) {
      throw new ValidationError();
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      SubmitEasterEggStepBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const run = async () => {
      const step = await this.easterEggService.submitStep({
        guideId,
        titlePt: body.titlePt,
        titleEn: body.titleEn ?? null,
        instructionPt: body.instructionPt,
        instructionEn: body.instructionEn ?? null,
        actionVerb: body.actionVerb,
        requiredItemPt: body.requiredItemPt ?? null,
        requiredItemEn: body.requiredItemEn ?? null,
        pinSlug: body.pinSlug ?? null,
        actor: request.authUser!,
      });
      return {
        statusCode: 201,
        body: this.messages.build({
          code: "EASTER_EGG_STEP_CREATED",
          messageKey: "easter_egg.step.created",
          lang,
          data: { step },
        }),
      };
    };

    if (this.idempotency) {
      await this.idempotency.execute(
        request,
        reply,
        {
          scope: `easter_egg_step:${guideId}`,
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

  public submitGuide = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      SubmitEasterEggGuideBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const run = async () => {
      const guide = await this.easterEggService.submitGuide({
        pinSlug: body.pinSlug,
        categoryCode: body.categoryCode,
        difficulty: body.difficulty,
        titlePt: body.titlePt,
        titleEn: body.titleEn ?? null,
        summaryPt: body.summaryPt,
        summaryEn: body.summaryEn ?? null,
        triggerTimeWindow: body.triggerTimeWindow ?? null,
        triggerWeather: body.triggerWeather ?? null,
        chapterRequirementPt: body.chapterRequirementPt ?? null,
        chapterRequirementEn: body.chapterRequirementEn ?? null,
        rewardDescriptionPt: body.rewardDescriptionPt ?? null,
        rewardDescriptionEn: body.rewardDescriptionEn ?? null,
        coverImageUrl: body.coverImageUrl ?? null,
        imageUrls: body.imageUrls,
        videoUrl: body.videoUrl ?? null,
        spoilerWarning: body.spoilerWarning,
        steps: body.steps,
        actor: request.authUser!,
      });

      return {
        statusCode: 201,
        location: `/v1/public/easter-eggs/${encodeURIComponent(guide.slug)}`,
        body: this.messages.build({
          code: "EASTER_EGG_CREATED",
          messageKey: "easter_egg.created",
          lang,
          data: { guide },
        }),
      };
    };

    if (this.idempotency) {
      await this.idempotency.execute(
        request,
        reply,
        {
          scope: "easter_egg_submit",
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

  public listModerationGuides = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      ModerationEasterEggQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );
    const guides = await this.easterEggService.listGuidesForModeration(
      query.status ?? "pending"
    );
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_EASTER_EGGS_LIST",
        messageKey: "easter_egg.listed",
        lang,
        data: { guides, totalCount: guides.length },
      })
    );
  };

  public reviewGuide = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      EasterEggModerationIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      ReviewEasterEggGuideBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const guide = await this.easterEggService.reviewGuide(
      params.id,
      body.decision
    );
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_EASTER_EGG_REVIEWED",
        messageKey: "easter_egg.reviewed",
        lang,
        data: { guide },
      })
    );
  };

  public updateAdminGuide = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      EasterEggModerationIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      UpdateAdminEasterEggBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    if (Object.keys(body).length === 0) {
      throw new ValidationError(undefined, [
        { name: "body", reason: "Informe ao menos um campo para atualizar." },
      ]);
    }
    const guide = await this.easterEggService.updateAdminGuide(params.id, body);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_EASTER_EGG_UPDATED",
        messageKey: "admin.catalog.updated",
        lang,
        data: { guide },
      })
    );
  };

  public deleteAdminGuide = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      EasterEggModerationIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    await this.easterEggService.deleteAdminGuide(params.id);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_EASTER_EGG_DELETED",
        messageKey: "admin.catalog.deleted",
        lang,
        data: { deleted: true, id: params.id },
      })
    );
  };
}
