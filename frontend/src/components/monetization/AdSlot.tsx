"use client";

import { ExternalLink, Megaphone, Sparkles } from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useMonetization } from "@/context/MonetizationContext";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";

export type AdSlotKey =
  | "catalog_top"
  | "catalog_bottom"
  | "progress_top"
  | "progress_bottom"
  | "map_sidebar_footer"
  | "pin_drawer_bottom"
  | "mobile_nav_drawer";

interface AdSlotProps {
  slotKey: AdSlotKey;
  className?: string;
}

const CONSENT_STORAGE_KEY = "gta6maps-consent-v1";

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

function readStoredAdsConsent(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return false;
    if (raw === "accepted") return true;
    const parsed = JSON.parse(raw) as { ads?: unknown } | null;
    return parsed?.ads === true;
  } catch {
    return false;
  }
}

const SLOT_AFFILIATE_INDEX: Record<AdSlotKey, number> = {
  catalog_top: 0,
  catalog_bottom: 0,
  progress_top: 0,
  progress_bottom: 0,
  map_sidebar_footer: 0,
  pin_drawer_bottom: 0,
  mobile_nav_drawer: 0,
};

function resolveHouseNetwork(
  affiliateId: string,
  href: string
): "advertise_cta" | "house" {
  return affiliateId === "vcguide-contact-ads" || href.includes("/sobre")
    ? "advertise_cta"
    : "house";
}

export function AdSlot({ slotKey, className = "" }: AdSlotProps) {
  const { language, t } = useTranslation();
  const isEn = language.startsWith("en");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pushedAdRef = useRef(false);
  const trackedImpressionKeyRef = useRef<string | null>(null);
  const pointerOverAdRef = useRef(false);
  const touchResetTimerRef = useRef<number | null>(null);
  const lastAdsenseClickAtRef = useRef(0);

  const [inView, setInView] = useState(false);
  const [adsConsent, setAdsConsent] = useState(false);

  const monetization = useMonetization();
  const slotConfig = monetization.slots?.[slotKey];
  const adsenseClient =
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim() ||
    (monetization.adsenseEnabled ? monetization.adsenseClientId?.trim() : "");

  const canRenderAdsense = Boolean(
    slotConfig?.enabled &&
      slotConfig.provider === "adsense" &&
      adsenseClient &&
      slotConfig.adsenseSlotId?.trim() &&
      adsConsent
  );

  const activeAffiliates = useMemo(
    () => (monetization.affiliates ?? []).filter((a) => a.active),
    [monetization.affiliates]
  );

  const chosenAffiliate = useMemo(() => {
    if (activeAffiliates.length === 0) return null;
    const idx = SLOT_AFFILIATE_INDEX[slotKey] % activeAffiliates.length;
    return activeAffiliates[idx] ?? activeAffiliates[0] ?? null;
  }, [activeAffiliates, slotKey]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === "undefined") return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          setAdsConsent(readStoredAdsConsent());
          observer.disconnect();
        }
      },
      { rootMargin: "200px 0px" }
    );
    observer.observe(el);

    const onConsentUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{ ads?: boolean }>).detail;
      if (typeof detail?.ads === "boolean") {
        setAdsConsent(detail.ads);
      } else {
        setAdsConsent(readStoredAdsConsent());
      }
    };
    window.addEventListener("vcguide:consent-updated", onConsentUpdated);
    window.addEventListener("gta6maps:consent-updated", onConsentUpdated);

    return () => {
      observer.disconnect();
      window.removeEventListener("vcguide:consent-updated", onConsentUpdated);
      window.removeEventListener("gta6maps:consent-updated", onConsentUpdated);
    };
  }, []);

  useEffect(() => {
    if (!inView || !canRenderAdsense || pushedAdRef.current) return;
    if (typeof window === "undefined") return;
    try {
      pushedAdRef.current = true;
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      /* Ignore blocked or uninitialized AdSense script gracefully */
    }
  }, [inView, canRenderAdsense]);

  const adsenseSlotId = slotConfig?.adsenseSlotId?.trim() ?? "";
  const fallbackEnabled = monetization.fallbackEnabled !== false;
  const affiliateId = chosenAffiliate?.id ?? null;
  const affiliateHref = chosenAffiliate?.href ?? "";

  /* Ad impression tracking (once per network/slot/ad combination) */
  useEffect(() => {
    if (!inView) return;
    let adNetwork: string;
    let adId: string;
    if (canRenderAdsense) {
      adNetwork = "adsense";
      adId = adsenseSlotId || slotKey;
    } else if (fallbackEnabled && affiliateId) {
      adNetwork = resolveHouseNetwork(affiliateId, affiliateHref);
      adId = affiliateId;
    } else {
      return;
    }
    const key = `${adNetwork}:${slotKey}:${adId}`;
    if (trackedImpressionKeyRef.current === key) return;
    trackedImpressionKeyRef.current = key;
    telemetry.track({
      eventType: "ad_impression",
      metadata: { adNetwork, slotKey, adId },
    });
  }, [
    inView,
    canRenderAdsense,
    slotKey,
    adsenseSlotId,
    affiliateId,
    affiliateHref,
    fallbackEnabled,
  ]);

  /* AdSense click estimation: cross-origin iframe steals window focus on click */
  useEffect(() => {
    if (!canRenderAdsense || !inView || typeof window === "undefined") {
      return undefined;
    }
    const onWindowBlur = () => {
      const active = document.activeElement;
      const focusedOwnIframe =
        active?.tagName === "IFRAME" &&
        Boolean(containerRef.current?.contains(active));
      if (!pointerOverAdRef.current && !focusedOwnIframe) return;
      const now = Date.now();
      if (now - lastAdsenseClickAtRef.current < 3000) return;
      lastAdsenseClickAtRef.current = now;
      pointerOverAdRef.current = false;
      telemetry.track({
        eventType: "ad_click",
        metadata: {
          adNetwork: "adsense",
          slotKey,
          adId: adsenseSlotId || slotKey,
          detectionMethod: "iframe_blur",
        },
      });
    };
    window.addEventListener("blur", onWindowBlur);
    return () => {
      window.removeEventListener("blur", onWindowBlur);
      if (touchResetTimerRef.current !== null) {
        window.clearTimeout(touchResetTimerRef.current);
        touchResetTimerRef.current = null;
      }
    };
  }, [canRenderAdsense, inView, slotKey, adsenseSlotId]);

  if (slotConfig && !slotConfig.enabled) {
    return null;
  }

  const minHeightPx = slotConfig?.minHeightPx ?? 96;
  const isCompact =
    slotKey === "pin_drawer_bottom" ||
    slotKey === "map_sidebar_footer" ||
    slotKey === "mobile_nav_drawer";

  if (canRenderAdsense && slotConfig) {
    return (
      <div
        ref={containerRef}
        data-vcg-ad-slot={slotKey}
        onPointerEnter={() => {
          pointerOverAdRef.current = true;
        }}
        onPointerLeave={() => {
          pointerOverAdRef.current = false;
        }}
        onTouchStart={() => {
          pointerOverAdRef.current = true;
          if (touchResetTimerRef.current !== null) {
            window.clearTimeout(touchResetTimerRef.current);
          }
          touchResetTimerRef.current = window.setTimeout(() => {
            pointerOverAdRef.current = false;
            touchResetTimerRef.current = null;
          }, 1500);
        }}
        className={`w-full overflow-hidden rounded-xl border border-white/15 bg-gradient-to-b from-[#17112e]/95 to-[#110c22]/95 p-2.5 text-center shadow-lg ${className}`}
        style={{ minHeight: `${minHeightPx}px` }}
      >
        <div className="mb-1.5 flex items-center justify-between border-b border-white/10 px-1 pb-1 text-[10px] font-semibold tracking-wider text-white/50 uppercase">
          <span>{isEn ? "Advertisement" : "Publicidade"}</span>
          <span>Google AdSense</span>
        </div>
        {inView && (
          <ins
            className="adsbygoogle block w-full"
            style={{ display: "block", minHeight: `${minHeightPx - 20}px` }}
            data-ad-client={adsenseClient}
            data-ad-slot={slotConfig.adsenseSlotId.trim()}
            data-ad-format={slotConfig.format === "fluid" ? "fluid" : "auto"}
            data-full-width-responsive="true"
          />
        )}
      </div>
    );
  }

  if (monetization.fallbackEnabled === false || !chosenAffiliate) {
    return <div ref={containerRef} aria-hidden="true" />;
  }

  const badge =
    isEn && chosenAffiliate.badgeEn
      ? chosenAffiliate.badgeEn
      : chosenAffiliate.badgePt;
  const title =
    isEn && chosenAffiliate.titleEn
      ? chosenAffiliate.titleEn
      : chosenAffiliate.titlePt;
  const subtitle =
    isEn && chosenAffiliate.subtitleEn
      ? chosenAffiliate.subtitleEn
      : chosenAffiliate.subtitlePt;
  const cta =
    isEn && chosenAffiliate.ctaEn
      ? chosenAffiliate.ctaEn
      : chosenAffiliate.ctaPt;
  const accentHex = chosenAffiliate.accentHex || "#ec4899";
  const isExternal = chosenAffiliate.href.startsWith("http");

  const cardInner = (
    <div
      className={`group flex w-full items-center justify-between gap-3 rounded-xl border border-pink-400/40 bg-gradient-to-r from-[#231747]/95 via-[#181131]/95 to-[#2c1540]/95 shadow-[0_0_24px_rgba(236,72,153,0.16)] transition hover:border-pink-300/75 hover:shadow-[0_0_30px_rgba(236,72,153,0.28)] ${
        isCompact ? "flex-col items-start p-3" : "flex-col p-4 sm:flex-row"
      }`}
      style={{
        minHeight: `${minHeightPx}px`,
        boxShadow: `inset 3px 0 0 ${accentHex}`,
      }}
    >
      <div className="min-w-0 space-y-1 text-left">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="font-gta inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-black uppercase shadow-sm"
            style={{ backgroundColor: accentHex }}
          >
            <span className="size-1.5 animate-pulse rounded-full bg-black/75" />
            <Megaphone className="size-3" />
            {badge}
          </span>
          <span className="text-[10px] font-semibold tracking-wider text-pink-200/75 uppercase">
            {t("ui.ads.featured_label", "Destaque · Espaço Publicitário")}
          </span>
        </div>

        <p
          className={`font-bold text-white ${
            isCompact ? "text-xs leading-snug" : "text-sm leading-snug sm:text-base"
          }`}
        >
          {title}
        </p>
        <p
          className={`leading-relaxed text-white/75 ${
            isCompact ? "line-clamp-2 text-[11px]" : "text-xs"
          }`}
        >
          {subtitle ||
            t("ui.ads.partner_hint", "Confira novidades e apoie o VC Guide")}
        </p>
      </div>

      <span
        className={`font-gta inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#ec4899] to-[#8b5cf6] font-extrabold tracking-wider text-white uppercase shadow-md transition group-hover:brightness-110 ${
          isCompact ? "w-full px-3 py-1.5 text-[11px]" : "px-4 py-2 text-xs"
        }`}
      >
        <Sparkles className="size-3.5" />
        <span>{cta}</span>
        {isExternal && <ExternalLink className="size-3" />}
      </span>
    </div>
  );

  const handleTrackClick = () => {
    telemetry.track({
      eventType: "ad_click",
      metadata: {
        adNetwork: resolveHouseNetwork(chosenAffiliate.id, chosenAffiliate.href),
        slotKey,
        adId: chosenAffiliate.id,
        targetHref: chosenAffiliate.href,
      },
    });
  };

  return (
    <aside
      ref={containerRef}
      aria-label={isEn ? "Sponsored partner" : "Anúncio de parceiro"}
      className={className}
    >
      {isExternal ? (
        <a
          href={chosenAffiliate.href}
          target="_blank"
          rel="sponsored noopener noreferrer"
          onClick={handleTrackClick}
          className="block"
        >
          {cardInner}
        </a>
      ) : (
        <Link
          href={chosenAffiliate.href}
          onClick={handleTrackClick}
          className="block"
        >
          {cardInner}
        </Link>
      )}
    </aside>
  );
}
