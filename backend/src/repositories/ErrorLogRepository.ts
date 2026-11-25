import type {
  ErrorLogInsertInput,
  IErrorLogRepository,
} from "../domain/interfaces/index.js";
import type { PostgresDatabase } from "../infrastructure/database/PostgresDatabase.js";
import { logErrors } from "../infrastructure/database/schema.js";

export class ErrorLogRepository implements IErrorLogRepository {
  private readonly database: PostgresDatabase;

  constructor(database: PostgresDatabase) {
    this.database = database;
  }

  public async insertErrorLog(input: ErrorLogInsertInput): Promise<void> {
    await this.database.getDb().insert(logErrors).values({
      incidentId: input.incidentId,
      userId: input.userId,
      message: input.message,
      code: input.code,
      statusCode: input.statusCode,
      errorTrace: input.errorTrace,
      contextData: input.contextData,
      timestamp: input.timestamp,
      status: "OPEN",
    });
  }
}
