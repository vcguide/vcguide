import { describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "../domain/errors/AppError.js";
import type { AuthenticatedUser } from "../domain/interfaces/index.js";
import {
  createInMemoryCommunityRepo,
  createInMemoryMapDeps,
} from "../test-utils/inMemoryRepos.js";
import { PinTipService } from "./PinTipService.js";

describe("PinTipService", () => {
  const member: AuthenticatedUser = {
    id: 1,
    username: "TipAuthor",
    email: "tip@gta6maps.com.br",
    plan: "free",
    roleId: 1,
    roleCode: "member",
    roleWeight: 10,
    permissions: ["tips:submit"],
    sessionId: 1,
    sessionUuid: "sess-1",
  };

  it("creates, lists, updates, votes, unvotes and deletes community tips", async () => {
    const mapDeps = createInMemoryMapDeps();
    const communityRepo = createInMemoryCommunityRepo();
    const service = new PinTipService(
      communityRepo,
      mapDeps.pinRepo,
      mapDeps.cache
    );

    await expect(service.listPinTips("missing-slug")).rejects.toBeInstanceOf(
      NotFoundError
    );

    const created = await service.createPinTip({
      pinSlug: "gps-ammu-nation-1",
      content: "Entre pela porta dos fundos",
      actor: member,
    });
    expect(created.content).toBe("Entre pela porta dos fundos");

    const listed = await service.listPinTips("gps-ammu-nation-1");
    expect(listed.length).toBe(1);

    const updated = await service.updateTip(
      created.id,
      "Entre pela porta lateral",
      member
    );
    expect(updated.content).toBe("Entre pela porta lateral");

    const voted = await service.votePinTip(created.id, 9);
    expect(voted.votesCount).toBe(2);

    const unvoted = await service.unvotePinTip(created.id, 9);
    expect(unvoted.votesCount).toBe(1);

    await service.deleteTip(created.id, member);
    await expect(service.deleteTip(created.id, member)).rejects.toBeInstanceOf(
      ForbiddenError
    );
  });
});
