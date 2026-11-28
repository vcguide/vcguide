import { createHash } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { CacheKeys } from "../../config/CacheKeys.js";
import {
  IdempotencyInProgressError,
  IdempotencyKeyReusedError,
} from "../../domain/errors/AppError.js";
import type { ICacheService } from "../../domain/interfaces/index.js";

const IDEMPOTENCY_LOCK_TTL_SECONDS = 60;
const IDEMPOTENCY_RESULT_TTL_SECONDS = 86_400;
const MAX_IDEMPOTENCY_KEY_LENGTH = 128;

type IdempotencyRecord =
  | {
      state: "in_progress";
      payloadHash: string;
      createdAt: number;
    }
  | {
      state: "completed";
      payloadHash: string;
      statusCode: number;
      location?: string;
      body: unknown;
      completedAt: number;
    };

export interface IdempotentExecutionResult {
  statusCode: number;
  location?: string;
  body: unknown;
}

/**
 * Redis-backed HTTP idempotency guard (`Idempotency-Key` header).
 * Enforces atomic `SET ... NX EX`, 409 in-progress guard, 422 payload mismatch,
 * and 24h replay with `Idempotency-Replayed: true`.
 */
export class IdempotencyService {
  private readonly cache: ICacheService;

  constructor(cache: ICacheService) {
    this.cache = cache;
  }

  public async execute(
    request: FastifyRequest,
    reply: FastifyReply,
    options: {
      scope: string;
      actorKey: string;
      payload: unknown;
    },
    handler: () => Promise<IdempotentExecutionResult>
  ): Promise<void> {
    const rawHeader = request.headers["idempotency-key"];
    const headerValue = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    const trimmedKey = typeof headerValue === "string" ? headerValue.trim() : "";

    if (!trimmedKey || trimmedKey.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
      const fresh = await handler();
      if (fresh.location) {
        reply.header("Location", fresh.location);
      }
      await reply.code(fresh.statusCode).send(fresh.body);
      return;
    }

    const keyHash = createHash("sha256").update(trimmedKey).digest("hex").slice(0, 32);
    const cacheKey = CacheKeys.idempotency(
      options.scope,
      options.actorKey,
      keyHash
    );
    const payloadHash = createHash("sha256")
      .update(stableSerialize(options.payload))
      .digest("hex");

    const acquired = await this.cache.setIfNotExists(
      cacheKey,
      {
        state: "in_progress",
        payloadHash,
        createdAt: Date.now(),
      } satisfies IdempotencyRecord,
      IDEMPOTENCY_LOCK_TTL_SECONDS
    );

    if (!acquired) {
      const existing = await this.cache.getJson<IdempotencyRecord>(cacheKey);
      if (existing) {
        if (existing.payloadHash !== payloadHash) {
          throw new IdempotencyKeyReusedError();
        }
        if (existing.state === "in_progress") {
          throw new IdempotencyInProgressError();
        }
        if (existing.location) {
          reply.header("Location", existing.location);
        }
        reply.header("Idempotency-Replayed", "true");
        await reply.code(existing.statusCode).send(existing.body);
        return;
      }
      /* Key vanished concurrently between NX and GET; re-acquire once before running */
      const reacquired = await this.cache.setIfNotExists(
        cacheKey,
        {
          state: "in_progress",
          payloadHash,
          createdAt: Date.now(),
        } satisfies IdempotencyRecord,
        IDEMPOTENCY_LOCK_TTL_SECONDS
      );
      if (!reacquired) {
        throw new IdempotencyInProgressError();
      }
    }

    try {
      const fresh = await handler();
      await this.cache.setJson(
        cacheKey,
        {
          state: "completed",
          payloadHash,
          statusCode: fresh.statusCode,
          location: fresh.location,
          body: fresh.body,
          completedAt: Date.now(),
        } satisfies IdempotencyRecord,
        IDEMPOTENCY_RESULT_TTL_SECONDS
      );
      if (fresh.location) {
        reply.header("Location", fresh.location);
      }
      await reply.code(fresh.statusCode).send(fresh.body);
    } catch (err) {
      await this.cache.del(cacheKey);
      throw err;
    }
  }
}

function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableSerialize(item)).join(",")}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries
    .map(([k, v]) => `${JSON.stringify(k)}:${stableSerialize(v)}`)
    .join(",")}}`;
}
