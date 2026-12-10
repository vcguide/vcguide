import { describe, expect, it, vi } from "vitest";
import type {
  IMailObservabilityRepository,
  MailMailboxSnapshotInput,
  MailServerMessageInput,
} from "../../domain/interfaces/index.js";
import { StalwartMetricsSyncService } from "./StalwartMetricsSyncService.js";

function createInMemoryMailObsRepo() {
  const snapshots: MailMailboxSnapshotInput[] = [];
  const messages: MailServerMessageInput[] = [];
  const repo: IMailObservabilityRepository = {
    recordDeliveryLog: vi.fn(async () => undefined),
    upsertMailboxSnapshot: vi.fn(async (snap) => {
      snapshots.push(snap);
    }),
    upsertServerMessagesBatch: vi.fn(async (batch) => {
      messages.push(...batch);
      return batch.length;
    }),
  };
  return { repo, snapshots, messages };
}

describe("StalwartMetricsSyncService", () => {
  it("returns configured=false without calling fetch when credentials are absent", async () => {
    const { repo } = createInMemoryMailObsRepo();
    const fetchFn = vi.fn();
    const service = new StalwartMetricsSyncService({
      jmapUrl: "",
      adminUser: "",
      adminPass: "",
      repo,
      fetchFn: fetchFn as unknown as typeof fetch,
    });

    expect(service.isConfigured()).toBe(false);
    const result = await service.syncNow();
    expect(result).toEqual({
      configured: false,
      accountsSynced: 0,
      messagesSynced: 0,
      errors: [],
    });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("syncs mailbox snapshots and deduplicated inbound/outbound metadata without subjects or bodies", async () => {
    const { repo, snapshots, messages } = createInMemoryMailObsRepo();
    const requestedBodies: Array<Record<string, unknown>> = [];

    const fetchFn = vi.fn(async (url: string | URL, init?: RequestInit) => {
      const target = String(url);
      if (target.endsWith("/jmap/session")) {
        return new Response(
          JSON.stringify({
            primaryAccounts: { "urn:ietf:params:jmap:principals": "b" },
            accounts: { b: { name: "admin@vcguide.com.br" } },
          }),
          { status: 200 }
        );
      }

      const body = JSON.parse(String(init?.body ?? "{}")) as {
        methodCalls?: Array<[string, Record<string, unknown>, string]>;
      };
      requestedBodies.push(body as Record<string, unknown>);
      const firstMethod = body.methodCalls?.[0]?.[0];

      if (firstMethod === "Principal/query") {
        return new Response(
          JSON.stringify({
            methodResponses: [
              ["Principal/query", { ids: ["b", "c"] }, "p1"],
              [
                "Principal/get",
                {
                  list: [
                    {
                      id: "b",
                      type: "individual",
                      email: "admin@vcguide.com.br",
                    },
                    {
                      id: "c",
                      type: "individual",
                      email: "contato@vcguide.com.br",
                    },
                  ],
                },
                "p2",
              ],
            ],
          }),
          { status: 200 }
        );
      }

      if (firstMethod === "Mailbox/get") {
        return new Response(
          JSON.stringify({
            methodResponses: [
              [
                "Mailbox/get",
                {
                  accountId: "b",
                  list: [
                    { id: "in-b", role: "inbox", totalEmails: 0, unreadEmails: 0 },
                    { id: "sent-b", role: "sent", totalEmails: 0, unreadEmails: 0 },
                  ],
                },
                "mb_0",
              ],
              [
                "Mailbox/get",
                {
                  accountId: "c",
                  list: [
                    { id: "in-c", role: "inbox", totalEmails: 1, unreadEmails: 1 },
                    { id: "sent-c", role: "sent", totalEmails: 1, unreadEmails: 0 },
                    { id: "junk-c", role: "junk", totalEmails: 0, unreadEmails: 0 },
                  ],
                },
                "mb_1",
              ],
            ],
          }),
          { status: 200 }
        );
      }

      if (firstMethod === "Email/query") {
        return new Response(
          JSON.stringify({
            methodResponses: [
              ["Email/query", { ids: ["e-in-1", "e-out-2"] }, "eq1"],
              [
                "Email/get",
                {
                  list: [
                    {
                      id: "e-in-1",
                      receivedAt: "2026-12-10T18:00:00Z",
                      mailboxIds: { "in-c": true },
                      from: [{ email: "Player@Gmail.com" }],
                      to: [{ email: "contato@vcguide.com.br" }],
                      size: 4096,
                      keywords: {},
                    },
                    {
                      id: "e-out-2",
                      receivedAt: "2026-12-10T18:05:00Z",
                      mailboxIds: { "sent-c": true },
                      from: [{ email: "contato@vcguide.com.br" }],
                      to: [{ email: "Partner@Outlook.com" }],
                      size: 2048,
                      keywords: { $seen: true },
                    },
                  ],
                },
                "eg1",
              ],
            ],
          }),
          { status: 200 }
        );
      }

      return new Response("Not found", { status: 404 });
    });

    const service = new StalwartMetricsSyncService({
      jmapUrl: "http://vps-mail-stalwart:8080/jmap/",
      adminUser: "admin@vcguide.com.br",
      adminPass: "secret",
      repo,
      fetchFn: fetchFn as unknown as typeof fetch,
    });

    const result = await service.syncNow();
    expect(result).toEqual({
      configured: true,
      accountsSynced: 2,
      messagesSynced: 2,
      errors: [],
    });

    expect(snapshots).toHaveLength(2);
    expect(snapshots[0]).toMatchObject({
      accountEmail: "admin@vcguide.com.br",
      totalEmails: 0,
      lastSyncOk: true,
    });
    expect(snapshots[1]).toMatchObject({
      accountEmail: "contato@vcguide.com.br",
      inboxTotal: 1,
      inboxUnread: 1,
      sentTotal: 1,
      totalEmails: 2,
      lastSyncOk: true,
    });

    expect(messages).toHaveLength(2);
    expect(messages[0]).toMatchObject({
      stalwartAccountId: "c",
      stalwartEmailId: "e-in-1",
      accountEmail: "contato@vcguide.com.br",
      direction: "inbound",
      folderRole: "inbox",
      fromDomain: "gmail.com",
      toDomain: "vcguide.com.br",
      isUnread: true,
      isJunk: false,
      sizeBytes: 4096,
    });
    expect(messages[1]).toMatchObject({
      stalwartAccountId: "c",
      stalwartEmailId: "e-out-2",
      direction: "outbound",
      folderRole: "sent",
      fromDomain: "vcguide.com.br",
      toDomain: "outlook.com",
      isUnread: false,
    });

    /* Confirm Email/get never requests subjects or bodyValues */
    const emailGetBody = requestedBodies.find((b) =>
      JSON.stringify(b).includes("Email/get")
    );
    const props = (
      (emailGetBody?.methodCalls as Array<[string, { properties?: string[] }]>)[1]![1]!
        .properties ?? []
    );
    expect(props).not.toContain("subject");
    expect(props).not.toContain("bodyValues");
    expect(props).not.toContain("preview");
  });
});
