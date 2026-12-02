import { describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "../domain/errors/AppError.js";
import type { AuthenticatedUser } from "../domain/interfaces/index.js";
import {
  createInMemoryFashionRepo,
  createInMemoryMapDeps,
} from "../test-utils/inMemoryRepos.js";
import { FashionService } from "./FashionService.js";

const memberActor: AuthenticatedUser = {
  id: 1,
  username: "LuciaTester",
  email: "lucia@gta6maps.com.br",
  plan: "free",
  roleId: 1,
  roleCode: "member",
  roleWeight: 10,
  permissions: ["fashion:submit_item", "outfits:create", "outfits:vote"],
  sessionId: 1,
  sessionUuid: "sess-1",
};

const moderatorActor: AuthenticatedUser = {
  id: 2,
  username: "ModTester",
  email: "mod@gta6maps.com.br",
  plan: "administration",
  roleId: 5,
  roleCode: "moderator",
  roleWeight: 80,
  permissions: [
    "moderation:review",
    "fashion:moderate",
    "outfits:moderate",
    "outfits:create",
    "outfits:vote",
  ],
  sessionId: 2,
  sessionUuid: "sess-2",
};

describe("FashionService", () => {
  it("lists store items by pin slug and builds outfit details with deduplicated shopping stops", async () => {
    const mapDeps = createInMemoryMapDeps();
    const fashionRepo = createInMemoryFashionRepo(mapDeps.registry);
    const service = new FashionService(
      fashionRepo,
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );

    const storeCatalog = await service.listStoreItemsByPinSlug("gps-clothing-3");
    expect(storeCatalog.items.length).toBeGreaterThanOrEqual(2);

    const outfits = await service.listOutfits({ limit: 20, offset: 0 });
    expect(outfits.items.length).toBeGreaterThanOrEqual(4);

    const detail = await service.getOutfitBySlug("lucia-vice-beach-sunset");
    expect(detail.items.length).toBeGreaterThanOrEqual(4);
    expect(detail.shoppingStops.length).toBe(4);
    expect(detail.shoppingStops[0]?.order).toBe(1);
  });

  it("creates outfit with server-computed price, supports votes/saves, and rejects unsafe URLs", async () => {
    const mapDeps = createInMemoryMapDeps();
    const fashionRepo = createInMemoryFashionRepo(mapDeps.registry);
    const service = new FashionService(
      fashionRepo,
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );

    const approvedItems = await service.listApprovedStoreItems({
      characterCode: "lucia",
    });
    expect(approvedItems.length).toBeGreaterThanOrEqual(2);

    await expect(
      service.createOutfit({
        characterCode: "lucia",
        titlePt: "Outfit URL Suspeita",
        styleTag: "streetwear",
        coverImageUrl: "http://127.0.0.1/evil.png",
        items: [{ storeItemId: approvedItems[0]!.id }],
        actor: memberActor,
      })
    ).rejects.toThrowError(ValidationError);

    const chosen = approvedItems.slice(0, 2);
    const expectedTotal = chosen.reduce((acc, item) => acc + item.priceUsd, 0) + 220;

    // Regular member creating outfit with custom store piece enters pending moderation
    const pendingOutfit = await service.createOutfit({
      characterCode: "lucia",
      titlePt: "Visual Neon Leonida",
      styleTag: "streetwear",
      items: chosen.map((item) => ({ storeItemId: item.id })),
      customItems: [
        {
          storePinSlug: "gps-clothing-3",
          slotCode: "accessory",
          namePt: "Corrente Vice Neon",
          priceUsd: 220,
        },
      ],
      actor: memberActor,
    });
    expect(pendingOutfit.totalPriceUsd).toBe(expectedTotal);
    expect(pendingOutfit.status).toBe("pending");
    expect(pendingOutfit.verified).toBe(false);
    expect(pendingOutfit.shoppingStops.length).toBeGreaterThanOrEqual(1);

    // Pending outfit is hidden from public catalog until moderator approves it
    await expect(service.getOutfitBySlug(pendingOutfit.slug)).rejects.toThrowError(
      NotFoundError
    );

    const modQueue = await service.listOutfitsForModeration("pending");
    expect(modQueue.some((o) => o.id === pendingOutfit.id)).toBe(true);

    const approvedByMod = await service.reviewOutfit(pendingOutfit.id, "approved");
    expect(approvedByMod.status).toBe("approved");
    expect(approvedByMod.verified).toBe(true);

    // Staff/moderator creates an outfit -> published & verified immediately without approval
    const staffOutfit = await service.createOutfit({
      characterCode: "lucia",
      titlePt: "Look Oficial da Equipe",
      styleTag: "luxury",
      items: chosen.map((item) => ({ storeItemId: item.id })),
      actor: moderatorActor,
    });
    expect(staffOutfit.status).toBe("approved");
    expect(staffOutfit.verified).toBe(true);

    const voteOn = await service.toggleVote(pendingOutfit.slug, memberActor.id);
    expect(voteOn.voted).toBe(true);
    expect(voteOn.votesCount).toBe(2);

    const voteOff = await service.toggleVote(pendingOutfit.slug, memberActor.id);
    expect(voteOff.voted).toBe(false);
    expect(voteOff.votesCount).toBe(1);

    const saved = await service.saveOutfit(pendingOutfit.slug, memberActor.id);
    expect(saved.saved).toBe(true);
    expect(saved.savesCount).toBe(1);

    const myOutfits = await service.listUserOutfits(memberActor.id);
    expect(myOutfits.created.some((o) => o.slug === pendingOutfit.slug)).toBe(true);
    expect(myOutfits.saved.some((o) => o.slug === pendingOutfit.slug)).toBe(true);
  });

  it("handles store item moderation status and missing pin errors", async () => {
    const mapDeps = createInMemoryMapDeps();
    const fashionRepo = createInMemoryFashionRepo(mapDeps.registry);
    const service = new FashionService(
      fashionRepo,
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );

    await expect(
      service.listStoreItemsByPinSlug("non-existent-shop")
    ).rejects.toThrowError(NotFoundError);

    const pendingItem = await service.submitStoreItem({
      storePinSlug: "gps-clothing-3",
      characterCode: "unisex",
      slotCode: "head",
      namePt: "Boné Neon Vice",
      priceUsd: 45,
      actor: memberActor,
    });
    expect(pendingItem.status).toBe("pending");

    const approvedItem = await service.submitStoreItem({
      storePinSlug: "gps-clothing-3",
      characterCode: "unisex",
      slotCode: "head",
      namePt: "Boné Oficial Leonida",
      priceUsd: 60,
      actor: moderatorActor,
    });
    expect(approvedItem.status).toBe("approved");

    const pendingList = await service.listStoreItemsForModeration("pending");
    expect(pendingList.some((it) => it.id === pendingItem.id)).toBe(true);

    const reviewed = await service.reviewStoreItem(pendingItem.id, "approved");
    expect(reviewed.status).toBe("approved");
    expect(reviewed.verified).toBe(true);

    const afterStore = await service.listStoreItemsByPinSlug("gps-clothing-3");
    expect(afterStore.items.some((it) => it.id === pendingItem.id)).toBe(true);

    await expect(
      service.reviewStoreItem(999999, "rejected")
    ).rejects.toThrowError(NotFoundError);
  });

  it("supports multi-character and multi-style outfit filters with stable cache keys", async () => {
    const mapDeps = createInMemoryMapDeps();
    const fashionRepo = createInMemoryFashionRepo(mapDeps.registry);
    const service = new FashionService(
      fashionRepo,
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );

    const multiChar = await service.listOutfits({
      characterCodes: ["jason", "lucia"],
      limit: 50,
      offset: 0,
    });
    expect(multiChar.items.length).toBeGreaterThan(0);
    expect(
      multiChar.items.every(
        (o) => o.characterCode === "jason" || o.characterCode === "lucia"
      )
    ).toBe(true);

    const multiStyle = await service.listOutfits({
      styleTags: ["beachwear", "luxury"],
      limit: 50,
      offset: 0,
    });
    expect(multiStyle.items.length).toBeGreaterThan(0);
    expect(
      multiStyle.items.every(
        (o) => o.styleTag === "beachwear" || o.styleTag === "luxury"
      )
    ).toBe(true);
  });
});
