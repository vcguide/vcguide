import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type {
  IMessageResponseBuilder,
  IPinMediaService,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import type { IdempotencyService } from "../../../infrastructure/http/IdempotencyService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const MediaPinSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(180),
});

export const UpdatePinMediaBodySchema = z.object({
  gamePhotoUrl: z.string().trim().max(4000000).nullable().optional(),
  realPhotoUrl: z.string().trim().max(4000000).nullable().optional(),
  screenshotUrl: z.string().trim().max(4000000).nullable().optional(),
});

export const SubmitPhotoBodySchema = z.object({
  kind: z.enum(["game", "real"]),
  photoUrl: z.string().trim().min(5).max(4000000),
});

export class PinMediaController {
  private readonly pinMediaService: IPinMediaService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;
  private readonly idempotency?: IdempotencyService;

  constructor(
    pinMediaService: IPinMediaService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder,
    idempotency?: IdempotencyService
  ) {
    this.pinMediaService = pinMediaService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
    this.idempotency = idempotency;
  }

  public updatePinMedia = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      MediaPinSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      UpdatePinMediaBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const pin = await this.pinMediaService.updatePinMedia({
      slug: params.slug,
      gamePhotoUrl: body.gamePhotoUrl,
      realPhotoUrl: body.realPhotoUrl,
      screenshotUrl: body.screenshotUrl,
      updatedByUserId: request.authUser?.id ?? null,
    });

    return reply.code(200).send(
      this.messages.build({
        code: "MAP_PIN_MEDIA_UPDATED",
        messageKey: "map.pin.media_updated",
        lang,
        data: { pin },
      })
    );
  };

  public submitPhoto = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      MediaPinSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      SubmitPhotoBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const run = async () => {
      const result = await this.pinMediaService.submitPinPhoto({
        pinSlug: params.slug,
        kind: body.kind,
        photoUrl: body.photoUrl,
        actor: request.authUser!,
      });

      return {
        statusCode: 201,
        location: `/v1/public/pins/${encodeURIComponent(params.slug)}`,
        body: this.messages.build({
          code: "PHOTO_SUBMITTED",
          messageKey:
            result.status === "approved"
              ? "photo.submitted.approved"
              : "photo.submitted.pending",
          lang,
          data: result,
        }),
      };
    };

    if (this.idempotency) {
      await this.idempotency.execute(
        request,
        reply,
        {
          scope: `photo_submit:${params.slug}`,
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
}
