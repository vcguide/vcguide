import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type {
  IMessageResponseBuilder,
  ITranslationService,
  IVideoGuideService,
} from "../../../domain/interfaces/index.js";
import type { IdempotencyService } from "../../../infrastructure/http/IdempotencyService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const VideoPinSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(180),
});

export const VideoIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const SubmitVideoBodySchema = z.object({
  url: z.string().trim().url().max(500),
  titlePt: z.string().trim().min(4).max(200),
  creatorName: z.string().trim().min(2).max(120),
  creatorChannelUrl: z.string().trim().url().max(500).nullable().optional(),
  startSeconds: z.number().int().min(0).max(86400).optional(),
});

export const UpdateVideoBodySchema = z
  .object({
    url: z.string().trim().url().max(500).optional(),
    titlePt: z.string().trim().min(4).max(200).optional(),
    creatorName: z.string().trim().min(2).max(120).optional(),
    creatorChannelUrl: z.string().trim().url().max(500).nullable().optional(),
    startSeconds: z.number().int().min(0).max(86400).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export class VideoGuideController {
  private readonly videoService: IVideoGuideService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;
  private readonly idempotency?: IdempotencyService;

  constructor(
    videoService: IVideoGuideService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder,
    idempotency?: IdempotencyService
  ) {
    this.videoService = videoService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
    this.idempotency = idempotency;
  }

  public submitVideo = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      VideoPinSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      SubmitVideoBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const run = async () => {
      const result = await this.videoService.submitVideoGuide({
        pinSlug: params.slug,
        url: body.url,
        titlePt: body.titlePt,
        creatorName: body.creatorName,
        creatorChannelUrl: body.creatorChannelUrl ?? null,
        startSeconds: body.startSeconds,
        actor: request.authUser!,
      });

      const messageKey =
        result.status === "approved"
          ? "video.submitted.approved"
          : "video.submitted.pending";

      return {
        statusCode: 201,
        location: `/v1/public/pins/${encodeURIComponent(params.slug)}`,
        body: this.messages.build({
          code: "VIDEO_SUBMITTED",
          messageKey,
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
          scope: `video_submit:${params.slug}`,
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

  public updateVideo = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const videoId = Number(request.params.id);
    if (!Number.isInteger(videoId) || videoId <= 0) {
      throw new ValidationError();
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      UpdateVideoBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const video = await this.videoService.updateVideo({
      videoId,
      ...body,
      actor: request.authUser!,
    });

    return reply.code(200).send(
      this.messages.build({
        code: "VIDEO_UPDATED",
        messageKey: "video.updated.success",
        lang,
        data: { video },
      })
    );
  };

  public deleteVideo = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const videoId = Number(request.params.id);
    if (!Number.isInteger(videoId) || videoId <= 0) {
      throw new ValidationError();
    }

    await this.videoService.deleteVideo(videoId, request.authUser!);
    return reply.code(200).send(
      this.messages.build({
        code: "VIDEO_DELETED",
        messageKey: "video.deleted.success",
        lang: resolveRequestLang(request, this.translator),
        data: { deleted: true, videoId },
      })
    );
  };

  public voteVideo = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const videoId = Number(request.params.id);
    if (!Number.isInteger(videoId) || videoId <= 0) {
      throw new ValidationError();
    }

    const result = await this.videoService.voteVideo(
      videoId,
      request.authUser!.id
    );

    return reply.code(200).send(
      this.messages.build({
        code: "VIDEO_VOTED",
        messageKey: "video.voted.success",
        lang: resolveRequestLang(request, this.translator),
        data: result,
      })
    );
  };

  public unvoteVideo = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const videoId = Number(request.params.id);
    if (!Number.isInteger(videoId) || videoId <= 0) {
      throw new ValidationError();
    }

    const result = await this.videoService.unvoteVideo(
      videoId,
      request.authUser!.id
    );

    return reply.code(200).send(
      this.messages.build({
        code: "VIDEO_UNVOTED",
        messageKey: "video.unvoted.success",
        lang: resolveRequestLang(request, this.translator),
        data: result,
      })
    );
  };
}
