import { ApiProblemError } from "@/services/api/HttpClient";
import type { InvalidParamDto } from "@/types/config";

export interface NormalizedUiError {
  title: string;
  message: string;
  code: string;
  status: number;
  incidentId?: string;
  invalidParams?: InvalidParamDto[];
  context?: Record<string, unknown>;
}

export type TranslateFn = (
  key: string,
  defaultValue?: string,
  params?: Record<string, string | number>
) => string;

/**
 * Normalizes RFC 9457 Problem Details and unexpected runtime errors into
 * consistent, translatable UI alert payloads with incident traceability.
 */
export class ErrorMapper {
  public static normalize(
    error: unknown,
    t?: TranslateFn
  ): NormalizedUiError {
    if (error instanceof ApiProblemError) {
      const { problem } = error;
      const contextParams: Record<string, string | number> = {};
      if (problem.context) {
        for (const [k, v] of Object.entries(problem.context)) {
          if (typeof v === "string" || typeof v === "number") {
            contextParams[k] = v;
          }
        }
      }
      const hasParams = Object.keys(contextParams).length > 0;
      const translated =
        problem.messageKey && t
          ? t(
              problem.messageKey,
              problem.detail,
              hasParams ? contextParams : undefined
            )
          : problem.detail;
      const detail = /\{[a-zA-Z0-9_]+\}/.test(translated)
        ? problem.detail
        : translated;

      return {
        title: problem.title,
        message: detail,
        code: problem.code,
        status: problem.status,
        incidentId: problem.incidentId,
        invalidParams: problem.invalidParams,
        context: problem.context,
      };
    }

    if (error instanceof Error) {
      return {
        title: t ? t("error.internal.title", "Erro inesperado") : "Erro inesperado",
        message: error.message,
        code: "CLIENT_ERROR",
        status: 500,
      };
    }

    return {
      title: t ? t("error.internal.title", "Erro inesperado") : "Erro inesperado",
      message: t
        ? t("error.internal.detail", "Ocorreu um erro inesperado.")
        : "Ocorreu um erro inesperado.",
      code: "UNKNOWN_ERROR",
      status: 500,
    };
  }
}
