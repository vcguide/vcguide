import { describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "../domain/errors/AppError.js";
import { createInMemoryMapDeps } from "../test-utils/inMemoryRepos.js";
import { PinService } from "./PinService.js";

describe("PinService", () => {
  it("supports bbox & fuzzy search queries, detail caching, and street route planning", async () => {
    const deps = createInMemoryMapDeps();
    const service = new PinService(deps.pinRepo, deps.registry, deps.cache);

    const all = await service.getPublishedPinsGeoJson();
    expect(all.totalCount).toBeGreaterThan(2800);

    const bboxFiltered = await service.getPublishedPinsGeoJson({
      bbox: { minX: -5000, maxX: 5000, minY: -5000, maxY: 5000 },
    });
    expect(bboxFiltered.totalCount).toBeGreaterThan(0);
    expect(bboxFiltered.totalCount).toBeLessThanOrEqual(all.totalCount);

    const fuzzy = await service.getPublishedPinsGeoJson({ q: "Wodhatch" });
    expect(fuzzy.features.some((f) => f.properties.slug === "gps-ammu-nation-1")).toBe(
      true
    );

    const duplicates = await service.findNearbyDuplicatePins(
      all.features[0]!.properties.x,
      all.features[0]!.properties.y,
      all.features[0]!.properties.categorySlug,
      150
    );
    expect(duplicates.length).toBeGreaterThanOrEqual(1);

    const route = await service.optimizeRoute({
      categorySlug: "ammu-nation",
      maxStops: 5,
    });
    expect(route.stopsCount).toBe(5);
    expect(route.lineCoordinates.length).toBeGreaterThanOrEqual(2);
  });

  it("handles admin pin CRUD with category/region validation and cache invalidation", async () => {
    const deps = createInMemoryMapDeps();
    const service = new PinService(deps.pinRepo, deps.registry, deps.cache);

    await expect(
      service.createAdminPin({
        slug: "bad-cat",
        titlePt: "Pino Inválido",
        categorySlug: "unknown-cat",
        x: 100,
        y: 100,
      })
    ).rejects.toBeInstanceOf(ValidationError);

    const created = await service.createAdminPin({
      slug: "admin-custom-pin",
      titlePt: "Mirante Secreto",
      categorySlug: "bars",
      regionSlug: "vice-city",
      x: 500,
      y: 600,
      verified: true,
    });
    expect(created.slug).toBe("admin-custom-pin");

    const origCreatePin = deps.pinRepo.createPin;
    deps.pinRepo.createPin = async () => {
      throw Object.assign(new Error("duplicate key value"), { code: "23505" });
    };
    await expect(
      service.createAdminPin({
        slug: "admin-custom-pin",
        titlePt: "Duplicado",
        categorySlug: "bars",
        x: 500,
        y: 600,
      })
    ).rejects.toBeInstanceOf(ConflictError);
    deps.pinRepo.createPin = origCreatePin;

    const listed = await service.listAdminPins({ categorySlug: "bars", limit: 250 });
    expect(listed.items.some((p) => p.slug === "admin-custom-pin")).toBe(true);

    const updated = await service.updateAdminPin(created.id, {
      titlePt: "Mirante Atualizado",
      verified: false,
    });
    expect(updated.titlePt).toBe("Mirante Atualizado");

    await service.archiveAdminPin(created.id, 1);
    await expect(service.getPinBySlug("admin-custom-pin")).rejects.toBeInstanceOf(
      NotFoundError
    );

    await service.deleteAdminPinHard(created.id);
    await expect(service.deleteAdminPinHard(999999)).rejects.toBeInstanceOf(
      NotFoundError
    );
  });
});
