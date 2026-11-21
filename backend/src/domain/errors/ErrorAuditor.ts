import { randomUUID } from "node:crypto";
import type { ErrorAuditContext, IErrorAuditor } from "../interfaces/index.js";
import type { PostgresDatabase } from "../../infrastructure/database/PostgresDatabase.js";
import { logErrors } from "../../infrastructure/database/schema.js";

/**
 * Persists critical application failures into `log_errors` with a unique
 * `incidentId` UUID and gracefully degrades to structured console logging.
 */
export class ErrorAuditor implements IErrorAuditor {
  private readonly database?: PostgresDatabase;

  constructor(database?: PostgresDatabase) {
    this.database = database;
  }

  public async logError(error: unknown, context: ErrorAuditContext = {}): Promise<string> {
    const incidentId = randomUUID();
    const message = error instanceof Error ? error.message : String(error);
    const errorTrace = error instanceof Error ? error.stack ?? null : null;
    const now = Date.now();

    if (!this.database) {
      console.error("[ErrorAuditor]", { incidentId, message, context, timestamp: now });
      return incidentId;
    }

    try {
      await this.database.getDb().insert(logErrors).values({
        incidentId,
        userId: context.userId ?? null,
        message,
        code: context.code ?? "INTERNAL_ERROR",
        statusCode: context.statusCode ?? 500,
        errorTrace,
        contextData: {
          requestUrl: context.requestUrl,
          method: context.method,
          ...(context.extra ?? {}),
        },
        timestamp: now,
        status: "OPEN",
      });
    } catch (persistError) {
      console.error("[ErrorAuditor:Fallback]", {
        incidentId,
        originalMessage: message,
        persistError: persistError instanceof Error ? persistError.message : persistError,
      });
    }

    return incidentId;
  }
}
