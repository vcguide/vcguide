import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type {
  IMessageResponseBuilder,
  IProgressService,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const ProgressDomainEnum = z.enum([
  "track",
  "collectible_set",
  "vehicle_collection",
  "wildlife",
  "trophy",
  "challenge",
  "story_mission",
  "ending",
]);

export const ProgressQuerySchema = z.object({
  saveSlotId: z.coerce.number().int().positive().optional(),
});

export const SaveSlotIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const ShareSlugParamSchema = z.object({
  shareSlug: z.string().trim().min(4).max(48),
});

export const CreateSaveSlotBodySchema = z.object({
  name: z.string().trim().min(1).max(60),
  isPublic: z.boolean().optional(),
});

export const UpdateSaveSlotBodySchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  isDefault: z.boolean().optional(),
  isPublic: z.boolean().optional(),
});

export const ProgressEntrySchema = z.object({
  domainType: ProgressDomainEnum,
  itemSlug: z.string().trim().min(1).max(160),
  completedCount: z.number().int().min(0).max(100000),
  completed: z.boolean(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const UpsertProgressEntryBodySchema = ProgressEntrySchema.extend({
  saveSlotId: z.coerce.number().int().positive().optional(),
});

export const SyncProgressBodySchema = z.object({
  saveSlotId: z.coerce.number().int().positive().optional(),
  entries: z.array(ProgressEntrySchema).max(1000),
});

export class ProgressController {
  private readonly service: IProgressService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;

  constructor(
    service: IProgressService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder
  ) {
    this.service = service;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
  }

  public getCatalog = async (request: FastifyRequest, reply: FastifyReply) => {
    const catalog = await this.service.getCatalog();
    return reply
      .header("Cache-Control", "public, max-age=300, stale-while-revalidate=600")
      .code(200)
      .send(
        this.messages.build({
          code: "PROGRESS_CATALOG_LOADED",
          messageKey: "progress.catalog.loaded",
          lang: resolveRequestLang(request, this.translator),
          data: catalog,
        })
      );
  };

  public getSharedProgress = async (
    request: FastifyRequest<{ Params: { shareSlug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      ShareSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const shared = await this.service.getSharedProgress(params.shareSlug);
    return reply.code(200).send(
      this.messages.build({
        code: "PROGRESS_SHARED_LOADED",
        messageKey: "progress.loaded",
        lang,
        data: shared,
      })
    );
  };

  public listSaveSlots = async (request: FastifyRequest, reply: FastifyReply) => {
    const slots = await this.service.listSaveSlots(request.authUser!.id);
    return reply.code(200).send(
      this.messages.build({
        code: "PROGRESS_SAVES_LISTED",
        messageKey: "progress.saves.loaded",
        lang: resolveRequestLang(request, this.translator),
        data: { saveSlots: slots },
      })
    );
  };

  public createSaveSlot = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      CreateSaveSlotBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const saveSlot = await this.service.createSaveSlot(request.authUser!.id, body);
    return reply.code(201).send(
      this.messages.build({
        code: "PROGRESS_SAVE_CREATED",
        messageKey: "progress.save.created",
        lang,
        data: { saveSlot },
      })
    );
  };

  public updateSaveSlot = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      SaveSlotIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      UpdateSaveSlotBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const saveSlot = await this.service.updateSaveSlot(
      request.authUser!.id,
      params.id,
      body
    );
    return reply.code(200).send(
      this.messages.build({
        code: "PROGRESS_SAVE_UPDATED",
        messageKey: "progress.save.updated",
        lang,
        data: { saveSlot },
      })
    );
  };

  public deleteSaveSlot = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      SaveSlotIdParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    await this.service.deleteSaveSlot(request.authUser!.id, params.id);
    return reply.code(200).send(
      this.messages.build({
        code: "PROGRESS_SAVE_DELETED",
        messageKey: "progress.save.deleted",
        lang,
        data: { deleted: true },
      })
    );
  };

  public getUserProgress = async (
    request: FastifyRequest,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      ProgressQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );
    const progress = await this.service.getUserProgress(
      request.authUser!.id,
      query.saveSlotId
    );
    return reply.code(200).send(
      this.messages.build({
        code: "PROGRESS_LOADED",
        messageKey: "progress.loaded",
        lang,
        data: progress,
      })
    );
  };

  public upsertEntry = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      UpsertProgressEntryBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const progress = await this.service.upsertEntry(
      request.authUser!.id,
      body.saveSlotId,
      {
        domainType: body.domainType,
        itemSlug: body.itemSlug,
        completedCount: body.completedCount,
        completed: body.completed,
        metadata: body.metadata,
      }
    );
    return reply.code(200).send(
      this.messages.build({
        code: "PROGRESS_ENTRY_SAVED",
        messageKey: "progress.saved",
        lang,
        data: progress,
      })
    );
  };

  public syncProgress = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      SyncProgressBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const progress = await this.service.syncProgress(
      request.authUser!.id,
      body.saveSlotId,
      body.entries
    );
    return reply.code(200).send(
      this.messages.build({
        code: "PROGRESS_SYNCED",
        messageKey: "progress.synced",
        lang,
        data: progress,
      })
    );
  };
}
