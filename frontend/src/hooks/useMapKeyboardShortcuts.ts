"use client";

import { useEffect } from "react";

interface UseMapKeyboardShortcutsOptions {
  welcomeModalOpen: boolean;
  paletteOpen: boolean;
  hasDraftMarker: boolean;
  syncDialogOpen: boolean;
  authModalOpen: boolean;
  selectedPinSlug: string | null;
  selectedNeighborhoodSlug?: string | null;
  hasActiveRoute: boolean;
  sidebarOpen: boolean;
  onDismissWelcome: () => void;
  onTogglePalette: () => void;
  onClosePalette: () => void;
  onCancelDraftMarker: () => void;
  onCloseSyncDialog: () => void;
  onCloseAuthModal: () => void;
  onClearSelectedPin: () => void;
  onClearSelectedNeighborhood?: () => void;
  onClearActiveRoute: () => void;
  onCloseSidebar: () => void;
}

/**
 * Coordinates global Cmd/Ctrl+K quick search and priority-ordered ESC dismissal.
 */
export function useMapKeyboardShortcuts(opts: UseMapKeyboardShortcutsOptions): void {
  const {
    welcomeModalOpen,
    paletteOpen,
    hasDraftMarker,
    syncDialogOpen,
    authModalOpen,
    selectedPinSlug,
    selectedNeighborhoodSlug,
    hasActiveRoute,
    sidebarOpen,
    onDismissWelcome,
    onTogglePalette,
    onClosePalette,
    onCancelDraftMarker,
    onCloseSyncDialog,
    onCloseAuthModal,
    onClearSelectedPin,
    onClearSelectedNeighborhood,
    onClearActiveRoute,
    onCloseSidebar,
  } = opts;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onTogglePalette();
        return;
      }

      if (event.key !== "Escape") return;
      if (welcomeModalOpen) {
        onDismissWelcome();
        return;
      }
      if (paletteOpen) {
        onClosePalette();
        return;
      }
      if (hasDraftMarker) {
        onCancelDraftMarker();
        return;
      }
      if (syncDialogOpen) {
        onCloseSyncDialog();
        return;
      }
      if (authModalOpen) {
        onCloseAuthModal();
        return;
      }
      if (selectedPinSlug) {
        onClearSelectedPin();
        return;
      }
      if (selectedNeighborhoodSlug && onClearSelectedNeighborhood) {
        onClearSelectedNeighborhood();
        return;
      }
      if (hasActiveRoute) {
        onClearActiveRoute();
        return;
      }
      if (sidebarOpen) {
        onCloseSidebar();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    welcomeModalOpen,
    paletteOpen,
    hasDraftMarker,
    syncDialogOpen,
    authModalOpen,
    selectedPinSlug,
    selectedNeighborhoodSlug,
    hasActiveRoute,
    sidebarOpen,
    onDismissWelcome,
    onTogglePalette,
    onClosePalette,
    onCancelDraftMarker,
    onCloseSyncDialog,
    onCloseAuthModal,
    onClearSelectedPin,
    onClearSelectedNeighborhood,
    onClearActiveRoute,
    onCloseSidebar,
  ]);
}
