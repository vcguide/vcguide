import { randomUUID } from "node:crypto";
import type { ITranslationService } from "../interfaces/index.js";

export interface InvalidParam {
  name: string;
  reason: string;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: string;
  messageKey: string;
  instance: string;
  incidentId: string;
  timestamp: number;
  invalidParams?: InvalidParam[];
  context?: Record<string, unknown>;
}

export interface AppErrorOptions {
  statusCode: number;
  code: string;
  titleKey: string;
  messageKey?: string;
  messageParams?: Record<string, string | number>;
  detail: string;
  type?: string;
  invalidParams?: InvalidParam[];
  context?: Record<string, unknown>;
  cause?: unknown;
  preserveExplicitDetail?: boolean;
}

/**
 * Base RFC 9457 Problem Details exception hierarchy with automatic incidentId
 * generation, epoch ms timestamp, and JSON-only i18n message resolution.
 */
export abstract class AppError extends Error {
  public readonly incidentId: string;
  public readonly statusCode: number;
  public readonly code: string;
  public readonly titleKey: string;
  public readonly messageKey: string;
  public readonly messageParams?: Record<string, string | number>;
  public readonly type: string;
  public readonly timestamp: number;
  public readonly invalidParams?: InvalidParam[];
  public readonly context?: Record<string, unknown>;
  private readonly preserveExplicitDetail: boolean;

  constructor(options: AppErrorOptions) {
    super(options.detail);
    this.name = new.target.name;
    this.incidentId = randomUUID();
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.titleKey = options.titleKey;
    this.messageKey = options.messageKey ?? options.titleKey;
    this.messageParams = options.messageParams;
    this.type =
      options.type ??
      `https://vcguide.com.br/errors/${options.code.toLowerCase().replace(/_/g, "-")}`;
    this.timestamp = Date.now();
    this.invalidParams = options.invalidParams;
    this.context = options.context;
    this.preserveExplicitDetail = options.preserveExplicitDetail ?? false;

    if (options.cause !== undefined) {
      this.cause = options.cause;
    }
  }

  public toProblemDetails(
    instance: string,
    translator?: ITranslationService,
    lang?: string,
    overrideIncidentId?: string
  ): ProblemDetails {
    const resolvedTitle = translator
      ? translator.t(this.titleKey, lang, undefined, this.titleKey)
      : this.titleKey;
    const resolvedDetail = this.preserveExplicitDetail
      ? this.message
      : translator
        ? translator.t(this.messageKey, lang, this.messageParams, this.message)
        : this.message;

    return {
      type: this.type,
      title: resolvedTitle,
      status: this.statusCode,
      detail: resolvedDetail,
      code: this.code,
      messageKey: this.messageKey,
      instance,
      incidentId: overrideIncidentId ?? this.incidentId,
      timestamp: this.timestamp,
      ...(this.invalidParams ? { invalidParams: this.invalidParams } : {}),
      ...(this.context ? { context: this.context } : {}),
    };
  }
}

const DEFAULT_VALIDATION_DETAIL =
  "Um ou mais campos não atenderam às regras esperadas.";

export class ValidationError extends AppError {
  constructor(
    detail = DEFAULT_VALIDATION_DETAIL,
    invalidParams?: InvalidParam[],
    messageKey = "error.validation.detail",
    messageParams?: Record<string, string | number>,
    context?: Record<string, unknown>
  ) {
    super({
      statusCode: 400,
      code: "VALIDATION_ERROR",
      titleKey: "error.validation.title",
      messageKey,
      messageParams,
      detail,
      invalidParams,
      context,
      preserveExplicitDetail:
        detail !== DEFAULT_VALIDATION_DETAIL &&
        messageKey === "error.validation.detail",
    });
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(
    detail = "O corpo da requisição excede o tamanho máximo permitido.",
    messageKey = "error.payload_too_large.detail"
  ) {
    super({
      statusCode: 413,
      code: "PAYLOAD_TOO_LARGE",
      titleKey: "error.payload_too_large.title",
      messageKey,
      detail,
    });
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor(
    detail = "Tipo de mídia da requisição não suportado.",
    messageKey = "error.unsupported_media_type.detail"
  ) {
    super({
      statusCode: 415,
      code: "UNSUPPORTED_MEDIA_TYPE",
      titleKey: "error.unsupported_media_type.title",
      messageKey,
      detail,
    });
  }
}

export class UnauthorizedError extends AppError {
  constructor(
    messageKey = "auth.error.unauthorized",
    detail = "Autenticação obrigatória ou sessão expirada."
  ) {
    super({
      statusCode: 401,
      code: "UNAUTHORIZED",
      titleKey: "error.unauthorized.title",
      messageKey,
      detail,
    });
  }
}

export class ForbiddenError extends AppError {
  constructor(
    messageKey = "auth.error.forbidden",
    detail = "Você não possui permissão ou cargo suficiente para esta ação.",
    messageParams?: Record<string, string | number>,
    context?: Record<string, unknown>
  ) {
    super({
      statusCode: 403,
      code: "FORBIDDEN",
      titleKey: "error.forbidden.title",
      messageKey,
      messageParams,
      detail,
      context,
    });
  }
}

export class EmailNotVerifiedError extends AppError {
  constructor(email: string) {
    super({
      statusCode: 403,
      code: "EMAIL_NOT_VERIFIED",
      titleKey: "error.forbidden.title",
      messageKey: "auth.error.email_not_verified",
      detail: "Confirme seu e-mail com o código de 6 dígitos enviado antes de entrar.",
      context: {
        email,
        requiresVerification: true,
      },
    });
  }
}

export class NotFoundError extends AppError {
  constructor(
    messageKey = "error.not_found.detail",
    detail = "O recurso solicitado não foi encontrado."
  ) {
    super({
      statusCode: 404,
      code: "NOT_FOUND",
      titleKey: "error.not_found.title",
      messageKey,
      detail,
    });
  }
}

export class ConflictError extends AppError {
  constructor(
    messageKey = "error.conflict.detail",
    detail = "Conflito detectado com um registro já existente.",
    messageParams?: Record<string, string | number>,
    context?: Record<string, unknown>
  ) {
    super({
      statusCode: 409,
      code: "CONFLICT",
      titleKey: "error.conflict.title",
      messageKey,
      messageParams,
      detail,
      context,
    });
  }
}

export class IdempotencyInProgressError extends AppError {
  constructor(
    messageKey = "error.idempotency_in_progress.detail",
    detail = "Já existe uma requisição em processamento com esta Idempotency-Key."
  ) {
    super({
      statusCode: 409,
      code: "IDEMPOTENCY_IN_PROGRESS",
      titleKey: "error.conflict.title",
      messageKey,
      detail,
    });
  }
}

export class IdempotencyKeyReusedError extends AppError {
  constructor(
    messageKey = "error.idempotency_key_reused.detail",
    detail = "A mesma Idempotency-Key foi reutilizada com um payload diferente."
  ) {
    super({
      statusCode: 422,
      code: "IDEMPOTENCY_KEY_REUSED",
      titleKey: "error.validation.title",
      messageKey,
      detail,
    });
  }
}

export class RateLimitError extends AppError {
  constructor(
    messageKey = "error.rate_limit.detail",
    detail = "Limite de requisições excedido. Aguarde alguns segundos e tente novamente.",
    messageParams?: Record<string, string | number>,
    context?: Record<string, unknown>
  ) {
    super({
      statusCode: 429,
      code: "RATE_LIMIT_EXCEEDED",
      titleKey: "error.rate_limit.title",
      messageKey,
      messageParams,
      detail,
      context,
    });
  }
}

export class DatabaseError extends AppError {
  constructor(
    detail = "Falha ao processar operação no banco de dados.",
    cause?: unknown
  ) {
    super({
      statusCode: 500,
      code: "DATABASE_ERROR",
      titleKey: "error.database.title",
      messageKey: "error.database.detail",
      detail,
      cause,
    });
  }
}

export class InternalServerError extends AppError {
  constructor(
    detail = "Ocorreu um erro inesperado. Informe o código de incidente ao suporte.",
    cause?: unknown
  ) {
    super({
      statusCode: 500,
      code: "INTERNAL_ERROR",
      titleKey: "error.internal.title",
      messageKey: "error.internal.detail",
      detail,
      cause,
    });
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(
    messageKey = "error.service_unavailable.detail",
    detail = "Dependência temporariamente indisponível."
  ) {
    super({
      statusCode: 503,
      code: "SERVICE_UNAVAILABLE",
      titleKey: "error.service_unavailable.title",
      messageKey,
      detail,
    });
  }
}
