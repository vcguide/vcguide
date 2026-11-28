import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { UnauthorizedError, ValidationError } from "../../../domain/errors/AppError.js";
import type {
  IChecklistService,
  IMessageResponseBuilder,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import type { IdempotencyService } from "../../../infrastructure/http/IdempotencyService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const SyncChecklistBodySchema = z.object({
  localPinIds: z.array(z.number().int().positive()).max(10_000),
  mode: z.enum(["merge", "replace_cloud", "cloud_only"]).default("merge"),
});

export const ChecklistPinIdParamSchema = z.object({
  pinId: z.coerce.number().int().positive(),
});

export class ChecklistController {
  private readonly checklistService: IChecklistService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;
  private readonly idempotency?: IdempotencyService;

  constructor(
    checklistService: IChecklistService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder,
    idempotency?: IdempotencyService
  ) {
    this.checklistService = checklistService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
    this.idempotency = idempotency;
  }

  public getChecklist = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }

    const result = await this.checklistService.getChecklist(request.authUser.id);
    return reply.code(200).send(
      this.messages.build({
        code: "CHECKLIST_FETCHED",
        messageKey: "checklist.loaded",
        lang: resolveRequestLang(request, this.translator),
        data: result,
      })
    );
  };

  public syncChecklist = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }

    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      SyncChecklistBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const runSync = async () => {
      const result = await this.checklistService.syncChecklist(
        request.authUser!.id,
        body.localPinIds,
        body.mode
      );
      return {
        statusCode: 200,
        body: this.messages.build({
          code: "CHECKLIST_SYNCED",
          messageKey: "checklist.synced",
          messageParams: { totalCount: result.totalCount },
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
          scope: "checklist_sync",
          actorKey: String(request.authUser.id),
          payload: body,
        },
        runSync
      );
      return;
    }

    const out = await runSync();
    return reply.code(out.statusCode).send(out.body);
  };

  public markPin = async (
    request: FastifyRequest<{ Params: { pinId: string } }>,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }

    const pinId = Number(request.params.pinId);
    if (!Number.isInteger(pinId) || pinId <= 0) {
      throw new ValidationError("ID de pino inválido.");
    }

    const result = await this.checklistService.markFound(
      request.authUser.id,
      pinId
    );
    return reply.code(200).send(
      this.messages.build({
        code: "CHECKLIST_MARKED",
        messageKey: "checklist.marked",
        lang: resolveRequestLang(request, this.translator),
        data: result,
      })
    );
  };

  public unmarkPin = async (
    request: FastifyRequest<{ Params: { pinId: string } }>,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }

    const pinId = Number(request.params.pinId);
    if (!Number.isInteger(pinId) || pinId <= 0) {
      throw new ValidationError("ID de pino inválido.");
    }

    const result = await this.checklistService.unmarkFound(
      request.authUser.id,
      pinId
    );
    return reply.code(200).send(
      this.messages.build({
        code: "CHECKLIST_UNMARKED",
        messageKey: "checklist.unmarked",
        lang: resolveRequestLang(request, this.translator),
        data: result,
      })
    );
  };

  public clearChecklist = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError();
    }

    const result = await this.checklistService.clearChecklist(
      request.authUser.id
    );
    return reply.code(200).send(
      this.messages.build({
        code: "CHECKLIST_CLEARED",
        messageKey: "checklist.cleared",
        lang: resolveRequestLang(request, this.translator),
        data: result,
      })
    );
  };
}
