import { describe, expect, it } from "vitest";
import { NotFoundError } from "../domain/errors/AppError.js";
import {
  createInMemoryMapDeps,
  createInMemoryVehicleRepo,
} from "../test-utils/inMemoryRepos.js";
import { VehicleService } from "./VehicleService.js";

describe("VehicleService", () => {
  it("filters vehicles by class, WAiNK compatibility, Key Cloner and pin associations", async () => {
    const mapDeps = createInMemoryMapDeps();
    const vehicleRepo = createInMemoryVehicleRepo(mapDeps.registry);
    const service = new VehicleService(
      vehicleRepo,
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );

    const all = await service.listVehicles({ limit: 50, offset: 0 });
    expect(all.total).toBeGreaterThanOrEqual(8);

    const wainkOnly = await service.listVehicles({
      wainkCompatible: true,
      keyClonerRequired: true,
      limit: 50,
      offset: 0,
    });
    expect(wainkOnly.items.length).toBeGreaterThanOrEqual(2);
    expect(
      wainkOnly.items.every((v) => v.wainkCompatible && v.keyClonerRequired)
    ).toBe(true);

    const bySpawnPin = await service.listVehiclesByPinSlug("gps-gamersky-916915");
    expect(bySpawnPin[0]?.slug).toBe("declasse-cousin-carlos-akane");

    const byModShopPin = await service.listVehiclesByPinSlug("gps-mod-shops-2");
    expect(byModShopPin.length).toBeGreaterThanOrEqual(2);
  });

  it("tracks user garage entries and throws NotFoundError on missing vehicle or pin", async () => {
    const mapDeps = createInMemoryMapDeps();
    const vehicleRepo = createInMemoryVehicleRepo(mapDeps.registry);
    const service = new VehicleService(
      vehicleRepo,
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );

    const detail = await service.getVehicleBySlug("lcc-midnight-sun-avarus");
    expect(detail.keyClonerRequired).toBe(true);

    const added = await service.addToGarage(10, detail.id, "Minha Chopper");
    expect(added.vehicleId).toBe(detail.id);
    expect(added.nickname).toBe("Minha Chopper");

    const garage = await service.listUserGarage(10);
    expect(garage).toHaveLength(1);

    await service.removeFromGarage(10, detail.id);
    expect(await service.listUserGarage(10)).toHaveLength(0);

    await expect(service.addToGarage(10, 999999)).rejects.toThrowError(
      NotFoundError
    );
    await expect(
      service.listVehiclesByPinSlug("missing-pin-slug")
    ).rejects.toThrowError(NotFoundError);
  });
});
