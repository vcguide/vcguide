import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { extractPgErrorCode } from "../../infrastructure/database/pgErrors.js";
import type {
  ErrorAuditContext,
  IErrorAuditor,
  IErrorLogRepository,
} from "../interfaces/index.js";
import { AppError } from "./AppError.js";

/**
 * Persists critical failures into `log_errors` via `IErrorLogRepository` with
 * per-execution-context anti-recursion guard (`AsyncLocalStorage`) and
 * PostgreSQL FK `23503` fallback (`userId = null`).
 */
export class ErrorAuditor implements IErrorAuditor {
  private readonly repo?: IErrorLogRepository;
  private readonly auditScope = new AsyncLocalStorage<boolean>();

  constructor(repo?: IErrorLogRepository) {
    this.repo = repo;
  }

  public async logError(
    error: unknown,
    context: ErrorAuditContext = {}
  ): Promise<string> {
    const incidentId =
      error instanceof AppError ? error.incidentId : randomUUID();

    if (this.auditScope.getStore() === true) {
      return incidentId;
    }

    const message = error instanceof Error ? error.message : String(error);
    const errorTrace = error instanceof Error ? error.stack ?? null : null;
    const now = Date.now();

    if (!this.repo) {
      console.error("[ErrorAuditor]", {
        incidentId,
        message,
        context,
        timestamp: now,
      });
      return incidentId;
    }

    await this.auditScope.run(true, async () => {
      try {
        const targetUserId =
          typeof context.userId === "number" && context.userId > 0
            ? context.userId
            : null;

        try {
          await this.insertErrorRow(
            incidentId,
            targetUserId,
            message,
            errorTrace,
            now,
            context
          );
        } catch (persistErr: unknown) {
          const pgCode = extractPgErrorCode(persistErr);
          if (targetUserId !== null && pgCode === "23503") {
            await this.insertErrorRow(
              incidentId,
              null,
              message,
              errorTrace,
              now,
              context
            );
          } else {
            throw persistErr;
          }
        }
      } catch (fallbackErr) {
        console.error("[ErrorAuditor:Fallback]", {
          incidentId,
          originalMessage: message,
          persistError:
            fallbackErr instanceof Error
              ? fallbackErr.message
              : String(fallbackErr),
        });
      }
    });

    return incidentId;
  }

  private async insertErrorRow(
    incidentId: string,
    userId: number | null,
    message: string,
    errorTrace: string | null,
    timestamp: number,
    context: ErrorAuditContext
  ): Promise<void> {
    await this.repo!.insertErrorLog({
      incidentId,
      userId,
      message,
      code: context.code ?? "INTERNAL_ERROR",
      statusCode: context.statusCode ?? 500,
      errorTrace,
      contextData: {
        requestUrl: context.requestUrl,
        method: context.method,
        ...(context.extra ?? {}),
      },
      timestamp,
    });
  }
}
