import { beforeEach, describe, expect, it, vi } from "vitest";
import { personalNoteApi } from "@/services/api/clients";
import {
  buildNoteScopeKey,
  getNoteScope,
  usePersonalNotesStore,
} from "./usePersonalNotesStore";

vi.mock("@/services/api/clients", () => ({
  personalNoteApi: {
    listNotes: vi.fn(),
    upsertNote: vi.fn(),
    deleteNote: vi.fn(),
  },
}));

describe("usePersonalNotesStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePersonalNotesStore.setState({
      notesByKey: {},
      hydratedScopes: {},
      isHydrating: false,
    });
  });

  it("isolates notes across guest and distinct authenticated users", async () => {
    const store = usePersonalNotesStore.getState();

    await store.saveNote({
      scope: getNoteScope(null),
      targetType: "pin",
      targetSlug: "vice-beach-bar",
      targetTitle: "Vice Beach Bar",
      content: "Nota local anônima",
      token: null,
    });

    vi.mocked(personalNoteApi.upsertNote).mockResolvedValueOnce({
      id: 11,
      userId: 42,
      targetType: "pin",
      targetSlug: "vice-beach-bar",
      targetTitle: "Vice Beach Bar",
      content: "Nota privada usuário 42",
      createdAt: 1000,
      updatedAt: 2000,
    });

    await store.saveNote({
      scope: getNoteScope(42),
      targetType: "pin",
      targetSlug: "vice-beach-bar",
      targetTitle: "Vice Beach Bar",
      content: "Nota privada usuário 42",
      token: "jwt-42",
    });

    const state = usePersonalNotesStore.getState();
    expect(state.getNote("guest", "pin", "vice-beach-bar")?.content).toBe(
      "Nota local anônima"
    );
    expect(state.getNote("user:42", "pin", "vice-beach-bar")?.content).toBe(
      "Nota privada usuário 42"
    );
    expect(state.getNote("user:99", "pin", "vice-beach-bar")).toBeNull();
    expect(state.listNotesForScope("user:42")).toHaveLength(1);
    expect(state.listNotesForScope("user:99")).toHaveLength(0);
  });

  it("hydrates from cloud once per scope and replaces stale entries for that user", async () => {
    vi.mocked(personalNoteApi.listNotes).mockResolvedValueOnce([
      {
        id: 21,
        userId: 7,
        targetType: "vehicle",
        targetSlug: "cheetah-classic",
        targetTitle: "Grotti Cheetah Classic",
        content: "Spawn na garagem sul",
        createdAt: 1000,
        updatedAt: 3000,
      },
    ]);

    usePersonalNotesStore.setState({
      notesByKey: {
        [buildNoteScopeKey("guest", "cheat", "god-mode")]: {
          id: null,
          targetType: "cheat",
          targetSlug: "god-mode",
          targetTitle: "Modo Invencível",
          content: "Convidado",
          createdAt: 500,
          updatedAt: 500,
        },
        [buildNoteScopeKey("user:7", "outfit", "stale-outfit")]: {
          id: 5,
          targetType: "outfit",
          targetSlug: "stale-outfit",
          targetTitle: "Stale",
          content: "Old",
          createdAt: 100,
          updatedAt: 100,
        },
      },
      hydratedScopes: {},
    });

    await usePersonalNotesStore.getState().hydrateFromCloud("jwt-7", 7);

    const next = usePersonalNotesStore.getState();
    expect(next.getNote("guest", "cheat", "god-mode")?.content).toBe(
      "Convidado"
    );
    expect(next.getNote("user:7", "outfit", "stale-outfit")).toBeNull();
    expect(next.getNote("user:7", "vehicle", "cheetah-classic")?.content).toBe(
      "Spawn na garagem sul"
    );
    expect(next.hydratedScopes["user:7"]).toBe(true);
  });

  it("rolls back optimistic save and delete if API fails", async () => {
    const key = buildNoteScopeKey("user:7", "easter_egg", "ufo-sighting");
    usePersonalNotesStore.setState({
      notesByKey: {
        [key]: {
          id: 99,
          targetType: "easter_egg",
          targetSlug: "ufo-sighting",
          targetTitle: "UFO",
          content: "Versão anterior",
          createdAt: 100,
          updatedAt: 200,
        },
      },
    });

    vi.mocked(personalNoteApi.upsertNote).mockRejectedValueOnce(
      new Error("network down")
    );

    await expect(
      usePersonalNotesStore.getState().saveNote({
        scope: "user:7",
        targetType: "easter_egg",
        targetSlug: "ufo-sighting",
        targetTitle: "UFO",
        content: "Nova tentativa",
        token: "jwt-7",
      })
    ).rejects.toThrow("network down");

    expect(
      usePersonalNotesStore.getState().getNote("user:7", "easter_egg", "ufo-sighting")
        ?.content
    ).toBe("Versão anterior");

    vi.mocked(personalNoteApi.deleteNote).mockRejectedValueOnce(
      new Error("delete blocked")
    );

    await expect(
      usePersonalNotesStore.getState().deleteNote({
        scope: "user:7",
        targetType: "easter_egg",
        targetSlug: "ufo-sighting",
        token: "jwt-7",
      })
    ).rejects.toThrow("delete blocked");

    expect(
      usePersonalNotesStore.getState().getNote("user:7", "easter_egg", "ufo-sighting")
        ?.content
    ).toBe("Versão anterior");
  });
});
