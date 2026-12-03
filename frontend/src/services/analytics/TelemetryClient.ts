"use client";

import { httpClient } from "@/services/api/clients";

export interface TelemetryEventPayload {
  eventType:
    | "heartbeat"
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
    | "store_catalog_view"
    | "store_item_submitted"
    | "outfit_view"
    | "outfit_created"
    | "vehicle_garage_toggled"
    | "vehicle_submitted"
    | "easter_egg_step_toggled"
    | "easter_egg_submitted"
    | "spoiler_revealed"
    | "neighborhood_opened"
    | "neighborhood_route_started"
    | "progress_tab_viewed"
    | "progress_item_toggled"
    | "save_slot_created"
    | "progress_shared"
    | "legacy_domain_visit"
    | "personal_note_saved"
    | "cheat_copied"
    | "outfit_voted"
    | "outfit_saved"
    | "ui_button_click"
    | "vehicle_compared"
    | "vehicle_build_viewed"
    | "story_mission_toggled"
    | "language_auto_detected"
    | "language_switched"
    | "filter_preset_selected"
    | "security_bot_blocked"
    | "security_rate_limited"
    | "crawler_hit"
    | "ad_impression"
    | "ad_click"
    | "contact_mailto_click"
    | "contact_form_submitted"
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
const CONSENT_STORAGE_KEY = "gta6maps-consent-v1";

export function hasAnalyticsConsent(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return false;
    if (raw === "accepted") return true;
    const parsed = JSON.parse(raw) as { analytics?: unknown } | null;
    return parsed?.analytics === true;
  } catch {
    return false;
  }
}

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
  private heartbeatTimer: number | null = null;
  private initialHeartbeatTimer: number | null = null;
  private bearerToken: string | null = null;
  private initialized = false;
  private consentListenerAttached = false;
  private lifecycleListenersAttached = false;
  private readonly apiBaseUrl: string;

  constructor(apiBaseUrl?: string) {
    this.apiBaseUrl = (apiBaseUrl ?? httpClient.getBaseUrl()).replace(
      /\/+$/,
      ""
    );
  }

  public setBearerToken(token: string | null): void {
    this.bearerToken = token;
  }

  public trackButtonClick(
    buttonId: string,
    surface: string,
    extra?: Record<string, unknown>
  ): void {
    this.track({
      eventType: "ui_button_click",
      metadata: {
        buttonId,
        surface,
        viewport:
          typeof window !== "undefined"
            ? `${window.innerWidth}x${window.innerHeight}`
            : "ssr",
        ...extra,
      },
    });
  }

  private async sendHeartbeat(): Promise<void> {
    if (typeof window === "undefined") return;
    if (!hasAnalyticsConsent()) return;
    if (document.visibilityState !== "visible") return;

    let pingMs: number | null = null;
    try {
      const start = performance.now();
      const res = await fetch(`${this.apiBaseUrl}/v1/public/health`, {
        method: "GET",
        cache: "no-store",
      });
      if (res.ok) {
        pingMs = Math.max(1, Math.round(performance.now() - start));
      }
    } catch {
      /* Ignore transient network hiccups */
    }

    if (!hasAnalyticsConsent()) return;

    this.queue.push({
      eventType: "heartbeat",
      durationMs: pingMs,
      language: typeof navigator !== "undefined" ? navigator.language : null,
      pagePath: window.location.pathname,
      metadata: {
        pingMs,
        viewport: `${window.innerWidth}x${window.innerHeight}`,
      },
      createdAt: Date.now(),
    });
    this.flush(false);
  }

  private stopTimersAndClear(): void {
    if (this.initialHeartbeatTimer !== null) {
      window.clearTimeout(this.initialHeartbeatTimer);
      this.initialHeartbeatTimer = null;
    }
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.flushTimer !== null) {
      window.clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.queue = [];
    this.initialized = false;
  }

  public initLifecycleHooks(): void {
    if (typeof window === "undefined") return;

    if (!this.consentListenerAttached) {
      this.consentListenerAttached = true;
      const onConsentUpdated = () => {
        if (hasAnalyticsConsent()) {
          this.initLifecycleHooks();
          void this.sendHeartbeat();
        } else {
          this.stopTimersAndClear();
        }
      };
      window.addEventListener("vcguide:consent-updated", onConsentUpdated);
      window.addEventListener("gta6maps:consent-updated", onConsentUpdated);
    }

    if (!this.lifecycleListenersAttached) {
      this.lifecycleListenersAttached = true;
      window.addEventListener("pagehide", () => {
        if (!hasAnalyticsConsent()) return;
        this.flush(true);
      });
      document.addEventListener("visibilitychange", () => {
        if (!hasAnalyticsConsent()) return;
        if (document.visibilityState === "hidden") {
          this.flush(true);
        } else if (document.visibilityState === "visible") {
          void this.sendHeartbeat();
        }
      });
      window.addEventListener("error", (ev) => {
        if (!hasAnalyticsConsent()) return;
        this.track({
          eventType: "js_error",
          metadata: {
            message: ev.message?.slice(0, 200) ?? "Unknown error",
            filename: ev.filename?.slice(0, 120) ?? "",
          },
        });
      });
    }

    if (!hasAnalyticsConsent() || this.initialized) return;
    this.initialized = true;

    /* Initial presence + RTT ping shortly after mount, then every 30s while tab is visible */
    this.initialHeartbeatTimer = window.setTimeout(() => {
      this.initialHeartbeatTimer = null;
      void this.sendHeartbeat();
    }, 1500);
    if (this.heartbeatTimer === null) {
      this.heartbeatTimer = window.setInterval(() => {
        void this.sendHeartbeat();
      }, 30_000);
    }
  }

  public track(event: TelemetryEventPayload): void {
    if (typeof window === "undefined") return;
    if (!hasAnalyticsConsent()) {
      this.initLifecycleHooks();
      return;
    }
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
    if (
      typeof window === "undefined" ||
      this.queue.length === 0 ||
      !hasAnalyticsConsent()
    ) {
      return;
    }

    const batch = this.queue.splice(0, 50);
    const body = JSON.stringify({
      sessionKey: getOrCreateSessionKey(),
      events: batch,
    });

    const endpoint = `${this.apiBaseUrl}/v1/public/telemetry/events`;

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
