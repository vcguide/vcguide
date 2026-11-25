import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type { ITranslationService } from "../../../domain/interfaces/index.js";
import type { CommunityService } from "../../../services/CommunityService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

const SubmissionsQuerySchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

const SubmitVideoBodySchema = z.object({
  url: z.string().trim().url().max(500),
  titlePt: z.string().trim().min(4).max(200),
  creatorName: z.string().trim().min(2).max(120),
  creatorChannelUrl: z.string().trim().url().max(500).nullable().optional(),
  startSeconds: z.number().int().min(0).max(86400).optional(),
});

const ReviewSubmissionBodySchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  moderatorNotes: z.string().trim().max(500).nullable().optional(),
});

const SubmitPhotoBodySchema = z.object({
  kind: z.enum(["game", "real"]),
  photoUrl: z.string().trim().min(5).max(4000000),
});

const SubmitNewPinBodySchema = z.object({
  titlePt: z.string().trim().min(3).max(160),
  categorySlug: z.string().trim().min(2).max(120),
  regionSlug: z.string().trim().max(120).nullable().optional(),
  descriptionPt: z.string().trim().max(1000).nullable().optional(),
  x: z.number().finite().min(-16384).max(16384),
  y: z.number().finite().min(-16384).max(16384),
});

const SubmitPinTipBodySchema = z.object({
  content: z.string().trim().min(6).max(320),
});

export class CommunityController {
  private readonly communityService: CommunityService;
  private readonly translator: ITranslationService;
  private readonly messages: MessageResponseBuilder;

  constructor(
    communityService: CommunityService,
    translator: ITranslationService
  ) {
    this.communityService = communityService;
    this.translator = translator;
    this.messages = new MessageResponseBuilder(translator);
  }

  public submitVideo = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const parsed = SubmitVideoBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "body",
          reason: issue.message,
        }))
      );
    }

    const result = await this.communityService.submitVideoGuide({
      pinSlug: request.params.slug,
      url: parsed.data.url,
      titlePt: parsed.data.titlePt,
      creatorName: parsed.data.creatorName,
      creatorChannelUrl: parsed.data.creatorChannelUrl ?? null,
      startSeconds: parsed.data.startSeconds,
      actor: request.authUser!,
    });

    const messageKey =
      result.status === "approved"
        ? "video.submitted.approved"
        : "video.submitted.pending";

    return reply
      .code(201)
      .header("Location", `/v1/public/pins/${encodeURIComponent(request.params.slug)}`)
      .send(
        this.messages.build({
          code: "VIDEO_SUBMITTED",
          messageKey,
          lang: this.resolveLang(request),
          data: result,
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

    const result = await this.communityService.voteVideo(
      videoId,
      request.authUser!.id
    );

    return reply.code(200).send(
      this.messages.build({
        code: "VIDEO_VOTED",
        messageKey: "video.voted.success",
        lang: this.resolveLang(request),
        data: result,
      })
    );
  };

  public listSubmissions = async (
    request: FastifyRequest<{ Querystring: { status?: string } }>,
    reply: FastifyReply
  ) => {
    const parsed = SubmissionsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      throw new ValidationError();
    }
    const submissions = await this.communityService.listSubmissions(
      parsed.data.status
    );
    return reply.code(200).send(
      this.messages.build({
        code: "SUBMISSIONS_LIST",
        messageKey: "submission.list.success",
        lang: this.resolveLang(request),
        data: { submissions, totalCount: submissions.length },
      })
    );
  };

  public listMySubmissions = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const submissions = await this.communityService.listUserSubmissions(
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "MY_SUBMISSIONS_LIST",
        messageKey: "submission.list.success",
        lang: this.resolveLang(request),
        data: { submissions, totalCount: submissions.length },
      })
    );
  };

  public reviewSubmission = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const submissionId = Number(request.params.id);
    if (!Number.isInteger(submissionId) || submissionId <= 0) {
      throw new ValidationError();
    }

    const parsed = ReviewSubmissionBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      throw new ValidationError();
    }

    const submission = await this.communityService.reviewSubmission({
      submissionId,
      decision: parsed.data.decision,
      reviewerUserId: request.authUser!.id,
      moderatorNotes: parsed.data.moderatorNotes ?? null,
    });

    return reply.code(200).send(
      this.messages.build({
        code: "SUBMISSION_REVIEWED",
        messageKey: "submission.reviewed.success",
        lang: this.resolveLang(request),
        messageParams: { status: submission.status },
        data: { submission },
      })
    );
  };

  public submitPhoto = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const parsed = SubmitPhotoBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "body",
          reason: issue.message,
        }))
      );
    }

    const result = await this.communityService.submitPinPhoto({
      pinSlug: request.params.slug,
      kind: parsed.data.kind,
      photoUrl: parsed.data.photoUrl,
      actor: request.authUser!,
    });

    return reply
      .code(201)
      .header("Location", `/v1/public/pins/${encodeURIComponent(request.params.slug)}`)
      .send(
        this.messages.build({
          code: "PHOTO_SUBMITTED",
          messageKey:
            result.status === "approved"
              ? "photo.submitted.approved"
              : "photo.submitted.pending",
          lang: this.resolveLang(request),
          data: result,
        })
      );
  };

  public submitNewPin = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const parsed = SubmitNewPinBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "body",
          reason: issue.message,
        }))
      );
    }

    const result = await this.communityService.submitNewPin({
      titlePt: parsed.data.titlePt,
      categorySlug: parsed.data.categorySlug,
      regionSlug: parsed.data.regionSlug ?? null,
      descriptionPt: parsed.data.descriptionPt ?? null,
      x: parsed.data.x,
      y: parsed.data.y,
      actor: request.authUser!,
    });

    return reply
      .code(201)
      .header("Location", `/v1/admin/submissions`)
      .send(
        this.messages.build({
          code: "NEW_PIN_SUBMITTED",
          messageKey:
            result.status === "published"
              ? "pin.submitted.published"
              : "pin.submitted.pending",
          lang: this.resolveLang(request),
          data: result,
        })
      );
  };

  public getPublicProfile = async (
    request: FastifyRequest<{ Params: { username: string } }>,
    reply: FastifyReply
  ) => {
    const profile = await this.communityService.getPublicUserProfile(
      request.params.username
    );
    return reply.code(200).send(
      this.messages.build({
        code: "USER_PUBLIC_PROFILE",
        messageKey: "profile.loaded",
        lang: this.resolveLang(request),
        data: { profile },
      })
    );
  };

  public listPinTips = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const tips = await this.communityService.listPinTips(request.params.slug);
    return reply.code(200).send(
      this.messages.build({
        code: "PIN_TIPS_LIST",
        messageKey: "pin.tip.listed",
        lang: this.resolveLang(request),
        data: { tips, totalCount: tips.length },
      })
    );
  };

  public submitPinTip = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const parsed = SubmitPinTipBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "body",
          reason: issue.message,
        }))
      );
    }

    const tip = await this.communityService.createPinTip({
      pinSlug: request.params.slug,
      content: parsed.data.content,
      actor: request.authUser!,
    });

    return reply
      .code(201)
      .header("Location", `/v1/public/pins/${encodeURIComponent(request.params.slug)}/tips`)
      .send(
        this.messages.build({
          code: "PIN_TIP_CREATED",
          messageKey: "pin.tip.created",
          lang: this.resolveLang(request),
          data: { tip },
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
    const result = await this.communityService.votePinTip(
      tipId,
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "PIN_TIP_VOTED",
        messageKey: "pin.tip.voted",
        lang: this.resolveLang(request),
        data: result,
      })
    );
  };

  private resolveLang(request: FastifyRequest): string {
    return resolveRequestLang(request, this.translator);
  }
}
