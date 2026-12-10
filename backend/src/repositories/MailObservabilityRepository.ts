import { sql } from "drizzle-orm";
import type {
  IAppDatabase,
  IMailObservabilityRepository,
  MailDeliveryLogInput,
  MailMailboxSnapshotInput,
  MailServerMessageInput,
} from "../domain/interfaces/index.js";
import {
  mailDeliveryLogs,
  mailMailboxSnapshots,
  mailServerMessages,
} from "../infrastructure/database/schema.js";

const UPSERT_BATCH_SIZE = 100;

function trimNullable(value: string | null | undefined, maxLength: number): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}

/**
 * Persists privacy-safe mail delivery audits and Stalwart JMAP mailbox/message telemetry.
 */
export class MailObservabilityRepository implements IMailObservabilityRepository {
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
    this.database = database;
  }

  public async recordDeliveryLog(input: MailDeliveryLogInput): Promise<void> {
    const db = this.database.getDb();
    await db.insert(mailDeliveryLogs).values({
      direction: input.direction ?? "outbound",
      category: input.category,
      provider: input.provider,
      status: input.status,
      userId: input.userId ?? null,
      fromMailbox: trimNullable(input.fromMailbox, 160),
      recipientDomain: trimNullable(input.recipientDomain, 160),
      recipientHash: trimNullable(input.recipientHash, 64),
      department: trimNullable(input.department, 32),
      language: trimNullable(input.language, 16),
      messageId: trimNullable(input.messageId, 255),
      latencyMs: Math.max(0, Math.round(input.latencyMs)),
      errorMessage: trimNullable(input.errorMessage, 500),
      createdAt: input.createdAt ?? Date.now(),
    });
  }

  public async upsertMailboxSnapshot(input: MailMailboxSnapshotInput): Promise<void> {
    const db = this.database.getDb();
    const accountEmail = input.accountEmail.trim().toLowerCase().slice(0, 160);
    const stalwartAccountId = input.stalwartAccountId.trim().slice(0, 64);
    const lastError = trimNullable(input.lastError, 500);

    await db
      .insert(mailMailboxSnapshots)
      .values({
        stalwartAccountId,
        accountEmail,
        inboxTotal: Math.max(0, Math.round(input.inboxTotal)),
        inboxUnread: Math.max(0, Math.round(input.inboxUnread)),
        sentTotal: Math.max(0, Math.round(input.sentTotal)),
        junkTotal: Math.max(0, Math.round(input.junkTotal)),
        trashTotal: Math.max(0, Math.round(input.trashTotal)),
        draftsTotal: Math.max(0, Math.round(input.draftsTotal)),
        totalEmails: Math.max(0, Math.round(input.totalEmails)),
        lastSyncOk: input.lastSyncOk,
        lastError,
        syncedAt: input.syncedAt,
      })
      .onConflictDoUpdate({
        target: mailMailboxSnapshots.accountEmail,
        set: {
          stalwartAccountId: sql`excluded.stalwart_account_id`,
          inboxTotal: sql`excluded.inbox_total`,
          inboxUnread: sql`excluded.inbox_unread`,
          sentTotal: sql`excluded.sent_total`,
          junkTotal: sql`excluded.junk_total`,
          trashTotal: sql`excluded.trash_total`,
          draftsTotal: sql`excluded.drafts_total`,
          totalEmails: sql`excluded.total_emails`,
          lastSyncOk: sql`excluded.last_sync_ok`,
          lastError: sql`excluded.last_error`,
          syncedAt: sql`excluded.synced_at`,
        },
      });
  }

  public async upsertServerMessagesBatch(
    messages: MailServerMessageInput[]
  ): Promise<number> {
    if (messages.length === 0) return 0;
    const db = this.database.getDb();

    for (let i = 0; i < messages.length; i += UPSERT_BATCH_SIZE) {
      const chunk = messages.slice(i, i + UPSERT_BATCH_SIZE);
      await db
        .insert(mailServerMessages)
        .values(
          chunk.map((msg) => ({
            stalwartAccountId: msg.stalwartAccountId.trim().slice(0, 64),
            stalwartEmailId: msg.stalwartEmailId.trim().slice(0, 128),
            accountEmail: msg.accountEmail.trim().toLowerCase().slice(0, 160),
            direction: msg.direction,
            folderRole: msg.folderRole,
            fromDomain: trimNullable(msg.fromDomain?.toLowerCase(), 160),
            toDomain: trimNullable(msg.toDomain?.toLowerCase(), 160),
            isUnread: msg.isUnread,
            isJunk: msg.isJunk,
            sizeBytes: Math.max(0, Math.round(msg.sizeBytes)),
            receivedAt: msg.receivedAt,
            syncedAt: msg.syncedAt,
          }))
        )
        .onConflictDoUpdate({
          target: [
            mailServerMessages.stalwartAccountId,
            mailServerMessages.stalwartEmailId,
          ],
          set: {
            accountEmail: sql`excluded.account_email`,
            direction: sql`excluded.direction`,
            folderRole: sql`excluded.folder_role`,
            fromDomain: sql`excluded.from_domain`,
            toDomain: sql`excluded.to_domain`,
            isUnread: sql`excluded.is_unread`,
            isJunk: sql`excluded.is_junk`,
            sizeBytes: sql`excluded.size_bytes`,
            receivedAt: sql`excluded.received_at`,
            syncedAt: sql`excluded.synced_at`,
          },
        });
    }

    return messages.length;
  }
}
