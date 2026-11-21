import { ApiProblemError } from "@/services/api/HttpClient";
import type { InvalidParamDto } from "@/types/config";

export interface NormalizedUiError {
  title: string;
  message: string;
  code: string;
  status: number;
  incidentId?: string;
  invalidParams?: InvalidParamDto[];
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
      const detail =
        problem.messageKey && t
          ? t(problem.messageKey, problem.detail)
          : problem.detail;

      return {
        title: problem.title,
        message: detail,
        code: problem.code,
        status: problem.status,
        incidentId: problem.incidentId,
        invalidParams: problem.invalidParams,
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
