"use client";

import { cn } from "@/lib/utils";
import { useAssets } from "@/context/AssetContext";

const SIZE_CLASSES = {
  xs: "size-4",
  sm: "size-5",
  md: "size-6",
  lg: "size-8",
} as const;

export function AssetIcon({
  iconKey,
  alt,
  size = "sm",
  dimmed = false,
  className,
}: {
  iconKey: string;
  alt?: string;
  size?: keyof typeof SIZE_CLASSES;
  dimmed?: boolean;
  className?: string;
}) {
  const assets = useAssets();
  const icon = assets.getIcon(iconKey);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={icon.path}
      alt={alt ?? icon.labelPt}
      loading="lazy"
      decoding="async"
      className={cn(
        "shrink-0 select-none transition-opacity",
        SIZE_CLASSES[size],
        dimmed && "opacity-35 grayscale-[35%]",
        className
      )}
    />
  );
}
