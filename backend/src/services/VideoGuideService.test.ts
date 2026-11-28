import { describe, expect, it } from "vitest";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../domain/errors/AppError.js";
import type { AuthenticatedUser } from "../domain/interfaces/index.js";
import {
  createInMemoryCommunityRepo,
  createInMemoryMapDeps,
} from "../test-utils/inMemoryRepos.js";
import { VideoGuideService } from "./VideoGuideService.js";

describe("VideoGuideService", () => {
  const member: AuthenticatedUser = {
    id: 1,
    username: "VideoCreator",
    email: "vid@gta6maps.com.br",
    plan: "free",
    roleId: 1,
    roleCode: "member",
    roleWeight: 10,
    permissions: ["videos:submit"],
    sessionId: 1,
    sessionUuid: "sess-1",
  };

  const modActor: AuthenticatedUser = {
    ...member,
    id: 2,
    roleCode: "moderator",
    permissions: ["moderation:review"],
  };

  it("validates URL & safe channel URL, submits video guides, votes, unvotes, and deletes", async () => {
    const mapDeps = createInMemoryMapDeps();
    const communityRepo = createInMemoryCommunityRepo();
    const service = new VideoGuideService(
      communityRepo,
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );

    await expect(
      service.submitVideoGuide({
        pinSlug: "gps-ammu-nation-1",
        url: "https://evil.example.com/bad",
        titlePt: "Inválido",
        creatorName: "Evil",
        actor: member,
      })
    ).rejects.toBeInstanceOf(ValidationError);

    const pending = await service.submitVideoGuide({
      pinSlug: "gps-ammu-nation-1",
      url: "https://www.youtube.com/watch?v=QdBZY2fkU-0&t=15",
      titlePt: "Guia rápido",
      creatorName: "ViceChannel",
      creatorChannelUrl: "https://www.youtube.com/@vice",
      actor: member,
    });
    expect(pending.status).toBe("pending");
    expect(pending.video.startSeconds).toBe(15);

    const autoApproved = await service.submitVideoGuide({
      pinSlug: "gps-ammu-nation-1",
      url: "https://youtu.be/QdBZY2fkU-0",
      titlePt: "Guia Mod",
      creatorName: "ModChannel",
      actor: modActor,
    });
    expect(autoApproved.status).toBe("approved");

    const voted = await service.voteVideo(999, 1);
    expect(voted.votesCount).toBe(2);

    const unvoted = await service.unvoteVideo(999, 1);
    expect(unvoted.votesCount).toBe(1);

    await service.deleteVideo(999, modActor);

    communityRepo.deleteVideo = async () => null;
    await expect(service.deleteVideo(999, member)).rejects.toBeInstanceOf(
      ForbiddenError
    );
    await expect(service.deleteVideo(999, modActor)).rejects.toBeInstanceOf(
      NotFoundError
    );
  });
});
