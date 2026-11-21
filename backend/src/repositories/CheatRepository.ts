import type {
  CheatCodeRecord,
  ICheatRepository,
} from "../domain/interfaces/index.js";
import type { PostgresDatabase } from "../infrastructure/database/PostgresDatabase.js";
import { cheatCodes } from "../infrastructure/database/schema.js";

/**
 * Drizzle/PostgreSQL implementation of `ICheatRepository`.
 */
export class CheatRepository implements ICheatRepository {
  private readonly database: PostgresDatabase;

  constructor(database: PostgresDatabase) {
    this.database = database;
  }

  public async listAll(): Promise<CheatCodeRecord[]> {
    const db = this.database.getDb();
    return db.select().from(cheatCodes).orderBy(cheatCodes.id);
  }
}
