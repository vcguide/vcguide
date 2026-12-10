"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { useEffect, useState } from "react";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { authApi, httpClient } from "@/services/api/clients";
import {
  AUTH_BROADCAST_CHANNEL,
  type AuthBroadcastMessage,
  purgeLegacyAuthStorage,
  useAuthStore,
} from "@/store/useAuthStore";

export function QueryProvider({ children }: { children: React.ReactNode }) {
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
    purgeLegacyAuthStorage();

    let cancelled = false;
    const hydrateFromCookie = async () => {
      try {
        const user = await authApi.getMe(undefined, {
          suppressUnauthorizedHandler: true,
        });
        if (!cancelled) {
          const store = useAuthStore.getState();
          store.setUser(user);
          store.setHasHydrated(true);
        }
      } catch {
        if (!cancelled) {
          const store = useAuthStore.getState();
          store.clearSession({ broadcast: false });
          store.setHasHydrated(true);
        }
      }
    };

    void hydrateFromCookie();

    httpClient.setOnUnauthorized(() => {
      const store = useAuthStore.getState();
      if (store.isAuthenticated) {
        store.clearSession();
        queryClient.clear();
      }
    });

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel(AUTH_BROADCAST_CHANNEL);
        channel.onmessage = (event: MessageEvent<AuthBroadcastMessage>) => {
          if (event.data?.type === "logout") {
            useAuthStore.getState().clearSession({ broadcast: false });
            queryClient.clear();
          } else if (event.data?.type === "login") {
            void authApi
              .getMe(undefined, { suppressUnauthorizedHandler: true })
              .then((user) => {
                const store = useAuthStore.getState();
                store.setUser(user);
                store.setHasHydrated(true);
                void queryClient.invalidateQueries();
              })
              .catch(() => undefined);
          }
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      cancelled = true;
      httpClient.setOnUnauthorized(null);
      channel?.close();
    };
  }, [queryClient]);

  useEffect(() => {
    telemetry.initLifecycleHooks();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
