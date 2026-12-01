"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { telemetry } from "@/services/analytics/TelemetryClient";

function extractReferrerHost(referrer: string): string {
  if (!referrer) return "direct";
  try {
    const parsed = new URL(referrer);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    return host || "direct";
  } catch {
    return "direct";
  }
}

function summarizeClientPlatform(): { browser: string; os: string } {
  if (typeof navigator === "undefined") {
    return { browser: "unknown", os: "unknown" };
  }
  const ua = navigator.userAgent;
  let browser = "Other";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";

  let os = "Other";
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  return { browser, os };
}

/**
 * Tracks page_view, traffic acquisition (referrerHost + UTM tags), browser/OS
 * summary, and legacy domain referrals without breaking Next.js static prerendering.
 * Always obeys LGPD consent inside TelemetryClient.
 */
export function RouteTelemetryTracker() {
  const pathname = usePathname();
  const lastTrackedPathRef = useRef<string | null>(null);

  useEffect(() => {
    telemetry.initLifecycleHooks();
  }, []);

  useEffect(() => {
    if (!pathname) return;
    if (lastTrackedPathRef.current === pathname) return;
    lastTrackedPathRef.current = pathname;

    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    const utmSource = params?.get("utm_source")?.slice(0, 64) ?? null;
    const utmMedium = params?.get("utm_medium")?.slice(0, 64) ?? null;
    const utmCampaign = params?.get("utm_campaign")?.slice(0, 64) ?? null;
    const referrerHost =
      typeof document !== "undefined"
        ? extractReferrerHost(document.referrer)
        : "direct";
    const { browser, os } = summarizeClientPlatform();

    telemetry.track({
      eventType: "page_view",
      pagePath: pathname,
      language: typeof navigator !== "undefined" ? navigator.language : null,
      metadata: {
        referrerHost,
        ...(utmSource ? { utmSource } : {}),
        ...(utmMedium ? { utmMedium } : {}),
        ...(utmCampaign ? { utmCampaign } : {}),
        browser,
        os,
        viewport:
          typeof window !== "undefined"
            ? `${window.innerWidth}x${window.innerHeight}`
            : undefined,
      },
    });

    if (utmSource === "legacy_domain") {
      telemetry.track({
        eventType: "legacy_domain_visit",
        pagePath: pathname,
        metadata: {
          referrerHost,
          utmMedium: utmMedium ?? "migration_notice",
        },
      });
    }
  }, [pathname]);

  return null;
}
