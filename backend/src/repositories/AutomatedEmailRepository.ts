import { asc, eq, sql } from "drizzle-orm";
import type {
  AutomatedEmailRecipientRow,
  AutomatedEmailTemplateRecord,
  IAppDatabase,
  IAutomatedEmailRepository,
} from "../domain/interfaces/index.js";
import {
  automatedEmailTemplates,
  pins,
  userChecklists,
  users,
} from "../infrastructure/database/schema.js";

function mapTemplateRow(
  row: typeof automatedEmailTemplates.$inferSelect
): AutomatedEmailTemplateRecord {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    subject: row.subject,
    htmlBody: row.htmlBody,
    enabled: row.enabled,
    scheduleCron: row.scheduleCron ?? null,
    lastTestSentAt: row.lastTestSentAt ?? null,
    lastBroadcastAt: row.lastBroadcastAt ?? null,
    lastBroadcastCount: row.lastBroadcastCount,
    updatedByUserId: row.updatedByUserId ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Drizzle/PostgreSQL repository for editable automated email templates and
 * zero-N+1 broadcast recipient progress snapshots.
 */
export class AutomatedEmailRepository implements IAutomatedEmailRepository {
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
    this.database = database;
  }

  public async listTemplates(): Promise<AutomatedEmailTemplateRecord[]> {
    const rows = await this.database
      .getDb()
      .select()
      .from(automatedEmailTemplates)
      .orderBy(asc(automatedEmailTemplates.id));

    return rows.map(mapTemplateRow);
  }

  public async findBySlug(
    slug: string
  ): Promise<AutomatedEmailTemplateRecord | null> {
    const clean = slug.trim().toLowerCase();
    const rows = await this.database
      .getDb()
      .select()
      .from(automatedEmailTemplates)
      .where(sql`LOWER(${automatedEmailTemplates.slug}) = ${clean}`)
      .limit(1);

    const row = rows[0];
    return row ? mapTemplateRow(row) : null;
  }

  public async updateTemplate(
    slug: string,
    input: {
      name?: string;
      description?: string;
      subject: string;
      htmlBody: string;
      enabled?: boolean;
      updatedByUserId: number;
      updatedAt: number;
    }
  ): Promise<AutomatedEmailTemplateRecord | null> {
    const clean = slug.trim().toLowerCase();
    const updated = await this.database
      .getDb()
      .update(automatedEmailTemplates)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        subject: input.subject,
        htmlBody: input.htmlBody,
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        updatedByUserId: input.updatedByUserId,
        updatedAt: input.updatedAt,
      })
      .where(sql`LOWER(${automatedEmailTemplates.slug}) = ${clean}`)
      .returning();

    const row = updated[0];
    return row ? mapTemplateRow(row) : null;
  }

  public async markTestSent(slug: string, sentAt: number): Promise<void> {
    const clean = slug.trim().toLowerCase();
    await this.database
      .getDb()
      .update(automatedEmailTemplates)
      .set({
        lastTestSentAt: sentAt,
        updatedAt: sentAt,
      })
      .where(sql`LOWER(${automatedEmailTemplates.slug}) = ${clean}`);
  }

  public async markBroadcastSent(
    slug: string,
    sentAt: number,
    sentCount: number
  ): Promise<void> {
    const clean = slug.trim().toLowerCase();
    await this.database
      .getDb()
      .update(automatedEmailTemplates)
      .set({
        lastBroadcastAt: sentAt,
        lastBroadcastCount: Math.max(0, Math.round(sentCount)),
        updatedAt: sentAt,
      })
      .where(sql`LOWER(${automatedEmailTemplates.slug}) = ${clean}`);
  }

  public async getPublishedPinsCount(): Promise<number> {
    const rows = await this.database
      .getDb()
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(pins)
      .where(eq(pins.status, "published"));

    return rows[0]?.count ?? 0;
  }

  public async getUserPinsFound(userId: number): Promise<number> {
    const rows = await this.database
      .getDb()
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(userChecklists)
      .innerJoin(pins, eq(pins.id, userChecklists.pinId))
      .where(
        sql`${userChecklists.userId} = ${userId} AND ${pins.status} = 'published'`
      );

    return rows[0]?.count ?? 0;
  }

  public async countBroadcastRecipients(): Promise<number> {
    const rows = await this.database
      .getDb()
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(users)
      .where(sql`${users.status} IN ('active', 'pending_verification')`);

    return rows[0]?.count ?? 0;
  }

  public async listBroadcastRecipients(): Promise<
    AutomatedEmailRecipientRow[]
  > {
    const result = await this.database.getDb().execute(sql`
      SELECT
        u.id AS user_id,
        u.username,
        u.display_name,
        u.email,
        u.preferred_language,
        COUNT(p.id)::int AS pins_found
      FROM users u
      LEFT JOIN user_checklists uc ON uc.user_id = u.id
      LEFT JOIN pins p ON p.id = uc.pin_id AND p.status = 'published'
      WHERE u.status IN ('active', 'pending_verification')
        AND COALESCE(TRIM(u.email), '') <> ''
      GROUP BY u.id, u.username, u.display_name, u.email, u.preferred_language
      ORDER BY u.id ASC
    `);

    const rows = (result.rows ?? []) as Array<{
      user_id: number | string;
      username: string;
      display_name: string | null;
      email: string;
      preferred_language: string;
      pins_found: number | string;
    }>;

    return rows.map((row) => ({
      userId: Number(row.user_id),
      username: row.username,
      displayName: row.display_name ?? null,
      email: row.email,
      preferredLanguage: row.preferred_language || "pt-BR",
      pinsFound: Number(row.pins_found) || 0,
    }));
  }
}
