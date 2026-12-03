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

    /* A) Delegated mailto: contact click tracking (no PII beyond the official recipient) */
    const onDocumentClick = (ev: MouseEvent) => {
      const target = ev.target as Element | null;
      const link = target?.closest?.(
        'a[href^="mailto:"]'
      ) as HTMLAnchorElement | null;
      if (!link) return;
      const recipient =
        link
          .getAttribute("href")
          ?.slice(7)
          .split("?")[0]
          ?.trim()
          .toLowerCase()
          .slice(0, 120) ?? "";
      if (!recipient) return;
      const department = recipient.startsWith("comercial@")
        ? "commercial"
        : recipient.startsWith("privacidade@")
          ? "privacy"
          : recipient.startsWith("dmca@")
            ? "dmca"
            : "support";
      telemetry.track({
        eventType: "contact_mailto_click",
        pagePath: window.location.pathname,
        metadata: { recipient, department },
      });
    };

    /* B) Google Auto Ads click estimation (iframes outside explicit AdSlot containers) */
    let lastAutoAdClickAt = 0;
    const AUTO_AD_IFRAME_PATTERN =
      /^(aswift_|google_ads_iframe)|googlesyndication\.com|doubleclick\.net/i;
    const onWindowBlur = () => {
      const active = document.activeElement;
      if (!(active instanceof HTMLIFrameElement)) return;
      const matches =
        AUTO_AD_IFRAME_PATTERN.test(active.id || "") ||
        AUTO_AD_IFRAME_PATTERN.test(active.name || "") ||
        AUTO_AD_IFRAME_PATTERN.test(active.src || "");
      if (!matches || active.closest("[data-vcg-ad-slot]")) return;
      const now = Date.now();
      if (now - lastAutoAdClickAt < 3000) return;
      lastAutoAdClickAt = now;
      telemetry.track({
        eventType: "ad_click",
        pagePath: window.location.pathname,
        metadata: {
          adNetwork: "adsense_auto",
          slotKey: "google_auto_ad",
          adId: active.id?.slice(0, 64) || "auto_ad",
          detectionMethod: "iframe_blur",
        },
      });
    };

    document.addEventListener("click", onDocumentClick);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      document.removeEventListener("click", onDocumentClick);
      window.removeEventListener("blur", onWindowBlur);
    };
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
