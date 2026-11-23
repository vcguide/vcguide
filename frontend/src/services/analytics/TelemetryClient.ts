"use client";

export interface TelemetryEventPayload {
  eventType:
    | "page_view"
    | "pin_view"
    | "pin_found"
    | "pin_unfound"
    | "route_started"
    | "route_reordered"
    | "route_stop_added"
    | "route_completed"
    | "route_abandoned"
    | "search_query"
    | "command_palette_open"
    | "region_jump"
    | "auth_modal_open"
    | "auth_login"
    | "auth_register"
    | "marker_personal_created"
    | "marker_public_submitted"
    | "js_error";
  categorySlug?: string | null;
  regionSlug?: string | null;
  pinSlug?: string | null;
  routeId?: string | null;
  durationMs?: number | null;
  x?: number | null;
  y?: number | null;
  language?: string | null;
  pagePath?: string | null;
  metadata?: Record<string, unknown>;
  createdAt?: number;
}

const SESSION_KEY_STORAGE = "gta6maps-telemetry-session-v1";

function getOrCreateSessionKey(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY_STORAGE);
    if (existing) return existing;
    const next =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_KEY_STORAGE, next);
    return next;
  } catch {
    return `s-${Date.now()}`;
  }
}

/**
 * Buffered, non-blocking client telemetry collector.
 * Batches events and flushes via fetch / navigator.sendBeacon on pagehide so
 * zero analytics events are lost when the user leaves.
 */
export class TelemetryClient {
  private queue: TelemetryEventPayload[] = [];
  private flushTimer: number | null = null;
  private bearerToken: string | null = null;
  private initialized = false;

  public setBearerToken(token: string | null): void {
    this.bearerToken = token;
  }

  public initLifecycleHooks(): void {
    if (typeof window === "undefined" || this.initialized) return;
    this.initialized = true;

    window.addEventListener("pagehide", () => this.flush(true));
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        this.flush(true);
      }
    });
    window.addEventListener("error", (ev) => {
      this.track({
        eventType: "js_error",
        metadata: {
          message: ev.message?.slice(0, 200) ?? "Unknown error",
          filename: ev.filename?.slice(0, 120) ?? "",
        },
      });
    });
  }

  public track(event: TelemetryEventPayload): void {
    if (typeof window === "undefined") return;
    this.initLifecycleHooks();

    this.queue.push({
      ...event,
      pagePath: event.pagePath ?? window.location.pathname,
      createdAt: event.createdAt ?? Date.now(),
    });

    if (this.queue.length >= 12) {
      this.flush(false);
      return;
    }

    if (this.flushTimer === null) {
      this.flushTimer = window.setTimeout(() => {
        this.flushTimer = null;
        this.flush(false);
      }, 4000);
    }
  }

  public flush(useBeacon = false): void {
    if (typeof window === "undefined" || this.queue.length === 0) return;

    const batch = this.queue.splice(0, 50);
    const body = JSON.stringify({
      sessionKey: getOrCreateSessionKey(),
      events: batch,
    });

    const endpoint = "/v1/public/telemetry/events";

    if (useBeacon && typeof navigator !== "undefined" && navigator.sendBeacon) {
      try {
        const blob = new Blob([body], { type: "application/json" });
        navigator.sendBeacon(endpoint, blob);
        return;
      } catch {
        /* Fallback to keepalive fetch below */
      }
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (this.bearerToken) {
      headers.Authorization = `Bearer ${this.bearerToken}`;
    }

    void fetch(endpoint, {
      method: "POST",
      headers,
      body,
      keepalive: true,
    }).catch(() => {
      /* Never disrupt UX on telemetry network failure */
    });
  }
}

export const telemetry = new TelemetryClient();
