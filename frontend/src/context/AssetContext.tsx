"use client";

import React, { createContext, useContext, useMemo } from "react";
import { AssetRegistry } from "@/services/assets/AssetRegistry";
import type { AssetsConfigDto } from "@/types/config";

const AssetContext = createContext<AssetRegistry | undefined>(undefined);

export function AssetProvider({
  assetsConfig,
  children,
}: {
  assetsConfig: AssetsConfigDto;
  children: React.ReactNode;
}) {
  const registry = useMemo(
    () => new AssetRegistry(assetsConfig),
    [assetsConfig]
  );

  return (
    <AssetContext.Provider value={registry}>{children}</AssetContext.Provider>
  );
}

export function useAssets(): AssetRegistry {
  const ctx = useContext(AssetContext);
  if (!ctx) {
    throw new Error("useAssets must be used within an AssetProvider");
  }
  return ctx;
}
