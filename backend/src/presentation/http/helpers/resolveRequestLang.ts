import type { FastifyRequest } from "fastify";
import type { ITranslationService } from "../../../domain/interfaces/index.js";

/**
 * Resolves the preferred language from `X-Language` or `Accept-Language` headers.
 */
export function resolveRequestLang(
  request: FastifyRequest,
  translator: ITranslationService
): string {
  const header =
    (request.headers["x-language"] as string | undefined) ??
    request.headers["accept-language"];
  return translator.resolveLanguage(header);
}
