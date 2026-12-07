"use client";

import { Check, Link2 } from "lucide-react";
import React, { useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { buildShareableCurrentUrl } from "@/utils/urlFilters";

interface ShareFilterLinkButtonProps {
  label?: string;
  copiedLabel?: string;
  className?: string;
  onBuildUrl?: () => string;
}

export function ShareFilterLinkButton({
  label,
  copiedLabel,
  className = "",
  onBuildUrl,
}: ShareFilterLinkButtonProps) {
  const { language, t } = useTranslation();
  const isEn = language === "en-US";
  const resolvedLabel = label ?? t("ui.common.copy_link", isEn ? "Copy link" : "Copiar link");
  const resolvedCopied = copiedLabel ?? t("ui.common.link_copied", isEn ? "Link copied!" : "Link copiado!");
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const shareUrl = onBuildUrl ? onBuildUrl() : buildShareableCurrentUrl();
    if (!shareUrl) return;
    telemetry.trackButtonClick("share_filter_link", "filter_toolbar");

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      try {
        const input = document.createElement("input");
        input.value = shareUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        /* Ignore clipboard failure */
      }
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title={t(
        "ui.common.copy_share_url_title",
        isEn
          ? "Copy shareable URL with current filters"
          : "Copiar URL compartilhável com os filtros atuais"
      )}
      className={`font-gta inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold tracking-wider uppercase transition ${
        copied
          ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
          : "border-sky-400/35 bg-sky-500/15 text-sky-200 hover:border-sky-300/60 hover:bg-sky-500/25 hover:text-white"
      } ${className}`}
    >
      {copied ? (
        <Check className="size-3.5 text-emerald-300" />
      ) : (
        <Link2 className="size-3.5 text-sky-300" />
      )}
      {copied ? resolvedCopied : resolvedLabel}
    </button>
  );
}
