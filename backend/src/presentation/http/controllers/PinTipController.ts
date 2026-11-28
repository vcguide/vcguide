import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type {
  IConfigProvider,
  IMessageResponseBuilder,
  IPinTipService,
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

export const TipPinSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(180),
});

export const TipIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const PinTipsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const SubmitPinTipBodySchema = z.object({
  content: z.string().trim().min(6).max(320),
});

export const UpdatePinTipBodySchema = SubmitPinTipBodySchema;

export class PinTipController {
  private readonly tipService: IPinTipService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;
  private readonly configProvider?: IConfigProvider;
  private readonly idempotency?: IdempotencyService;

  constructor(
    tipService: IPinTipService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder,
    configProvider?: IConfigProvider,
    idempotency?: IdempotencyService
  ) {
    this.tipService = tipService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
    this.configProvider = configProvider;
    this.idempotency = idempotency;
  }

  public listPinTips = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      TipPinSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const query = parseOrThrow(
      PinTipsQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );
    const tips = await this.tipService.listPinTips(params.slug);

    if (query.page !== undefined || query.limit !== undefined) {
      const maxPageSize =
        this.configProvider?.getAppConfig().pagination.maxPageSize ?? 250;
      const { page, limit, offset } = resolvePaginationBounds(
        query.page,
        query.limit,
        50,
        maxPageSize
      );
      const sliced = tips.slice(offset, offset + limit);
      return reply.code(200).send(
        this.messages.build({
          code: "PIN_TIPS_LIST",
          messageKey: "pin.tip.listed",
          lang,
          data: {
            tips: sliced,
            totalCount: tips.length,
            pagination: buildPaginationMeta(page, limit, tips.length),
          },
        })
      );
    }

    return reply.code(200).send(
      this.messages.build({
        code: "PIN_TIPS_LIST",
        messageKey: "pin.tip.listed",
        lang,
        data: { tips, totalCount: tips.length },
      })
    );
  };

  public submitPinTip = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      TipPinSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      SubmitPinTipBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const run = async () => {
      const tip = await this.tipService.createPinTip({
        pinSlug: params.slug,
        content: body.content,
        actor: request.authUser!,
      });

      return {
        statusCode: 201,
        location: `/v1/public/pins/${encodeURIComponent(params.slug)}/tips`,
        body: this.messages.build({
          code: "PIN_TIP_CREATED",
          messageKey: "pin.tip.created",
          lang,
          data: { tip },
        }),
      };
    };

    if (this.idempotency) {
      await this.idempotency.execute(
        request,
        reply,
        {
          scope: `tip_submit:${params.slug}`,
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

  public updateTip = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const tipId = Number(request.params.id);
    if (!Number.isInteger(tipId) || tipId <= 0) {
      throw new ValidationError();
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      UpdatePinTipBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const tip = await this.tipService.updateTip(
      tipId,
      body.content,
      request.authUser!
    );
    return reply.code(200).send(
      this.messages.build({
        code: "PIN_TIP_UPDATED",
        messageKey: "pin.tip.updated",
        lang,
        data: { tip },
      })
    );
  };

  public deleteTip = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const tipId = Number(request.params.id);
    if (!Number.isInteger(tipId) || tipId <= 0) {
      throw new ValidationError();
    }
    await this.tipService.deleteTip(tipId, request.authUser!);
    return reply.code(200).send(
      this.messages.build({
        code: "PIN_TIP_DELETED",
        messageKey: "pin.tip.deleted",
        lang: resolveRequestLang(request, this.translator),
        data: { deleted: true, tipId },
      })
    );
  };

  public votePinTip = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const tipId = Number(request.params.id);
    if (!Number.isInteger(tipId) || tipId <= 0) {
      throw new ValidationError();
    }
    const result = await this.tipService.votePinTip(tipId, request.authUser!.id);
    return reply.code(200).send(
      this.messages.build({
        code: "PIN_TIP_VOTED",
        messageKey: "pin.tip.voted",
        lang: resolveRequestLang(request, this.translator),
        data: result,
      })
    );
  };

  public unvotePinTip = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const tipId = Number(request.params.id);
    if (!Number.isInteger(tipId) || tipId <= 0) {
      throw new ValidationError();
    }
    const result = await this.tipService.unvotePinTip(
      tipId,
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "PIN_TIP_UNVOTED",
        messageKey: "pin.tip.unvoted",
        lang: resolveRequestLang(request, this.translator),
        data: result,
      })
    );
  };
}
