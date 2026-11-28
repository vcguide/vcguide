import { describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "../domain/errors/AppError.js";
import type { AuthenticatedUser } from "../domain/interfaces/index.js";
import {
  createInMemoryCommunityRepo,
  createInMemoryMapDeps,
} from "../test-utils/inMemoryRepos.js";
import { PinMediaService } from "./PinMediaService.js";

describe("PinMediaService", () => {
  const member: AuthenticatedUser = {
    id: 1,
    username: "Photographer",
    email: "photo@gta6maps.com.br",
    plan: "free",
    roleId: 1,
    roleCode: "member",
    roleWeight: 10,
    permissions: ["pins:submit"],
    sessionId: 1,
    sessionUuid: "sess-1",
  };

  it("blocks unsafe image SSRF URLs and auto-approves or queues submissions cleanly", async () => {
    const mapDeps = createInMemoryMapDeps();
    const communityRepo = createInMemoryCommunityRepo();
    const service = new PinMediaService(
      communityRepo,
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );

    await expect(
      service.submitPinPhoto({
        pinSlug: "gps-ammu-nation-1",
        kind: "game",
        photoUrl: "http://169.254.169.254/latest/meta-data",
        actor: member,
      })
    ).rejects.toBeInstanceOf(ValidationError);

    const sub = await service.submitPinPhoto({
      pinSlug: "gps-ammu-nation-1",
      kind: "real",
      photoUrl: "https://cdn.example.com/miami-spot.jpg",
      actor: member,
    });
    expect(sub.status).toBe("pending");

    const updated = await service.updatePinMedia({
      slug: "gps-ammu-nation-1",
      gamePhotoUrl: "https://cdn.example.com/gta6-spot.jpg",
    });
    expect(updated.gamePhotoUrl).toBe("https://cdn.example.com/gta6-spot.jpg");
    expect(updated.coordinates.length).toBe(2);

    await expect(
      service.updatePinMedia({
        slug: "missing-slug",
        gamePhotoUrl: "https://cdn.example.com/ok.jpg",
      })
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
