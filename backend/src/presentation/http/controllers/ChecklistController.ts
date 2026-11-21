import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { UnauthorizedError, ValidationError } from "../../../domain/errors/AppError.js";
import type { ITranslationService } from "../../../domain/interfaces/index.js";
import type { ChecklistService } from "../../../services/ChecklistService.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";

const SyncBodySchema = z.object({
  localPinIds: z.array(z.number().int().positive()).max(10_000),
  mode: z.enum(["merge", "replace_cloud", "cloud_only"]).default("merge"),
});

export class ChecklistController {
  private readonly checklistService: ChecklistService;
  private readonly messages: MessageResponseBuilder;
  private readonly translator: ITranslationService;

  constructor(
    checklistService: ChecklistService,
    translator: ITranslationService
  ) {
    this.checklistService = checklistService;
    this.translator = translator;
    this.messages = new MessageResponseBuilder(translator);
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
        lang: this.resolveLang(request),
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

    const parsed = SyncBodySchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError(
        undefined,
        parsed.error.issues.map((issue) => ({
          name: issue.path.join(".") || "body",
          reason: issue.message,
        }))
      );
    }

    const result = await this.checklistService.syncChecklist(
      request.authUser.id,
      parsed.data.localPinIds,
      parsed.data.mode
    );

    return reply.code(200).send(
      this.messages.build({
        code: "CHECKLIST_SYNCED",
        messageKey: "checklist.synced",
        messageParams: { totalCount: result.totalCount },
        lang: this.resolveLang(request),
        data: result,
      })
    );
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
        lang: this.resolveLang(request),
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
        lang: this.resolveLang(request),
        data: result,
      })
    );
  };

  private resolveLang(request: FastifyRequest): string {
    const header =
      (request.headers["x-language"] as string | undefined) ??
      request.headers["accept-language"];
    return this.translator.resolveLanguage(header);
  }
}
