import type { VideoProvidersConfig } from "../../config/ConfigSchemas.js";
import { ValidationError } from "../errors/AppError.js";
import { SafeUrlValidator } from "./SafeUrlValidator.js";
import { VideoUrlParser } from "./VideoUrlParser.js";

export const MAX_CATALOG_IMAGES = 5;
export const MAX_CATALOG_IMAGE_DATA_URL_CHARS = 1_800_000;

export interface ShoppingRoutePieceInput {
  storePinId: number;
  storePinSlug: string;
  storePinTitlePt: string;
  priceUsd: number;
}

export interface ShoppingStoreStop {
  order: number;
  storePinId: number;
  storePinSlug: string;
  storePinTitlePt: string;
  itemsCount: number;
  subtotalUsd: number;
}

export interface ShoppingRouteSummary {
  stops: ShoppingStoreStop[];
  totalStoresCount: number;
  totalPriceUsd: number;
}

export interface GuideCompletionSummary {
  completedCount: number;
  totalSteps: number;
  completionPercent: number;
  isComplete: boolean;
}

/**
 * Deduplicates store stops from an outfit's pieces preserving first-seen store order,
 * accumulating per-store piece count and USD subtotal.
 */
export function deduplicateShoppingStoreStops(
  items: ShoppingRoutePieceInput[]
): ShoppingRouteSummary {
  const byPinId = new Map<number, ShoppingStoreStop>();
  let totalPriceUsd = 0;

  for (const item of items) {
    const safePrice = Math.max(0, Math.round(item.priceUsd));
    totalPriceUsd += safePrice;

    const existing = byPinId.get(item.storePinId);
    if (existing) {
      existing.itemsCount += 1;
      existing.subtotalUsd += safePrice;
      continue;
    }

    byPinId.set(item.storePinId, {
      order: byPinId.size + 1,
      storePinId: item.storePinId,
      storePinSlug: item.storePinSlug,
      storePinTitlePt: item.storePinTitlePt,
      itemsCount: 1,
      subtotalUsd: safePrice,
    });
  }

  const stops = Array.from(byPinId.values());
  return {
    stops,
    totalStoresCount: stops.length,
    totalPriceUsd,
  };
}

/**
 * Computes completion percentage and boolean flag across a guide's canonical step IDs.
 */
export function computeGuideCompletion(
  completedStepIds: Iterable<number>,
  validStepIds: Iterable<number>
): GuideCompletionSummary {
  const validSet = new Set<number>(validStepIds);
  const totalSteps = validSet.size;
  if (totalSteps === 0) {
    return {
      completedCount: 0,
      totalSteps: 0,
      completionPercent: 0,
      isComplete: false,
    };
  }

  let completedCount = 0;
  const seen = new Set<number>();
  for (const id of completedStepIds) {
    if (validSet.has(id) && !seen.has(id)) {
      seen.add(id);
      completedCount += 1;
    }
  }

  const completionPercent = Math.round((completedCount / totalSteps) * 100);
  return {
    completedCount,
    totalSteps,
    completionPercent,
    isComplete: completedCount === totalSteps,
  };
}

/**
 * Deterministically normalizes a catalog title into a URL-safe kebab-case slug.
 */
export function slugifyCatalogTitle(raw: string, suffix?: string): string {
  const base = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const safeBase = base.length > 0 ? base : "item";
  const combined = suffix ? `${safeBase}-${suffix}` : safeBase;
  return combined.slice(0, 120).replace(/-+$/g, "");
}

/**
 * Returns true when an authenticated actor holds staff/moderator/creator/admin
 * privileges sufficient to publish social catalog submissions immediately without
 * entering the human moderation queue.
 */
export function canAutoApproveCatalogSubmission(
  permissions: readonly string[],
  moduleModeratePermission: string
): boolean {
  return (
    permissions.includes("*") ||
    permissions.includes(moduleModeratePermission) ||
    permissions.includes("moderation:review") ||
    permissions.includes("admin:ops") ||
    permissions.includes("submissions:auto_approve")
  );
}

/**
 * Normalizes and validates up to 5 safe image sources (`imageUrls` + legacy `primaryImageUrl`)
 * and 1 optional video URL (YouTube, Shorts, TikTok, Instagram Reels, X/Twitter, or HTTPS MP4/WebM).
 */
export function normalizeCatalogMedia(input: {
  imageUrls?: readonly string[] | null;
  primaryImageUrl?: string | null;
  videoUrl?: string | null;
  providersConfig: VideoProvidersConfig;
}): {
  imageUrls: string[];
  primaryImageUrl: string | null;
  videoUrl: string | null;
} {
  const candidates: string[] = [];
  if (Array.isArray(input.imageUrls)) {
    for (const raw of input.imageUrls) {
      if (typeof raw === "string" && raw.trim().length > 0) {
        candidates.push(raw.trim());
      }
    }
  }
  if (
    typeof input.primaryImageUrl === "string" &&
    input.primaryImageUrl.trim().length > 0 &&
    !Array.isArray(input.imageUrls)
  ) {
    candidates.unshift(input.primaryImageUrl.trim());
  } else if (
    typeof input.primaryImageUrl === "string" &&
    input.primaryImageUrl.trim().length > 0 &&
    candidates.length === 0
  ) {
    candidates.push(input.primaryImageUrl.trim());
  }

  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const url of candidates) {
    if (seen.has(url)) continue;
    seen.add(url);
    deduped.push(url);
  }

  if (deduped.length > MAX_CATALOG_IMAGES) {
    throw new ValidationError(
      `Você pode anexar no máximo ${MAX_CATALOG_IMAGES} imagens.`,
      [
        {
          name: "imageUrls",
          reason: `Máximo de ${MAX_CATALOG_IMAGES} imagens permitido.`,
        },
      ]
    );
  }

  for (const img of deduped) {
    if (
      !SafeUrlValidator.isSafeImageSource(img, {
        maxDataUrlChars: MAX_CATALOG_IMAGE_DATA_URL_CHARS,
      })
    ) {
      throw new ValidationError("Uma ou mais imagens possuem URL ou formato inválido.", [
        {
          name: "imageUrls",
          reason: "Use URL HTTPS válida ou imagem PNG/JPEG/WEBP enviada pelo formulário.",
        },
      ]);
    }
  }

  let normalizedVideoUrl: string | null = null;
  if (typeof input.videoUrl === "string" && input.videoUrl.trim().length > 0) {
    const trimmedVideo = input.videoUrl.trim();
    const parsedVideo = VideoUrlParser.parse(trimmedVideo, input.providersConfig);
    if (parsedVideo) {
      normalizedVideoUrl = parsedVideo.originalUrl;
    } else if (
      SafeUrlValidator.isSafeHttpUrl(trimmedVideo, {
        allowHttp: false,
        maxLength: 500,
      })
    ) {
      const parsedUrl = new URL(trimmedVideo);
      const host = parsedUrl.hostname.toLowerCase();
      const isXPost =
        (host === "x.com" ||
          host === "www.x.com" ||
          host === "twitter.com" ||
          host === "www.twitter.com") &&
        /\/status\/\d+/.test(parsedUrl.pathname);
      const isDirectVideo = /\.(mp4|webm)$/i.test(parsedUrl.pathname);
      if (!isXPost && !isDirectVideo) {
        throw new ValidationError(
          "URL de vídeo não reconhecida ou provedor não autorizado.",
          [
            {
              name: "videoUrl",
              reason:
                "Informe um link válido do YouTube, Shorts, TikTok, Instagram Reels, X/Twitter ou vídeo .mp4/.webm HTTPS.",
            },
          ]
        );
      }
      normalizedVideoUrl = trimmedVideo;
    } else {
      throw new ValidationError("URL de vídeo inválida.", [
        {
          name: "videoUrl",
          reason: "A URL do vídeo precisa usar HTTPS e domínio público válido.",
        },
      ]);
    }
  }

  return {
    imageUrls: deduped,
    primaryImageUrl: deduped[0] ?? null,
    videoUrl: normalizedVideoUrl,
  };
}
