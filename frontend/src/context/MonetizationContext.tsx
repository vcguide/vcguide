"use client";

import React, { createContext, useContext, useMemo } from "react";
import type { AppConfigDto } from "@/types/config";

export type MonetizationConfigDto = NonNullable<AppConfigDto["monetization"]>;

const DEFAULT_MONETIZATION: MonetizationConfigDto = {
  adsenseEnabled: false,
  adsenseClientId: "",
  consentModeDefaultDenied: true,
  adsTxtConfigured: false,
  fallbackEnabled: true,
  slots: {},
  affiliates: [],
};

const MonetizationContext =
  createContext<MonetizationConfigDto>(DEFAULT_MONETIZATION);

export function MonetizationProvider({
  monetization,
  children,
}: {
  monetization?: MonetizationConfigDto;
  children: React.ReactNode;
}) {
  const value = useMemo(
    () => monetization ?? DEFAULT_MONETIZATION,
    [monetization]
  );

  return (
    <MonetizationContext.Provider value={value}>
      {children}
    </MonetizationContext.Provider>
  );
}

export function useMonetization(): MonetizationConfigDto {
  return useContext(MonetizationContext);
}
