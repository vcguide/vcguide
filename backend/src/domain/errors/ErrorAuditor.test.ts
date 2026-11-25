import { describe, expect, it } from "vitest";
import type {
  ErrorLogInsertInput,
  IErrorLogRepository,
} from "../interfaces/index.js";
import { InternalServerError } from "./AppError.js";
import { ErrorAuditor } from "./ErrorAuditor.js";

describe("ErrorAuditor", () => {
  it("persists error logs via IErrorLogRepository and preserves AppError incidentId", async () => {
    const inserted: ErrorLogInsertInput[] = [];
    const repo: IErrorLogRepository = {
      insertErrorLog: async (input) => {
        inserted.push(input);
      },
    };

    const auditor = new ErrorAuditor(repo);
    const appErr = new InternalServerError("error.internal.detail", "Falha crítica");
    const incidentId = await auditor.logError(appErr, {
      userId: 7,
      requestUrl: "/v1/me",
      method: "GET",
    });

    expect(incidentId).toBe(appErr.incidentId);
    expect(inserted).toHaveLength(1);
    expect(inserted[0]!.userId).toBe(7);
    expect(inserted[0]!.incidentId).toBe(appErr.incidentId);
  });

  it("retries insert with userId=null when wrapped Drizzle FK error 23503 occurs", async () => {
    const inserted: ErrorLogInsertInput[] = [];
    let attempt = 0;
    const repo: IErrorLogRepository = {
      insertErrorLog: async (input) => {
        attempt++;
        if (attempt === 1 && input.userId !== null) {
          throw Object.assign(new Error("DrizzleQueryError"), {
            cause: { code: "23503" },
          });
        }
        inserted.push(input);
      },
    };

    const auditor = new ErrorAuditor(repo);
    await auditor.logError(new Error("Boom"), { userId: 999999 });

    expect(attempt).toBe(2);
    expect(inserted).toHaveLength(1);
    expect(inserted[0]!.userId).toBeNull();
  });

  it("prevents infinite recursion if insertErrorLog calls ErrorAuditor inside scope", async () => {
    let calls = 0;
    const holder: { auditor: ErrorAuditor | null } = { auditor: null };
    const repo: IErrorLogRepository = {
      insertErrorLog: async () => {
        calls++;
        await holder.auditor?.logError(new Error("Nested error"));
      },
    };

    holder.auditor = new ErrorAuditor(repo);
    await holder.auditor.logError(new Error("Root error"));
    expect(calls).toBe(1);
  });
});
