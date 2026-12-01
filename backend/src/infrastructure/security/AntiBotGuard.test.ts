import { describe, expect, it, vi } from "vitest";
import { ForbiddenError, RateLimitError } from "../../domain/errors/AppError.js";
import { createInMemoryCache } from "../../test-utils/inMemoryRepos.js";
import { AntiBotGuard } from "./AntiBotGuard.js";

describe("AntiBotGuard", () => {
  it("blocks honeypot submissions and records security event", async () => {
    const onBotEvent = vi.fn();
    const guard = new AntiBotGuard({ onBotEvent });

    await expect(
      guard.verifySubmissionOrAuth({
        scope: "auth_register",
        ip: "203.0.113.10",
        honeypot: "https://spam.bot",
      })
    ).rejects.toBeInstanceOf(ForbiddenError);

    expect(onBotEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "security_bot_blocked",
        reason: "honeypot",
        scope: "auth_register",
      })
    );
  });

  it("enforces progressive Redis IP lockout after repeated auth failures and clears on success", async () => {
    const { cache } = createInMemoryCache();
    const onBotEvent = vi.fn();
    const guard = new AntiBotGuard({
      cache,
      maxAuthFailures: 3,
      lockoutWindowSeconds: 600,
      onBotEvent,
    });

    await guard.recordAuthFailure("auth_login", "198.51.100.7");
    await guard.recordAuthFailure("auth_login", "198.51.100.7");
    await expect(
      guard.verifySubmissionOrAuth({
        scope: "auth_login",
        ip: "198.51.100.7",
      })
    ).resolves.toBeUndefined();

    await guard.recordAuthFailure("auth_login", "198.51.100.7");
    await expect(
      guard.verifySubmissionOrAuth({
        scope: "auth_login",
        ip: "198.51.100.7",
      })
    ).rejects.toBeInstanceOf(RateLimitError);

    await guard.clearAuthFailures("auth_login", "198.51.100.7");
    await expect(
      guard.verifySubmissionOrAuth({
        scope: "auth_login",
        ip: "198.51.100.7",
      })
    ).resolves.toBeUndefined();
  });

  it("verifies Cloudflare Turnstile tokens when TURNSTILE_SECRET_KEY is configured", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    }) as unknown as typeof fetch;

    const guard = new AntiBotGuard({
      turnstileSecretKey: "cf-secret-123",
      fetchFn: fetchMock,
    });

    await expect(
      guard.verifySubmissionOrAuth({
        scope: "auth_register",
        ip: "198.51.100.8",
        turnstileToken: "",
      })
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      guard.verifySubmissionOrAuth({
        scope: "auth_register",
        ip: "198.51.100.8",
        turnstileToken: "valid-cf-token",
      })
    ).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
