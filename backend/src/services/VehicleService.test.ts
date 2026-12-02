import { describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "../domain/errors/AppError.js";
import type { AuthenticatedUser } from "../domain/interfaces/index.js";
import {
  createInMemoryMapDeps,
  createInMemoryVehicleRepo,
} from "../test-utils/inMemoryRepos.js";
import { VehicleService } from "./VehicleService.js";

const memberActor: AuthenticatedUser = {
  id: 1,
  username: "DriverMember",
  email: "driver@gta6maps.com.br",
  plan: "free",
  roleId: 1,
  roleCode: "member",
  roleWeight: 10,
  permissions: ["vehicles:track", "vehicles:submit"],
  sessionId: 1,
  sessionUuid: "sess-v1",
};

const staffActor: AuthenticatedUser = {
  id: 2,
  username: "CreatorStaff",
  email: "creator@gta6maps.com.br",
  plan: "administration",
  roleId: 3,
  roleCode: "creator",
  roleWeight: 30,
  permissions: ["vehicles:track", "vehicles:submit", "submissions:auto_approve"],
  sessionId: 2,
  sessionUuid: "sess-v2",
};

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

  it("enforces pending moderation for regular players, auto-approve for staff, and rejects unsafe image URLs", async () => {
    const mapDeps = createInMemoryMapDeps();
    const vehicleRepo = createInMemoryVehicleRepo(mapDeps.registry);
    const service = new VehicleService(
      vehicleRepo,
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );

    await expect(
      service.submitVehicle({
        manufacturer: "Grotti",
        modelName: "Unsafe Coupe",
        vehicleClass: "sports",
        acquisitionMethod: "street_steal",
        keyClonerRequired: false,
        wainkCompatible: false,
        imageUrl: "javascript:alert(1)",
        descriptionPt: "Teste com URL insegura.",
        locations: [{ pinSlug: "gps-gamersky-916915", spawnType: "fixed" }],
        actor: memberActor,
      })
    ).rejects.toThrowError(ValidationError);

    const pending = await service.submitVehicle({
      manufacturer: "Pegassi",
      modelName: "Vice Tempesta",
      vehicleClass: "super",
      acquisitionMethod: "dealership",
      priceUsd: 890000,
      topSpeedMph: 205,
      keyClonerRequired: true,
      wainkCompatible: true,
      recommendedModShopPinSlug: "gps-mod-shops-2",
      imageUrl: "https://cdn.gta6maps.com.br/tempesta.webp",
      descriptionPt: "Supercarro encontrado próximo ao centro financeiro de Vice City.",
      locations: [{ pinSlug: "gps-gamersky-916915", spawnType: "dealership" }],
      actor: memberActor,
    });
    expect(pending.status).toBe("pending");
    expect(pending.verified).toBe(false);
    await expect(service.getVehicleBySlug(pending.slug)).rejects.toThrowError(
      NotFoundError
    );

    const queue = await service.listVehiclesForModeration("pending");
    expect(queue.some((v) => v.id === pending.id)).toBe(true);

    const approved = await service.reviewVehicle(pending.id, "approved");
    expect(approved.status).toBe("approved");
    expect(approved.verified).toBe(true);

    const nowVisible = await service.getVehicleBySlug(pending.slug);
    expect(nowVisible.modelName).toBe("Vice Tempesta");

    const instant = await service.submitVehicle({
      manufacturer: "Bravado",
      modelName: "Leonida Interceptor",
      vehicleClass: "muscle",
      acquisitionMethod: "secret_spawn",
      keyClonerRequired: false,
      wainkCompatible: true,
      descriptionPt: "Spawn oficial catalogado pela equipe do mapa.",
      locations: [{ pinSlug: "gps-gamersky-916915", spawnType: "fixed" }],
      actor: staffActor,
    });
    expect(instant.status).toBe("approved");
    expect(instant.verified).toBe(true);
    const instantVisible = await service.getVehicleBySlug(instant.slug);
    expect(instantVisible.id).toBe(instant.id);

    const liked = await service.toggleVote(instant.slug, memberActor.id);
    expect(liked.voted).toBe(true);
    expect(liked.votesCount).toBe(1);
    const likedList = await service.listUserLikedVehicles(memberActor.id);
    expect(likedList.some((v) => v.slug === instant.slug)).toBe(true);
  });
});
