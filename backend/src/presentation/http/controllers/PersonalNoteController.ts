import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { UnauthorizedError } from "../../../domain/errors/AppError.js";
import type {
  IMessageResponseBuilder,
  IPersonalNoteService,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const PersonalNoteTargetTypeSchema = z.enum([
  "pin",
  "outfit",
  "vehicle",
  "easter_egg",
  "cheat",
]);

export const ListPersonalNotesQuerySchema = z.object({
  targetType: PersonalNoteTargetTypeSchema.optional(),
});

export const PersonalNoteTargetParamsSchema = z.object({
  targetType: PersonalNoteTargetTypeSchema,
  targetSlug: z.string().trim().min(1).max(180),
});

export const UpsertPersonalNoteBodySchema = z.object({
  content: z.string().trim().min(1).max(1000),
  targetTitle: z.string().trim().max(200).nullable().optional(),
});

export class PersonalNoteController {
  private readonly noteService: IPersonalNoteService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;

  constructor(
    noteService: IPersonalNoteService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder
  ) {
    this.noteService = noteService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
  }

  public listNotes = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      ListPersonalNotesQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );
    const notes = await this.noteService.listNotes(
      request.authUser.id,
      query.targetType
    );
    return reply.code(200).send(
      this.messages.build({
        code: "PERSONAL_NOTES_LIST",
        messageKey: "notes.listed",
        lang,
        data: { notes, totalCount: notes.length },
      })
    );
  };

  public upsertNote = async (
    request: FastifyRequest<{
      Params: { targetType: string; targetSlug: string };
    }>,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      PersonalNoteTargetParamsSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      UpsertPersonalNoteBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );

    const note = await this.noteService.upsertNote({
      userId: request.authUser.id,
      targetType: params.targetType,
      targetSlug: params.targetSlug,
      targetTitle: body.targetTitle ?? null,
      content: body.content,
    });

    return reply.code(200).send(
      this.messages.build({
        code: "PERSONAL_NOTE_SAVED",
        messageKey: "notes.saved",
        lang,
        data: { note },
      })
    );
  };

  public deleteNote = async (
    request: FastifyRequest<{
      Params: { targetType: string; targetSlug: string };
    }>,
    reply: FastifyReply
  ) => {
    if (!request.authUser) {
      throw new UnauthorizedError("auth.error.unauthorized");
    }
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      PersonalNoteTargetParamsSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    await this.noteService.deleteNote(
      request.authUser.id,
      params.targetType,
      params.targetSlug
    );

    return reply.code(200).send(
      this.messages.build({
        code: "PERSONAL_NOTE_DELETED",
        messageKey: "notes.deleted",
        lang,
        data: {
          deleted: true,
          targetType: params.targetType,
          targetSlug: params.targetSlug,
        },
      })
    );
  };
}
