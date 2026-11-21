"use client";

import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "@/context/TranslationContext";
import { ChecklistApiService } from "@/services/api/ChecklistApiService";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import { useAuthStore } from "@/store/useAuthStore";
import { useMapStore } from "@/store/useMapStore";

export interface ChecklistToastMessage {
  id: number;
  kind: "success" | "error" | "info";
  text: string;
}

/**
 * Coordinates anonymous localStorage checklist toggles with optional authenticated
 * PostgreSQL + Redis synchronization when the user explicitly opts into cloud sync.
 */
export function useChecklistController() {
  const { t } = useTranslation();
  const checklistApi = useMemo(() => new ChecklistApiService(), []);
  const toggleFoundPinLocal = useMapStore((s) => s.toggleFoundPinLocal);
  const setFoundPinIds = useMapStore((s) => s.setFoundPinIds);
  const token = useAuthStore((s) => s.token);
  const syncMode = useAuthStore((s) => s.syncMode);

  const [toast, setToast] = useState<ChecklistToastMessage | null>(null);
  const [isSyncingPin, setIsSyncingPin] = useState(false);

  const showToast = useCallback(
    (kind: ChecklistToastMessage["kind"], text: string) => {
      setToast({ id: Date.now(), kind, text });
    },
    []
  );

  const togglePin = useCallback(
    async (pinId: number) => {
      const nowFound = toggleFoundPinLocal(pinId);

      if (!token || syncMode !== "synced") {
        return;
      }

      setIsSyncingPin(true);
      try {
        const res = nowFound
          ? await checklistApi.markPinFound(token, pinId)
          : await checklistApi.unmarkPinFound(token, pinId);
        setFoundPinIds(res.pinIds);
      } catch (err) {
        /* Revert optimistic change when cloud persistence fails */
        toggleFoundPinLocal(pinId);
        const normalized = ErrorMapper.normalize(err, t);
        showToast("error", `${normalized.title}: ${normalized.message}`);
      } finally {
        setIsSyncingPin(false);
      }
    },
    [
      checklistApi,
      setFoundPinIds,
      showToast,
      syncMode,
      t,
      toggleFoundPinLocal,
      token,
    ]
  );

  return {
    togglePin,
    isSyncingPin,
    toast,
    showToast,
    clearToast: () => setToast(null),
  };
}
