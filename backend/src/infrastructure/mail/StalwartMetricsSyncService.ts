import type {
  IMailObservabilityRepository,
  IStalwartMetricsSyncService,
  MailServerMessageInput,
  StalwartSyncResult,
} from "../../domain/interfaces/index.js";

export interface StalwartMetricsSyncServiceOptions {
  jmapUrl: string;
  adminUser: string;
  adminPass: string;
  repo: IMailObservabilityRepository;
  maxMessagesPerAccount?: number;
  requestTimeoutMs?: number;
  fetchFn?: typeof fetch;
}

interface JmapSessionResponse {
  primaryAccounts?: Record<string, string>;
  accounts?: Record<string, { name?: string }>;
}

interface JmapPrincipal {
  id: string;
  name?: string;
  email?: string;
  type?: string;
}

interface JmapMailbox {
  id: string;
  name?: string;
  role?: string | null;
  totalEmails?: number;
  unreadEmails?: number;
}

interface JmapEmailHeaderItem {
  id: string;
  receivedAt?: string;
  mailboxIds?: Record<string, boolean>;
  from?: Array<{ email?: string | null }> | null;
  to?: Array<{ email?: string | null }> | null;
  size?: number;
  keywords?: Record<string, boolean>;
}

interface JmapResponsePayload {
  methodResponses?: Array<[string, Record<string, unknown>, string]>;
}

const DEFAULT_MAX_MESSAGES_PER_ACCOUNT = 200;
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;
const MAX_MAILBOX_CALLS_PER_BATCH = 12;

function extractDomain(emailRaw: string | null | undefined): string | null {
  if (!emailRaw) return null;
  const trimmed = emailRaw.trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf("@");
  if (atIndex === -1 || atIndex === trimmed.length - 1) return null;
  return trimmed.slice(atIndex + 1, atIndex + 1 + 160);
}

function normalizeFolderRole(
  mailboxIds: Record<string, boolean> | undefined,
  roleByMailboxId: Map<string, string>
): MailServerMessageInput["folderRole"] {
  if (!mailboxIds) return "other";
  const roles = new Set<string>();
  for (const [mailboxId, active] of Object.entries(mailboxIds)) {
    if (!active) continue;
    const role = (roleByMailboxId.get(mailboxId) ?? "other").toLowerCase();
    roles.add(role);
  }
  if (roles.has("sent")) return "sent";
  if (roles.has("drafts")) return "drafts";
  if (roles.has("junk")) return "junk";
  if (roles.has("trash")) return "trash";
  if (roles.has("inbox")) return "inbox";
  return "other";
}

function summarizeMailboxes(mailboxes: JmapMailbox[]): {
  inboxTotal: number;
  inboxUnread: number;
  sentTotal: number;
  junkTotal: number;
  trashTotal: number;
  draftsTotal: number;
  totalEmails: number;
  roleById: Map<string, string>;
} {
  let inboxTotal = 0;
  let inboxUnread = 0;
  let sentTotal = 0;
  let junkTotal = 0;
  let trashTotal = 0;
  let draftsTotal = 0;
  let totalEmails = 0;
  const roleById = new Map<string, string>();

  for (const box of mailboxes) {
    const role = (box.role ?? "").toLowerCase();
    const total = Math.max(0, Math.round(Number(box.totalEmails) || 0));
    const unread = Math.max(0, Math.round(Number(box.unreadEmails) || 0));
    totalEmails += total;
    if (role) {
      roleById.set(box.id, role);
    }
    if (role === "inbox") {
      inboxTotal += total;
      inboxUnread += unread;
    } else if (role === "sent") {
      sentTotal += total;
    } else if (role === "junk") {
      junkTotal += total;
    } else if (role === "trash") {
      trashTotal += total;
    } else if (role === "drafts") {
      draftsTotal += total;
    }
  }

  return {
    inboxTotal,
    inboxUnread,
    sentTotal,
    junkTotal,
    trashTotal,
    draftsTotal,
    totalEmails,
    roleById,
  };
}

/**
 * Periodically polls Stalwart JMAP for aggregate mailbox counts and privacy-safe
 * inbound/outbound message metadata (domains, folders, sizes — zero subjects/bodies).
 */
export class StalwartMetricsSyncService implements IStalwartMetricsSyncService {
  private readonly jmapUrl: string;
  private readonly adminUser: string;
  private readonly adminPass: string;
  private readonly repo: IMailObservabilityRepository;
  private readonly maxMessagesPerAccount: number;
  private readonly requestTimeoutMs: number;
  private readonly fetchFn: typeof fetch;
  private syncInFlight = false;

  constructor(options: StalwartMetricsSyncServiceOptions) {
    this.jmapUrl = options.jmapUrl.trim();
    this.adminUser = options.adminUser.trim();
    this.adminPass = options.adminPass;
    this.repo = options.repo;
    this.maxMessagesPerAccount =
      options.maxMessagesPerAccount ?? DEFAULT_MAX_MESSAGES_PER_ACCOUNT;
    this.requestTimeoutMs =
      options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  public isConfigured(): boolean {
    return (
      this.jmapUrl.length > 0 &&
      this.adminUser.length > 0 &&
      this.adminPass.length > 0
    );
  }

  public async syncNow(): Promise<StalwartSyncResult> {
    if (!this.isConfigured()) {
      return {
        configured: false,
        accountsSynced: 0,
        messagesSynced: 0,
        errors: [],
      };
    }

    if (this.syncInFlight) {
      return {
        configured: true,
        accountsSynced: 0,
        messagesSynced: 0,
        errors: ["sync_already_in_progress"],
      };
    }

    this.syncInFlight = true;
    const errors: string[] = [];
    let accountsSynced = 0;
    let messagesSynced = 0;

    try {
      const authHeader = `Basic ${Buffer.from(
        `${this.adminUser}:${this.adminPass}`
      ).toString("base64")}`;

      const primaryAccountId = await this.resolvePrimaryAccountId(authHeader);
      const principals = await this.fetchPrincipals(authHeader, primaryAccountId);
      const mailboxesByAccount = await this.fetchMailboxesForAccounts(
        authHeader,
        principals.map((p) => p.id)
      );

      for (const principal of principals) {
        const accountEmail = (principal.email ?? principal.name ?? "")
          .trim()
          .toLowerCase();
        if (!accountEmail.includes("@")) continue;

        const now = Date.now();
        try {
          const mailboxError = mailboxesByAccount.errors.get(principal.id);
          if (mailboxError) {
            throw new Error(mailboxError);
          }

          const mailboxes = mailboxesByAccount.boxes.get(principal.id) ?? [];
          const summary = summarizeMailboxes(mailboxes);

          await this.repo.upsertMailboxSnapshot({
            stalwartAccountId: principal.id,
            accountEmail,
            inboxTotal: summary.inboxTotal,
            inboxUnread: summary.inboxUnread,
            sentTotal: summary.sentTotal,
            junkTotal: summary.junkTotal,
            trashTotal: summary.trashTotal,
            draftsTotal: summary.draftsTotal,
            totalEmails: summary.totalEmails,
            lastSyncOk: true,
            lastError: null,
            syncedAt: now,
          });
          accountsSynced += 1;

          if (summary.totalEmails > 0) {
            const messages = await this.fetchAccountMessages(
              authHeader,
              principal.id,
              accountEmail,
              summary.roleById,
              now
            );
            if (messages.length > 0) {
              messagesSynced += await this.repo.upsertServerMessagesBatch(messages);
            }
          }
        } catch (err) {
          const message =
            err instanceof Error ? err.message.slice(0, 500) : String(err).slice(0, 500);
          errors.push(`${accountEmail}: ${message}`);
          await this.repo
            .upsertMailboxSnapshot({
              stalwartAccountId: principal.id,
              accountEmail,
              inboxTotal: 0,
              inboxUnread: 0,
              sentTotal: 0,
              junkTotal: 0,
              trashTotal: 0,
              draftsTotal: 0,
              totalEmails: 0,
              lastSyncOk: false,
              lastError: message,
              syncedAt: now,
            })
            .catch(() => undefined);
        }
      }
    } catch (err) {
      errors.push(
        err instanceof Error ? err.message.slice(0, 500) : String(err).slice(0, 500)
      );
    } finally {
      this.syncInFlight = false;
    }

    return {
      configured: true,
      accountsSynced,
      messagesSynced,
      errors,
    };
  }

  private async resolvePrimaryAccountId(authHeader: string): Promise<string> {
    const sessionUrl = this.jmapUrl.replace(/\/jmap\/?$/, "/jmap/session");
    try {
      const response = await this.fetchFn(sessionUrl, {
        method: "GET",
        headers: {
          Authorization: authHeader,
        },
        signal: AbortSignal.timeout(this.requestTimeoutMs),
      });
      if (!response.ok) {
        return "b";
      }
      const data = (await response.json()) as JmapSessionResponse;
      const fromPrimary = data.primaryAccounts?.["urn:ietf:params:jmap:principals"];
      if (fromPrimary) return fromPrimary;
      const accountKeys = Object.keys(data.accounts ?? {});
      return accountKeys[0] ?? "b";
    } catch {
      return "b";
    }
  }

  private async callJmap(
    authHeader: string,
    using: string[],
    methodCalls: unknown[][]
  ): Promise<JmapResponsePayload> {
    const response = await this.fetchFn(this.jmapUrl, {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ using, methodCalls }),
      signal: AbortSignal.timeout(this.requestTimeoutMs),
    });

    if (!response.ok) {
      throw new Error(`Stalwart JMAP HTTP ${response.status}`);
    }

    return (await response.json()) as JmapResponsePayload;
  }

  private async fetchPrincipals(
    authHeader: string,
    primaryAccountId: string
  ): Promise<JmapPrincipal[]> {
    const payload = await this.callJmap(
      authHeader,
      ["urn:ietf:params:jmap:core", "urn:ietf:params:jmap:principals"],
      [
        ["Principal/query", { accountId: primaryAccountId }, "p1"],
        [
          "Principal/get",
          {
            accountId: primaryAccountId,
            "#ids": {
              resultOf: "p1",
              name: "Principal/query",
              path: "/ids",
            },
            properties: ["id", "name", "email", "type"],
          },
          "p2",
        ],
      ]
    );

    const getResponse = (payload.methodResponses ?? []).find(
      ([method, , callId]) => method === "Principal/get" && callId === "p2"
    );
    const list = (getResponse?.[1]?.list ?? []) as JmapPrincipal[];
    return list.filter((p) => {
      if (p.type && p.type.toLowerCase() !== "individual") return false;
      const address = (p.email ?? p.name ?? "").trim();
      return address.includes("@");
    });
  }

  private async fetchMailboxesForAccounts(
    authHeader: string,
    accountIds: string[]
  ): Promise<{
    boxes: Map<string, JmapMailbox[]>;
    errors: Map<string, string>;
  }> {
    const boxes = new Map<string, JmapMailbox[]>();
    const errors = new Map<string, string>();

    for (let i = 0; i < accountIds.length; i += MAX_MAILBOX_CALLS_PER_BATCH) {
      const chunk = accountIds.slice(i, i + MAX_MAILBOX_CALLS_PER_BATCH);
      const calls = chunk.map((accountId, idx) => [
        "Mailbox/get",
        {
          accountId,
          properties: ["id", "name", "role", "totalEmails", "unreadEmails"],
        },
        `mb_${idx}`,
      ]);

      const payload = await this.callJmap(
        authHeader,
        ["urn:ietf:params:jmap:core", "urn:ietf:params:jmap:mail"],
        calls
      );

      for (const [methodName, data, callId] of payload.methodResponses ?? []) {
        const idx = Number(callId.replace("mb_", ""));
        const accountId = chunk[idx];
        if (!accountId) continue;

        if (methodName === "error") {
          errors.set(
            accountId,
            String(data.description ?? data.type ?? "Mailbox/get JMAP error")
          );
          continue;
        }

        if (methodName === "Mailbox/get") {
          boxes.set(accountId, (data.list ?? []) as JmapMailbox[]);
        }
      }
    }

    return { boxes, errors };
  }

  private async fetchAccountMessages(
    authHeader: string,
    accountId: string,
    accountEmail: string,
    roleByMailboxId: Map<string, string>,
    syncedAt: number
  ): Promise<MailServerMessageInput[]> {
    const payload = await this.callJmap(
      authHeader,
      ["urn:ietf:params:jmap:core", "urn:ietf:params:jmap:mail"],
      [
        [
          "Email/query",
          {
            accountId,
            sort: [{ property: "receivedAt", isAscending: false }],
            limit: this.maxMessagesPerAccount,
          },
          "eq1",
        ],
        [
          "Email/get",
          {
            accountId,
            "#ids": {
              resultOf: "eq1",
              name: "Email/query",
              path: "/ids",
            },
            properties: [
              "id",
              "receivedAt",
              "mailboxIds",
              "from",
              "to",
              "size",
              "keywords",
            ],
          },
          "eg1",
        ],
      ]
    );

    const getResp = (payload.methodResponses ?? []).find(
      ([method, , callId]) => method === "Email/get" && callId === "eg1"
    );
    const list = (getResp?.[1]?.list ?? []) as JmapEmailHeaderItem[];

    return list.map((item) => {
      const folderRole = normalizeFolderRole(item.mailboxIds, roleByMailboxId);
      const direction: "inbound" | "outbound" =
        folderRole === "sent" || folderRole === "drafts" ? "outbound" : "inbound";
      const parsedReceived = item.receivedAt ? Date.parse(item.receivedAt) : NaN;
      const receivedAt = Number.isFinite(parsedReceived) ? parsedReceived : syncedAt;

      return {
        stalwartAccountId: accountId,
        stalwartEmailId: item.id,
        accountEmail,
        direction,
        folderRole,
        fromDomain: extractDomain(item.from?.[0]?.email),
        toDomain: extractDomain(item.to?.[0]?.email),
        isUnread: !(item.keywords?.["$seen"] === true),
        isJunk: folderRole === "junk",
        sizeBytes: Math.max(0, Math.round(Number(item.size) || 0)),
        receivedAt,
        syncedAt,
      };
    });
  }
}
