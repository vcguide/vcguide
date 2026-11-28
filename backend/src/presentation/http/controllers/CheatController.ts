import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { ValidationError } from "../../../domain/errors/AppError.js";
import type {
  ICheatService,
  IConfigProvider,
  IMessageResponseBuilder,
  ITranslationService,
} from "../../../domain/interfaces/index.js";
import { MessageResponseBuilder } from "../../../shared/messages/MessageResponse.js";
import {
  buildPaginationMeta,
  resolvePaginationBounds,
} from "../helpers/pagination.js";
import { parseOrThrow } from "../helpers/parseOrThrow.js";
import { resolveRequestLang } from "../helpers/resolveRequestLang.js";

export const CheatsQuerySchema = z.object({
  category: z.string().trim().max(48).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

export const CheatSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(120),
});

export const CreateCheatBodySchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/)
    .min(2)
    .max(120),
  titlePt: z.string().trim().min(2).max(160),
  effectPt: z.string().trim().min(4).max(500),
  category: z.string().trim().min(2).max(48),
  codePs5: z.string().trim().max(160).nullable().optional(),
  codeXbox: z.string().trim().max(160).nullable().optional(),
  codePc: z.string().trim().max(160).nullable().optional(),
  phoneNumber: z.string().trim().max(40).nullable().optional(),
  verified: z.boolean().optional(),
});

export const UpdateCheatBodySchema = CreateCheatBodySchema.omit({
  slug: true,
}).partial();

export class CheatController {
  private readonly cheatService: ICheatService;
  private readonly translator: ITranslationService;
  private readonly messages: IMessageResponseBuilder;
  private readonly configProvider?: IConfigProvider;

  constructor(
    cheatService: ICheatService,
    translator: ITranslationService,
    messages?: IMessageResponseBuilder,
    configProvider?: IConfigProvider
  ) {
    this.cheatService = cheatService;
    this.translator = translator;
    this.messages = messages ?? new MessageResponseBuilder(translator);
    this.configProvider = configProvider;
  }

  public listCheats = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const query = parseOrThrow(
      CheatsQuerySchema,
      request.query ?? {},
      this.translator,
      lang,
      "query"
    );

    const allCheats = await this.cheatService.listCheats({
      category: query.category,
      q: query.q,
    });

    const isPaginated = query.page !== undefined || query.limit !== undefined;
    if (isPaginated) {
      const paginationCfg = this.configProvider?.getAppConfig().pagination;
      const { page, limit, offset } = resolvePaginationBounds(
        query.page,
        query.limit,
        paginationCfg?.defaultPageSize ?? 50,
        paginationCfg?.maxPageSize ?? 250
      );
      const sliced = allCheats.slice(offset, offset + limit);
      return reply.code(200).send(
        this.messages.build({
          code: "CHEATS_LIST",
          messageKey: "cheats.list.success",
          lang,
          data: {
            cheats: sliced,
            totalCount: allCheats.length,
            pagination: buildPaginationMeta(page, limit, allCheats.length),
          },
        })
      );
    }

    return reply.code(200).send(
      this.messages.build({
        code: "CHEATS_LIST",
        messageKey: "cheats.list.success",
        lang,
        data: { cheats: allCheats, totalCount: allCheats.length },
      })
    );
  };

  public getCheatBySlug = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      CheatSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const cheat = await this.cheatService.getCheatBySlug(params.slug);
    return reply.code(200).send(
      this.messages.build({
        code: "CHEAT_DETAIL",
        messageKey: "cheats.detail.success",
        lang,
        data: { cheat },
      })
    );
  };

  public createCheat = async (request: FastifyRequest, reply: FastifyReply) => {
    const lang = resolveRequestLang(request, this.translator);
    const body = parseOrThrow(
      CreateCheatBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    const cheat = await this.cheatService.createCheat(body);
    return reply
      .code(201)
      .header("Location", `/v1/public/cheats/${encodeURIComponent(cheat.slug)}`)
      .send(
        this.messages.build({
          code: "ADMIN_CHEAT_CREATED",
          messageKey: "admin.cheats.created",
          lang,
          data: { cheat },
        })
      );
  };

  public updateCheat = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      CheatSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    const body = parseOrThrow(
      UpdateCheatBodySchema,
      request.body ?? {},
      this.translator,
      lang
    );
    if (Object.keys(body).length === 0) {
      throw new ValidationError(undefined, [
        { name: "body", reason: "Informe ao menos um campo para atualizar." },
      ]);
    }
    const cheat = await this.cheatService.updateCheat(params.slug, body);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_CHEAT_UPDATED",
        messageKey: "admin.cheats.updated",
        lang,
        data: { cheat },
      })
    );
  };

  public deleteCheat = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply
  ) => {
    const lang = resolveRequestLang(request, this.translator);
    const params = parseOrThrow(
      CheatSlugParamSchema,
      request.params,
      this.translator,
      lang,
      "params"
    );
    await this.cheatService.deleteCheat(params.slug);
    return reply.code(200).send(
      this.messages.build({
        code: "ADMIN_CHEAT_DELETED",
        messageKey: "admin.cheats.deleted",
        lang,
        data: { deleted: true, slug: params.slug },
      })
    );
  };
}
