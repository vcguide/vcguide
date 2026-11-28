import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasAnalyticsConsent, TelemetryClient } from "./TelemetryClient";

function createStorageMock(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key) => store.get(key) ?? null,
    key: (index) => Array.from(store.keys())[index] ?? null,
    removeItem: (key) => {
      store.delete(key);
    },
    setItem: (key, value) => {
      store.set(key, value);
    },
  };
}

describe("TelemetryClient (LGPD consent gating)", () => {
  const listeners = new Map<string, Array<(ev: unknown) => void>>();

  beforeEach(() => {
    listeners.clear();
    const localStorage = createStorageMock();
    const sessionStorage = createStorageMock();

    vi.stubGlobal("window", {
      localStorage,
      sessionStorage,
      innerWidth: 1440,
      innerHeight: 900,
      location: { pathname: "/", protocol: "http:" },
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      setInterval: globalThis.setInterval.bind(globalThis),
      clearInterval: globalThis.clearInterval.bind(globalThis),
      addEventListener: (type: string, cb: (ev: unknown) => void) => {
        const list = listeners.get(type) ?? [];
        list.push(cb);
        listeners.set(type, list);
      },
      dispatchEvent: (ev: { type: string }) => {
        for (const cb of listeners.get(ev.type) ?? []) {
          cb(ev);
        }
        return true;
      },
    });

    vi.stubGlobal("document", {
      visibilityState: "visible",
      addEventListener: () => {},
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 202 }))
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("blocks tracking and flushing until LGPD analytics consent is granted", async () => {
    const client = new TelemetryClient("http://localhost:3401");
    expect(hasAnalyticsConsent()).toBe(false);

    client.track({ eventType: "page_view" });
    client.flush(false);
    expect(globalThis.fetch).not.toHaveBeenCalled();

    window.localStorage.setItem(
      "gta6maps-consent-v1",
      JSON.stringify({ essential: true, analytics: true, ads: false })
    );
    window.dispatchEvent(new Event("gta6maps:consent-updated"));

    expect(hasAnalyticsConsent()).toBe(true);
    client.track({ eventType: "pin_view", pinSlug: "test-pin" });
    client.flush(false);

    expect(globalThis.fetch).toHaveBeenCalled();
  });

  it("does not duplicate pagehide or error listeners when consent is revoked and re-accepted", () => {
    const client = new TelemetryClient("http://localhost:3401");

    window.localStorage.setItem(
      "gta6maps-consent-v1",
      JSON.stringify({ essential: true, analytics: true, ads: false })
    );
    client.initLifecycleHooks();

    /* Revoke then re-accept twice */
    window.localStorage.setItem(
      "gta6maps-consent-v1",
      JSON.stringify({ essential: true, analytics: false, ads: false })
    );
    window.dispatchEvent(new Event("gta6maps:consent-updated"));

    window.localStorage.setItem(
      "gta6maps-consent-v1",
      JSON.stringify({ essential: true, analytics: true, ads: false })
    );
    window.dispatchEvent(new Event("gta6maps:consent-updated"));

    window.localStorage.setItem(
      "gta6maps-consent-v1",
      JSON.stringify({ essential: true, analytics: false, ads: false })
    );
    window.dispatchEvent(new Event("gta6maps:consent-updated"));

    window.localStorage.setItem(
      "gta6maps-consent-v1",
      JSON.stringify({ essential: true, analytics: true, ads: false })
    );
    window.dispatchEvent(new Event("gta6maps:consent-updated"));

    const pagehideCount = listeners.get("pagehide")?.length ?? 0;
    const errorCount = listeners.get("error")?.length ?? 0;
    expect(pagehideCount).toBe(1);
    expect(errorCount).toBe(1);
  });
});
