"use client";

import { cn } from "cn";
import { useAssets } from "@/context/AssetContext";

export function BrandLogo({
  brandName,
  variant = "dark",
  className,
}: {
  brandName: string;
  variant?: "dark" | "light";
  className?: string;
}) {
  const assets = useAssets();
  const src = `${assets.getLogoPath(variant)}?v=3`;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={brandName}
      width={160}
      height={32}
      className={cn("h-7 w-auto select-none", className)}
    />
  );
}
