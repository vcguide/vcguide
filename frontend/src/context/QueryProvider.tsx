"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { useEffect, useState } from "react";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { httpClient } from "@/services/api/clients";
import { useAuthStore } from "@/store/useAuthStore";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((s) => s.token);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  useEffect(() => {
    httpClient.setOnUnauthorized(() => {
      useAuthStore.getState().clearSession();
    });
    return () => {
      httpClient.setOnUnauthorized(null);
    };
  }, []);

  useEffect(() => {
    telemetry.setBearerToken(token);
  }, [token]);

  useEffect(() => {
    telemetry.initLifecycleHooks();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
