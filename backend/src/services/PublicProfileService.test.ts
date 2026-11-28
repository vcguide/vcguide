import { describe, expect, it } from "vitest";
import { NotFoundError } from "../domain/errors/AppError.js";
import { createInMemoryCommunityRepo } from "../test-utils/inMemoryRepos.js";
import { PublicProfileService } from "./PublicProfileService.js";

describe("PublicProfileService", () => {
  it("loads public profile and throws NotFoundError for unknown users", async () => {
    const repo = createInMemoryCommunityRepo();
    const service = new PublicProfileService(repo);

    const profile = await service.getPublicUserProfile("LuciaCaminos");
    expect(profile.username).toBe("LuciaCaminos");
    expect(profile.stats.totalPinsCount).toBeGreaterThan(2800);

    repo.getPublicUserProfile = async () => null;
    await expect(
      service.getPublicUserProfile("GhostUser")
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
