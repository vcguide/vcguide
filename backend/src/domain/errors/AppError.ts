export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: string;
  instance: string;
  incidentId: string;
  timestamp: number;
  errors?: unknown;
}

/**
 * Base RFC 9457 Problem Details application exception hierarchy.
 */
export abstract class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly title: string;
  public readonly type: string;
  public readonly errors?: unknown;

  constructor(params: {
    statusCode: number;
    code: string;
    title: string;
    detail: string;
    type?: string;
    errors?: unknown;
  }) {
    super(params.detail);
    this.name = new.target.name;
    this.statusCode = params.statusCode;
    this.code = params.code;
    this.title = params.title;
    this.type = params.type ?? `https://gta6maps.com.br/errors/${params.code.toLowerCase()}`;
    this.errors = params.errors;
  }

  public toProblemDetails(instance: string, incidentId: string): ProblemDetails {
    return {
      type: this.type,
      title: this.title,
      status: this.statusCode,
      detail: this.message,
      code: this.code,
      instance,
      incidentId,
      timestamp: Date.now(),
      ...(this.errors !== undefined ? { errors: this.errors } : {}),
    };
  }
}

export class ValidationError extends AppError {
  constructor(detail = "Dados de entrada inválidos.", errors?: unknown) {
    super({
      statusCode: 400,
      code: "VALIDATION_ERROR",
      title: "Erro de validação",
      detail,
      errors,
    });
  }
}

export class UnauthorizedError extends AppError {
  constructor(detail = "Autenticação obrigatória para acessar este recurso.") {
    super({
      statusCode: 401,
      code: "UNAUTHORIZED",
      title: "Não autenticado",
      detail,
    });
  }
}

export class ForbiddenError extends AppError {
  constructor(detail = "Você não tem permissão para executar esta ação.") {
    super({
      statusCode: 403,
      code: "FORBIDDEN",
      title: "Acesso negado",
      detail,
    });
  }
}

export class NotFoundError extends AppError {
  constructor(detail = "Recurso não encontrado.") {
    super({
      statusCode: 404,
      code: "NOT_FOUND",
      title: "Não encontrado",
      detail,
    });
  }
}

export class ConflictError extends AppError {
  constructor(detail = "Conflito com o estado atual do recurso.") {
    super({
      statusCode: 409,
      code: "CONFLICT",
      title: "Conflito de estado",
      detail,
    });
  }
}

export class RateLimitError extends AppError {
  constructor(detail = "Limite de requisições excedido. Tente novamente em instantes.") {
    super({
      statusCode: 429,
      code: "RATE_LIMIT_EXCEEDED",
      title: "Muitas requisições",
      detail,
    });
  }
}

export class InternalServerError extends AppError {
  constructor(detail = "Erro interno inesperado ao processar a solicitação.") {
    super({
      statusCode: 500,
      code: "INTERNAL_ERROR",
      title: "Erro interno do servidor",
      detail,
    });
  }
}
