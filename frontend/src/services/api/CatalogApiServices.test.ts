import { describe, expect, it, vi } from "vitest";
import { EasterEggApiService } from "./EasterEggApiService";
import { FashionApiService } from "./FashionApiService";
import type { HttpClient } from "./HttpClient";
import { VehicleApiService } from "./VehicleApiService";

function createMockHttpClient() {
  return {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  };
}

describe("Catalog API Services (Fashion, Vehicle, EasterEgg)", () => {
  it("FashionApiService serializes queries and passes bearer token on outfit actions", async () => {
    const http = createMockHttpClient();
    const service = new FashionApiService(http as unknown as HttpClient);

    http.get.mockResolvedValueOnce({
      ok: true,
      data: { storePinSlug: "gps-clothing-3", items: [{ id: 1 }], totalCount: 1 },
    });
    const storeRes = await service.listStoreItemsByPin("gps-clothing-3", {
      character: "lucia",
      slot: "bottom",
    });
    expect(http.get).toHaveBeenCalledWith(
      "/v1/public/fashion/stores/gps-clothing-3/items?character=lucia&slot=bottom"
    );
    expect(storeRes.items).toHaveLength(1);

    http.post.mockResolvedValueOnce({
      ok: true,
      data: { outfitId: 10, slug: "vice-look", voted: true, votesCount: 2 },
    });
    const voteRes = await service.toggleVote("vice-look", "jwt-token");
    expect(http.post).toHaveBeenCalledWith(
      "/v1/outfits/vice-look/vote",
      undefined,
      { bearerToken: "jwt-token" }
    );
    expect(voteRes.voted).toBe(true);

    http.get.mockResolvedValueOnce({
      ok: true,
      data: { items: [{ id: 19, status: "pending" }], totalCount: 1 },
    });
    const modItems = await service.listModerationStoreItems("jwt-mod", "pending");
    expect(http.get).toHaveBeenCalledWith(
      "/v1/admin/fashion/items?status=pending",
      { bearerToken: "jwt-mod" }
    );
    expect(modItems[0]?.id).toBe(19);

    http.post.mockResolvedValueOnce({
      ok: true,
      data: { item: { id: 19, status: "approved", verified: true } },
    });
    const reviewed = await service.reviewStoreItem(19, "approved", "jwt-mod");
    expect(http.post).toHaveBeenCalledWith(
      "/v1/admin/fashion/items/19/review",
      { decision: "approved" },
      { bearerToken: "jwt-mod" }
    );
    expect(reviewed.status).toBe("approved");
  });

  it("VehicleApiService filters WAiNK/Key Cloner vehicles and manages personal garage", async () => {
    const http = createMockHttpClient();
    const service = new VehicleApiService(http as unknown as HttpClient);

    http.get.mockResolvedValueOnce({
      ok: true,
      data: {
        vehicles: [{ id: 7, slug: "akane" }],
        totalCount: 1,
        pagination: { page: 1, limit: 24, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
      },
    });
    const listRes = await service.listVehicles({
      vehicleClass: "sports",
      waink: true,
      keyCloner: true,
    });
    expect(http.get).toHaveBeenCalledWith(
      "/v1/public/vehicles?vehicleClass=sports&keyCloner=true&waink=true"
    );
    expect(listRes.vehicles[0]?.slug).toBe("akane");

    http.put.mockResolvedValueOnce({
      ok: true,
      data: { entry: { vehicleId: 7, nickname: "Drift", ownedAt: 123 } },
    });
    const added = await service.addToGarage(7, "jwt-token", "Drift");
    expect(http.put).toHaveBeenCalledWith(
      "/v1/garage/7",
      { nickname: "Drift" },
      { bearerToken: "jwt-token" }
    );
    expect(added.vehicleId).toBe(7);
  });

  it("EasterEggApiService resolves guides by pin slug and syncs completed steps", async () => {
    const http = createMockHttpClient();
    const service = new EasterEggApiService(http as unknown as HttpClient);

    http.get.mockResolvedValueOnce({
      ok: true,
      data: { guide: { id: 3, slug: "torre-sinal-vice", steps: [] } },
    });
    const guide = await service.getGuideByPin("gps-gamersky-917858");
    expect(http.get).toHaveBeenCalledWith(
      "/v1/public/easter-eggs/by-pin/gps-gamersky-917858"
    );
    expect(guide.slug).toBe("torre-sinal-vice");

    http.put.mockResolvedValueOnce({
      ok: true,
      data: {
        progress: { guideId: 3, stepId: 9, completedAt: 500 },
        summary: {
          completedCount: 1,
          totalSteps: 3,
          completionPercent: 33,
          isComplete: false,
        },
      },
    });
    const stepRes = await service.markStepCompleted(3, 9, "jwt-token");
    expect(http.put).toHaveBeenCalledWith(
      "/v1/easter-eggs/3/steps/9",
      undefined,
      { bearerToken: "jwt-token" }
    );
    expect(stepRes.summary.completionPercent).toBe(33);
  });
});
