import { randomUUID } from "node:crypto";
import type { ErrorAuditContext, IErrorAuditor } from "../interfaces/index.js";
import type { PostgresDatabase } from "../../infrastructure/database/PostgresDatabase.js";
import { logErrors } from "../../infrastructure/database/schema.js";
import { AppError } from "./AppError.js";

/**
 * Persists critical failures into `log_errors` with anti-recursion guard
 * and PostgreSQL FK `23503` fallback (`userId = null`) matching KowaMC/Cofrinho.
 */
export class ErrorAuditor implements IErrorAuditor {
  private readonly database?: PostgresDatabase;
  private isLogging = false;

  constructor(database?: PostgresDatabase) {
    this.database = database;
  }

  public async logError(error: unknown, context: ErrorAuditContext = {}): Promise<string> {
    const incidentId =
      error instanceof AppError ? error.incidentId : randomUUID();

    if (this.isLogging) {
      return incidentId;
    }

    const message = error instanceof Error ? error.message : String(error);
    const errorTrace = error instanceof Error ? error.stack ?? null : null;
    const now = Date.now();

    if (!this.database) {
      console.error("[ErrorAuditor]", { incidentId, message, context, timestamp: now });
      return incidentId;
    }

    this.isLogging = true;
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
        const pgCode = (persistErr as { code?: string })?.code;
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
          fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr),
      });
    } finally {
      this.isLogging = false;
    }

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
    await this.database!.getDb().insert(logErrors).values({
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
      status: "OPEN",
    });
  }
}
