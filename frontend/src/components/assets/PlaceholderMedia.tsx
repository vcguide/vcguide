"use client";

import { cn } from "@/lib/utils";
import { useAssets } from "@/context/AssetContext";

export function PlaceholderMedia({
  type,
  alt,
  className,
}: {
  type: "videoThumbnail" | "pinScreenshot";
  alt: string;
  className?: string;
}) {
  const assets = useAssets();
  const src = assets.getPlaceholder(type);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={cn("h-full w-full object-cover", className)}
    />
  );
}
