import type { FastifyInstance } from "fastify";
import {
  AppError,
  InternalServerError,
  NotFoundError,
  PayloadTooLargeError,
  RateLimitError,
  UnsupportedMediaTypeError,
  ValidationError,
} from "../../domain/errors/AppError.js";
import type {
  IErrorAuditor,
  ITranslationService,
} from "../../domain/interfaces/index.js";
import { resolveRequestLang } from "./helpers/resolveRequestLang.js";

/**
 * Registers Fastify's global 404 NotFound and RFC 9457 Problem Details error handlers,
 * auditing unexpected 5xx incidents to `log_errors` via `IErrorAuditor`.
 */
export function registerGlobalErrorHandlers(
  app: FastifyInstance,
  translator: ITranslationService,
  errorAuditor: IErrorAuditor
): void {
  app.setNotFoundHandler(async (request, reply) => {
    const lang = resolveRequestLang(request, translator);
    const notFound = new NotFoundError();
    return reply
      .code(404)
      .type("application/problem+json")
      .send(notFound.toProblemDetails(request.url, translator, lang));
  });

  app.setErrorHandler(async (error, request, reply) => {
    const lang = resolveRequestLang(request, translator);

    if (error instanceof AppError) {
      let auditedIncidentId: string | undefined;
      if (error.statusCode >= 500) {
        auditedIncidentId = await errorAuditor.logError(error, {
          userId: request.authUser?.id ?? null,
          requestUrl: request.url,
          method: request.method,
          statusCode: error.statusCode,
          code: error.code,
        });
      }
      const problem = error.toProblemDetails(
        request.url,
        translator,
        lang,
        auditedIncidentId
      );
      return reply
        .code(error.statusCode)
        .type("application/problem+json")
        .send(problem);
    }

    const fastifyStatus =
      typeof (error as { statusCode?: unknown }).statusCode === "number"
        ? (error as { statusCode: number }).statusCode
        : undefined;

    if (fastifyStatus !== undefined && fastifyStatus >= 400 && fastifyStatus < 500) {
      if (fastifyStatus === 429) {
        const rl = new RateLimitError();
        return reply
          .code(429)
          .type("application/problem+json")
          .send(rl.toProblemDetails(request.url, translator, lang));
      }

      if (fastifyStatus === 413) {
        const tooLarge = new PayloadTooLargeError();
        return reply
          .code(413)
          .type("application/problem+json")
          .send(tooLarge.toProblemDetails(request.url, translator, lang));
      }

      if (fastifyStatus === 415) {
        const unsupported = new UnsupportedMediaTypeError();
        return reply
          .code(415)
          .type("application/problem+json")
          .send(unsupported.toProblemDetails(request.url, translator, lang));
      }

      const errMessage =
        error instanceof Error ? error.message : "Requisição inválida.";
      const validation = new ValidationError(errMessage);
      const problem = {
        ...validation.toProblemDetails(request.url, translator, lang),
        status: fastifyStatus,
        detail: errMessage,
      };
      return reply
        .code(fastifyStatus)
        .type("application/problem+json")
        .send(problem);
    }

    const incidentId = await errorAuditor.logError(error, {
      userId: request.authUser?.id ?? null,
      requestUrl: request.url,
      method: request.method,
      statusCode: 500,
      code: "INTERNAL_ERROR",
    });

    const internal = new InternalServerError();
    return reply
      .code(500)
      .type("application/problem+json")
      .send(internal.toProblemDetails(request.url, translator, lang, incidentId));
  });
}
