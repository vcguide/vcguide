import type { FastifyReply, FastifyRequest } from "fastify";
import { describe, expect, it } from "vitest";
import {
  IdempotencyInProgressError,
  IdempotencyKeyReusedError,
} from "../../domain/errors/AppError.js";
import { createInMemoryCache } from "../../test-utils/inMemoryRepos.js";
import { IdempotencyService } from "./IdempotencyService.js";

function createFakeReply() {
  const headers: Record<string, string> = {};
  let status = 200;
  let sentBody: unknown = null;
  const reply = {
    header(name: string, val: string) {
      headers[name] = val;
      return reply;
    },
    code(code: number) {
      status = code;
      return reply;
    },
    async send(body: unknown) {
      sentBody = body;
      return reply;
    },
    getState: () => ({ status, headers, body: sentBody }),
  };
  return reply;
}

describe("IdempotencyService", () => {
  it("replays stored response with Idempotency-Replayed header on duplicate key + same payload", async () => {
    const { cache } = createInMemoryCache();
    const service = new IdempotencyService(cache);
    let executions = 0;

    const req = {
      headers: { "idempotency-key": "req-abc-123" },
    } as unknown as FastifyRequest;

    const reply1 = createFakeReply();
    await service.execute(
      req,
      reply1 as unknown as FastifyReply,
      { scope: "pin_submit", actorKey: "1", payload: { title: "Café", x: 100 } },
      async () => {
        executions += 1;
        return {
          statusCode: 201,
          location: "/v1/admin/submissions/42",
          body: { ok: true, id: 42 },
        };
      }
    );
    expect(executions).toBe(1);
    expect(reply1.getState().status).toBe(201);
    expect(reply1.getState().headers["Idempotency-Replayed"]).toBeUndefined();

    const reply2 = createFakeReply();
    await service.execute(
      req,
      reply2 as unknown as FastifyReply,
      { scope: "pin_submit", actorKey: "1", payload: { x: 100, title: "Café" } },
      async () => {
        executions += 1;
        return { statusCode: 201, body: { ok: true, id: 999 } };
      }
    );
    expect(executions).toBe(1);
    expect(reply2.getState().status).toBe(201);
    expect(reply2.getState().headers["Idempotency-Replayed"]).toBe("true");
    expect(reply2.getState().headers.Location).toBe("/v1/admin/submissions/42");
    expect(reply2.getState().body).toEqual({ ok: true, id: 42 });
  });

  it("throws 422 when reusing key with different payload", async () => {
    const { cache } = createInMemoryCache();
    const service = new IdempotencyService(cache);
    const req = {
      headers: { "idempotency-key": "dup-key" },
    } as unknown as FastifyRequest;

    await service.execute(
      req,
      createFakeReply() as unknown as FastifyReply,
      { scope: "sync", actorKey: "7", payload: { pinIds: [1, 2] } },
      async () => ({ statusCode: 200, body: { ok: true } })
    );

    await expect(
      service.execute(
        req,
        createFakeReply() as unknown as FastifyReply,
        { scope: "sync", actorKey: "7", payload: { pinIds: [1, 2, 3] } },
        async () => ({ statusCode: 200, body: { ok: true } })
      )
    ).rejects.toBeInstanceOf(IdempotencyKeyReusedError);
  });

  it("throws 409 when a previous request with the same key is still in_progress", async () => {
    const { cache, redisMap } = createInMemoryCache();
    const service = new IdempotencyService(cache);
    const req = {
      headers: { "idempotency-key": "inflight-1" },
    } as unknown as FastifyRequest;

    let release!: () => void;
    const blocker = new Promise<void>((resolve) => {
      release = resolve;
    });

    const firstPromise = service.execute(
      req,
      createFakeReply() as unknown as FastifyReply,
      { scope: "video", actorKey: "2", payload: { url: "https://youtu.be/abc12345678" } },
      async () => {
        await blocker;
        return { statusCode: 201, body: { ok: true } };
      }
    );

    await Promise.resolve();
    await expect(
      service.execute(
        req,
        createFakeReply() as unknown as FastifyReply,
        { scope: "video", actorKey: "2", payload: { url: "https://youtu.be/abc12345678" } },
        async () => ({ statusCode: 201, body: { ok: true } })
      )
    ).rejects.toBeInstanceOf(IdempotencyInProgressError);

    release();
    await firstPromise;
    expect(redisMap.size).toBe(1);
  });
});
