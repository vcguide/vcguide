import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type {
  IMessageResponseBuilder,
  IModerationService,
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

export const SubmissionsQuerySchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const SubmissionIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const ReviewSubmissionBodySchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  moderatorNotes: z.string().trim().max(500).nullable().optional(),
});

export const UpdateSubmissionAdminBodySchema = z
  .object({
    payload: z.record(z.string(), z.unknown()).optional(),
    moderatorNotes: z.string().trim().max(500).nullable().optional(),
  })
  .refine(
    (data) => data.payload !== undefined || data.moderatorNotes !== undefined,
    { message: "Informe payload ou nota de moderação para atualizar." }
  );

export const SubmitNewPinBodySchema = z.object({
  titlePt: z.string().trim().min(3).max(160),
  categorySlug: z.string().trim().min(2).max(120),
  regionSlug: z.string().trim().max(120).nullable().optional(),
  descriptionPt: z.string().trim().max(1000).nullable().optional(),
  x: z.number().finite().min(-16384).max(16384),
  y: z.number().finite().min(-16384).max(16384),
});

export class ModerationController {
  private readonly moderationService: IModerationService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;
  private readonly idempotency?: IdempotencyService;

  constructor(
    moderationService: IModerationService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder,
    idempotency?: IdempotencyService
  ) {
    this.moderationService = moderationService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
    this.idempotency = idempotency;
  }

  public submitNewPin = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      SubmitNewPinBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const run = async () => {
      const result = await this.moderationService.submitNewPin({
        titlePt: body.titlePt,
        categorySlug: body.categorySlug,
        regionSlug: body.regionSlug ?? null,
        descriptionPt: body.descriptionPt ?? null,
        x: body.x,
        y: body.y,
        actor: request.authUser!,
      });

      const location =
        result.status === "published" && result.pinSlug
          ? `/v1/public/pins/${encodeURIComponent(result.pinSlug)}`
          : `/v1/admin/submissions/${result.submissionId}`;

      return {
        statusCode: 201,
        location,
        body: this.messages.build({
          code: "NEW_PIN_SUBMITTED",
          messageKey:
            result.status === "published"
              ? "pin.submitted.published"
              : "pin.submitted.pending",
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
          scope: "new_pin_submit",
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

  public listMySubmissions = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const submissions = await this.moderationService.listUserSubmissions(
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "MY_SUBMISSIONS_LIST",
        messageKey: "community.my_submissions.loaded",
        lang: resolveRequestLang(request, this.translator),
        data: { submissions, totalCount: submissions.length },
      })
    );
  };

  public cancelMySubmission = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const submissionId = Number(request.params.id);
    if (!Number.isInteger(submissionId) || submissionId <= 0) {
      throw new ValidationError();
    }
    await this.moderationService.cancelPendingSubmission(
      submissionId,
      request.authUser!.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "SUBMISSION_CANCELLED",
        messageKey: "submission.cancelled.success",
        lang: resolveRequestLang(request, this.translator),
        data: { cancelled: true, submissionId },
      })
    );
  };

  public listSubmissions = async (
    request: FastifyRequest<{
      Querystring: { status?: string; page?: string; limit?: string };
    }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      SubmissionsQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );

    if (query.page !== undefined || query.limit !== undefined) {
      const { page, limit, offset } = resolvePaginationBounds(
        query.page,
        query.limit,
        50,
        200
      );
      const paged = await this.moderationService.listSubmissionsPaginated({
        status: query.status,
        limit,
        offset,
      });
      return reply.code(200).send(
        this.messages.build({
          code: "SUBMISSIONS_LIST",
          messageKey: "submission.list.success",
          lang,
          data: {
            submissions: paged.items,
            totalCount: paged.total,
            pagination: buildPaginationMeta(page, limit, paged.total),
          },
        })
      );
    }

    const submissions = await this.moderationService.listSubmissions(
      query.status
    );
    return reply.code(200).send(
      this.messages.build({
        code: "SUBMISSIONS_LIST",
        messageKey: "submission.list.success",
        lang,
        data: { submissions, totalCount: submissions.length },
      })
    );
  };

  public getSubmissionById = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const submissionId = Number(request.params.id);
    if (!Number.isInteger(submissionId) || submissionId <= 0) {
      throw new ValidationError();
    }
    const submission =
      await this.moderationService.getSubmissionById(submissionId);
    return reply.code(200).send(
      this.messages.build({
        code: "SUBMISSION_DETAIL",
        messageKey: "submission.detail.success",
        lang: resolveRequestLang(request, this.translator),
        data: { submission },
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

    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      ReviewSubmissionBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const run = async () => {
      const submission = await this.moderationService.reviewSubmission({
        submissionId,
        decision: body.decision,
        reviewerUserId: request.authUser!.id,
        moderatorNotes: body.moderatorNotes ?? null,
      });

      return {
        statusCode: 200,
        body: this.messages.build({
          code: "SUBMISSION_REVIEWED",
          messageKey: "submission.reviewed.success",
          lang,
          messageParams: { status: submission.status },
          data: { submission },
        }),
      };
    };

    if (this.idempotency) {
      await this.idempotency.execute(
        request,
        reply,
        {
          scope: `submission_review:${submissionId}`,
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

  public updateSubmissionAdmin = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const submissionId = Number(request.params.id);
    if (!Number.isInteger(submissionId) || submissionId <= 0) {
      throw new ValidationError();
    }
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      UpdateSubmissionAdminBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const submission = await this.moderationService.updateSubmissionAdmin({
      submissionId,
      payload: body.payload,
      moderatorNotes: body.moderatorNotes,
    });

    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_SUBMISSION_UPDATED",
        messageKey: "admin.catalog.updated",
        lang,
        data: { submission },
      })
    );
  };

  public deleteSubmissionAdmin = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const submissionId = Number(request.params.id);
    if (!Number.isInteger(submissionId) || submissionId <= 0) {
      throw new ValidationError();
    }
    const lang = resolveRequestLang(request, this.translator);
    await this.moderationService.deleteSubmissionAdmin(submissionId);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_SUBMISSION_DELETED",
        messageKey: "admin.catalog.deleted",
        lang,
        data: { deleted: true, id: submissionId },
      })
    );
  };
}
