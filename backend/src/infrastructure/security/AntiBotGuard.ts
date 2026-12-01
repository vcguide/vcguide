import { CacheKeys } from "../../config/CacheKeys.js";
import { ForbiddenError, RateLimitError } from "../../domain/errors/AppError.js";
import type { ICacheService } from "../../domain/interfaces/index.js";

const DEFAULT_MAX_AUTH_FAILURES = 15;
const LOCKOUT_WINDOW_SECONDS = 900; // 15 minutes
const TURNSTILE_VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export interface AntiBotGuardOptions {
  cache?: ICacheService;
  turnstileSecretKey?: string;
  maxAuthFailures?: number;
  lockoutWindowSeconds?: number;
  fetchFn?: typeof fetch;
  onBotEvent?: (input: {
    eventType: "security_bot_blocked" | "security_rate_limited";
    ip: string;
    reason: string;
    scope: string;
  }) => void;
}

export class AntiBotGuard {
  private readonly cache?: ICacheService;
  private readonly turnstileSecretKey: string;
  private readonly maxAuthFailures: number;
  private readonly lockoutWindowSeconds: number;
  private readonly fetchFn: typeof fetch;
  private readonly onBotEvent?: AntiBotGuardOptions["onBotEvent"];

  constructor(options: AntiBotGuardOptions = {}) {
    this.cache = options.cache;
    this.turnstileSecretKey = (options.turnstileSecretKey ?? "").trim();
    this.maxAuthFailures = options.maxAuthFailures ?? DEFAULT_MAX_AUTH_FAILURES;
    this.lockoutWindowSeconds =
      options.lockoutWindowSeconds ?? LOCKOUT_WINDOW_SECONDS;
    this.fetchFn = options.fetchFn ?? fetch;
    this.onBotEvent = options.onBotEvent;
  }

  public async verifySubmissionOrAuth(input: {
    scope: string;
    ip: string;
    honeypot?: string | null;
    turnstileToken?: string | null;
  }): Promise<void> {
    if (input.honeypot && input.honeypot.trim().length > 0) {
      this.onBotEvent?.({
        eventType: "security_bot_blocked",
        ip: input.ip,
        reason: "honeypot",
        scope: input.scope,
      });
      throw new ForbiddenError(
        "auth.error.bot_detected",
        "Solicitação bloqueada pela proteção anti-bot."
      );
    }

    await this.checkIpLockout(input.scope, input.ip);

    if (this.turnstileSecretKey) {
      const token = input.turnstileToken?.trim() ?? "";
      if (!token) {
        this.onBotEvent?.({
          eventType: "security_bot_blocked",
          ip: input.ip,
          reason: "turnstile_missing",
          scope: input.scope,
        });
        throw new ForbiddenError(
          "auth.error.turnstile_required",
          "Verificação anti-bot obrigatória não foi concluída."
        );
      }

      const valid = await this.verifyTurnstileToken(token, input.ip);
      if (!valid) {
        this.onBotEvent?.({
          eventType: "security_bot_blocked",
          ip: input.ip,
          reason: "turnstile_failed",
          scope: input.scope,
        });
        throw new ForbiddenError(
          "auth.error.bot_detected",
          "Verificação anti-bot inválida ou expirada. Tente novamente."
        );
      }
    }
  }

  public async checkIpLockout(scope: string, ip: string): Promise<void> {
    if (!this.cache || !ip) return;
    try {
      const key = CacheKeys.abuseLockout(scope, ip);
      const record = await this.cache.getJson<{ count: number; resetAt: number }>(key);
      if (
        record &&
        record.resetAt > Date.now() &&
        record.count >= this.maxAuthFailures
      ) {
        this.onBotEvent?.({
          eventType: "security_rate_limited",
          ip,
          reason: "ip_auth_lockout",
          scope,
        });
        throw new RateLimitError();
      }
    } catch (err) {
      if (err instanceof RateLimitError) throw err;
      /* Non-blocking fallback when Redis is degraded */
    }
  }

  public async recordAuthFailure(scope: string, ip: string): Promise<number> {
    if (!this.cache || !ip) return 0;
    try {
      const key = CacheKeys.abuseLockout(scope, ip);
      const now = Date.now();
      const existing = await this.cache.getJson<{ count: number; resetAt: number }>(key);
      const activeWindow = existing && existing.resetAt > now ? existing : null;
      const count = (activeWindow?.count ?? 0) + 1;
      const resetAt = activeWindow?.resetAt ?? now + this.lockoutWindowSeconds * 1000;
      const remainingTtl = Math.max(1, Math.ceil((resetAt - now) / 1000));
      await this.cache.setJson(key, { count, resetAt }, remainingTtl);
      if (count >= this.maxAuthFailures) {
        this.onBotEvent?.({
          eventType: "security_rate_limited",
          ip,
          reason: "ip_auth_lockout_triggered",
          scope,
        });
      }
      return count;
    } catch {
      return 0;
    }
  }

  public async clearAuthFailures(scope: string, ip: string): Promise<void> {
    if (!this.cache || !ip) return;
    try {
      await this.cache.del(CacheKeys.abuseLockout(scope, ip));
    } catch {
      /* Ignore cache deletion error */
    }
  }

  private async verifyTurnstileToken(
    token: string,
    remoteIp: string
  ): Promise<boolean> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4_000);
    try {
      const body = new URLSearchParams({
        secret: this.turnstileSecretKey,
        response: token,
        remoteip: remoteIp,
      });
      const res = await this.fetchFn(TURNSTILE_VERIFY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        signal: controller.signal,
      });
      if (!res.ok) return false;
      const payload = (await res.json()) as { success?: boolean };
      return payload.success === true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
}
