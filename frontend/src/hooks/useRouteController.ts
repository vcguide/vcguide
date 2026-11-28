"use client";

import { useCallback, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { mapApi } from "@/services/api/clients";
import type { OptimizedRouteResponseDto } from "@/types/config";

export interface ActiveRouteState {
  id: string;
  label: string;
  data: OptimizedRouteResponseDto;
}

interface UseRouteControllerOptions {
  foundPinIds: number[];
  onClearSelectedPin: () => void;
  onFocusCoords: (x: number, y: number, zoom?: number) => void;
  onNotify: (kind: "success" | "info" | "error", text: string) => void;
}

export function useRouteController({
  foundPinIds,
  onClearSelectedPin,
  onFocusCoords,
  onNotify,
}: UseRouteControllerOptions) {
  const { t } = useTranslation();
  const [activeRoute, setActiveRoute] = useState<ActiveRouteState | null>(null);
  const [onlyRoutePins, setOnlyRoutePins] = useState(false);
  const [isUpdatingRoute, setIsUpdatingRoute] = useState(false);

  const replanRouteByPinIds = useCallback(
    async (nextPinIds: number[], label: string, optimizeOrder: boolean) => {
      if (nextPinIds.length === 0) {
        setActiveRoute(null);
        setOnlyRoutePins(false);
        return;
      }
      setIsUpdatingRoute(true);
      try {
        const result = await mapApi.planStreetRoute({
          pinIds: nextPinIds,
          excludePinIds: foundPinIds,
          optimizeOrder,
        });
        setActiveRoute((prev) => ({
          id: prev?.id ?? `rt-${Date.now()}`,
          label,
          data: result,
        }));
      } catch {
        onNotify(
          "error",
          t("ui.route.error_replan", "Não foi possível atualizar a rota pelas ruas.")
        );
      } finally {
        setIsUpdatingRoute(false);
      }
    },
    [foundPinIds, onNotify, t]
  );

  const handleTraceRouteForCategory = useCallback(
    async (categorySlug: string, categoryLabel: string) => {
      setIsUpdatingRoute(true);
      try {
        const result = await mapApi.planStreetRoute({
          categorySlug,
          excludePinIds: foundPinIds,
          maxStops: 25,
          optimizeOrder: true,
        });
        if (result.stopsCount === 0) {
          onNotify(
            "info",
            t(
              "ui.route.all_completed",
              `Todos os pontos de ${categoryLabel} já foram concluídos!`,
              { name: categoryLabel }
            )
          );
          return;
        }
        const routeId = `rt-${Date.now()}`;
        onClearSelectedPin();
        setActiveRoute({ id: routeId, label: categoryLabel, data: result });
        telemetry.track({
          eventType: "route_started",
          categorySlug,
          routeId,
          metadata: { stopsCount: result.stopsCount },
        });
        const firstStop = result.stops[0];
        if (firstStop) {
          onFocusCoords(firstStop.x, firstStop.y, 4.5);
        }
        onNotify(
          "success",
          t(
            "ui.route.traced_success",
            `Rota pelas ruas traçada: ${result.stopsCount} paradas em ${categoryLabel}.`,
            { count: result.stopsCount, name: categoryLabel }
          )
        );
      } catch {
        onNotify(
          "error",
          t("ui.route.error_calculate", "Não foi possível calcular a rota agora.")
        );
      } finally {
        setIsUpdatingRoute(false);
      }
    },
    [foundPinIds, onClearSelectedPin, onFocusCoords, onNotify, t]
  );

  const handleAddStopToRoute = useCallback(
    async (pinId: number) => {
      const currentIds = activeRoute?.data.stops.map((s) => s.id) ?? [];
      if (currentIds.includes(pinId)) {
        onNotify(
          "info",
          t("ui.route.already_in_route", "Este local já está na rota ativa.")
        );
        return;
      }
      const nextIds = [...currentIds, pinId];
      const nextLabel =
        activeRoute?.label ?? t("ui.route.custom_label", "Rota Personalizada");
      onClearSelectedPin();
      telemetry.track({
        eventType: "route_stop_added",
        routeId: activeRoute?.id ?? null,
        metadata: { pinId },
      });
      await replanRouteByPinIds(nextIds, nextLabel, false);
      onNotify("success", t("ui.route.stop_added", "Parada adicionada à rota."));
    },
    [activeRoute, onClearSelectedPin, onNotify, replanRouteByPinIds, t]
  );

  const handleMoveRouteStop = useCallback(
    async (fromIndex: number, toIndex: number) => {
      if (!activeRoute) return;
      const ids = activeRoute.data.stops.map((s) => s.id);
      if (
        fromIndex < 0 ||
        fromIndex >= ids.length ||
        toIndex < 0 ||
        toIndex >= ids.length ||
        fromIndex === toIndex
      ) {
        return;
      }
      const copy = [...ids];
      const [moved] = copy.splice(fromIndex, 1);
      if (moved === undefined) return;
      copy.splice(toIndex, 0, moved);
      telemetry.track({
        eventType: "route_reordered",
        routeId: activeRoute.id,
        metadata: { fromIndex, toIndex },
      });
      await replanRouteByPinIds(copy, activeRoute.label, false);
    },
    [activeRoute, replanRouteByPinIds]
  );

  const handleRemoveRouteStop = useCallback(
    async (pinId: number) => {
      if (!activeRoute) return;
      const remaining = activeRoute.data.stops
        .map((s) => s.id)
        .filter((id) => id !== pinId);
      await replanRouteByPinIds(remaining, activeRoute.label, false);
    },
    [activeRoute, replanRouteByPinIds]
  );

  const handleOptimizeActiveRoute = useCallback(async () => {
    if (!activeRoute) return;
    const ids = activeRoute.data.stops.map((s) => s.id);
    await replanRouteByPinIds(ids, activeRoute.label, true);
    onNotify(
      "success",
      t(
        "ui.route.optimized_toast",
        "Ordem otimizada pelo menor trajeto nas ruas!"
      )
    );
  }, [activeRoute, onNotify, replanRouteByPinIds, t]);

  const clearRoute = useCallback(() => {
    if (activeRoute) {
      const doneCount = activeRoute.data.stops.filter((s) =>
        foundPinIds.includes(s.id)
      ).length;
      telemetry.track({
        eventType:
          doneCount >= activeRoute.data.stops.length &&
          activeRoute.data.stops.length > 0
            ? "route_completed"
            : "route_abandoned",
        routeId: activeRoute.id,
        metadata: {
          doneCount,
          totalStops: activeRoute.data.stops.length,
        },
      });
    }
    setActiveRoute(null);
    setOnlyRoutePins(false);
  }, [activeRoute, foundPinIds]);

  const handleTraceRouteForPins = useCallback(
    async (pinIds: number[], label: string, optimizeOrder = true) => {
      const uniqueIds = Array.from(
        new Set(pinIds.filter((id) => Number.isInteger(id) && id > 0))
      ).slice(0, 60);
      if (uniqueIds.length === 0) return;

      setIsUpdatingRoute(true);
      try {
        const result = await mapApi.planStreetRoute({
          pinIds: uniqueIds,
          optimizeOrder,
        });
        if (result.stopsCount === 0) return;
        const routeId = `rt-${Date.now()}`;
        onClearSelectedPin();
        setActiveRoute({ id: routeId, label, data: result });
        telemetry.track({
          eventType: "route_started",
          routeId,
          metadata: { stopsCount: result.stopsCount, label },
        });
        const firstStop = result.stops[0];
        if (firstStop) {
          onFocusCoords(firstStop.x, firstStop.y, 4.5);
        }
        onNotify(
          "success",
          t(
            "ui.route.traced_success",
            `Rota pelas ruas traçada: ${result.stopsCount} paradas em ${label}.`,
            { count: result.stopsCount, name: label }
          )
        );
      } catch {
        onNotify(
          "error",
          t("ui.route.error_calculate", "Não foi possível calcular a rota agora.")
        );
      } finally {
        setIsUpdatingRoute(false);
      }
    },
    [onClearSelectedPin, onFocusCoords, onNotify, t]
  );

  const hydrateSharedRoute = useCallback(
    (routeParam: string, customLabel?: string | null) => {
      const routeIds = routeParam
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0)
        .slice(0, 60);
      if (routeIds.length === 0) return;

      void mapApi
        .planStreetRoute({
          pinIds: routeIds,
          optimizeOrder: false,
        })
        .then((result) => {
          if (result.stops.length > 0) {
            setActiveRoute({
              id: `shared-${Date.now()}`,
              label:
                customLabel?.trim() ||
                t("ui.route.shared_label", "Rota Compartilhada"),
              data: result,
            });
          }
        })
        .catch(() => {
          /* Ignore invalid shared route IDs */
        });
    },
    [t]
  );

  return {
    activeRoute,
    onlyRoutePins,
    setOnlyRoutePins,
    isUpdatingRoute,
    handleTraceRouteForCategory,
    handleTraceRouteForPins,
    handleAddStopToRoute,
    handleMoveRouteStop,
    handleRemoveRouteStop,
    handleOptimizeActiveRoute,
    clearRoute,
    hydrateSharedRoute,
  };
}
