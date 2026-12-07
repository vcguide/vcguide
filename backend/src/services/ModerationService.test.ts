import { describe, expect, it, vi } from "vitest";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../domain/errors/AppError.js";
import type { AuthenticatedUser } from "../domain/interfaces/index.js";
import {
  createInMemoryCommunityRepo,
  createInMemoryMapDeps,
} from "../test-utils/inMemoryRepos.js";
import { ModerationService } from "./ModerationService.js";
import { PinService } from "./PinService.js";

describe("ModerationService", () => {
  const memberActor: AuthenticatedUser = {
    id: 1,
    username: "PlayerOne",
    email: "p1@gta6maps.com.br",
    plan: "free",
    roleId: 1,
    roleCode: "member",
    roleWeight: 10,
    permissions: ["pins:submit"],
    sessionId: 1,
    sessionUuid: "sess-1",
  };

  const adminActor: AuthenticatedUser = {
    id: 2,
    username: "AdminOne",
    email: "admin@gta6maps.com.br",
    plan: "administration",
    roleId: 2,
    roleCode: "admin",
    roleWeight: 90,
    permissions: ["*"],
    sessionId: 2,
    sessionUuid: "sess-2",
  };

  it("queues member submissions with spatial duplicate detection and allows direct admin publishing", async () => {
    const mapDeps = createInMemoryMapDeps();
    const communityRepo = createInMemoryCommunityRepo();
    const pinService = new PinService(
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );
    const service = new ModerationService(
      communityRepo,
      mapDeps.registry,
      mapDeps.cache,
      pinService
    );

    await expect(
      service.submitNewPin({
        titlePt: "Categoria Ruim",
        categorySlug: "invalid-category",
        x: 0,
        y: 0,
        actor: memberActor,
      })
    ).rejects.toBeInstanceOf(ValidationError);

    const existingBar = (await pinService.getPublishedPinsGeoJson({ category: "bars" }))
      .features[0]!;

    const pendingRes = await service.submitNewPin({
      titlePt: "Bar Próximo",
      categorySlug: "bars",
      regionSlug: "vice-city",
      x: existingBar.properties.x + 10,
      y: existingBar.properties.y + 10,
      actor: memberActor,
    });
    expect(pendingRes.status).toBe("pending");
    expect(pendingRes.possibleDuplicates?.length).toBeGreaterThanOrEqual(1);

    const listed = await service.listSubmissionsPaginated({ status: "pending" });
    expect(listed.total).toBe(1);

    const detail = await service.getSubmissionById(pendingRes.submissionId);
    expect(detail.id).toBe(pendingRes.submissionId);

    const mine = await service.listUserSubmissions(memberActor.id);
    expect(mine.length).toBe(1);

    await service.cancelPendingSubmission(pendingRes.submissionId, memberActor.id);
    await expect(
      service.cancelPendingSubmission(pendingRes.submissionId, memberActor.id)
    ).rejects.toBeInstanceOf(NotFoundError);

    const direct = await service.submitNewPin({
      titlePt: "Bar Oficial",
      categorySlug: "bars",
      x: 1234,
      y: 5678,
      actor: adminActor,
    });
    expect(direct.status).toBe("published");
    expect(direct.pinId).toBe(9999);
  });

  it("maps repository review outcomes (already_reviewed & validation errors)", async () => {
    const mapDeps = createInMemoryMapDeps();
    const communityRepo = createInMemoryCommunityRepo();
    communityRepo.reviewSubmission = async () => ({
      outcome: "already_reviewed",
    });
    const service = new ModerationService(
      communityRepo,
      mapDeps.registry,
      mapDeps.cache
    );

    await expect(
      service.reviewSubmission({
        submissionId: 1,
        decision: "rejected",
        reviewerUserId: 2,
      })
    ).rejects.toBeInstanceOf(ConflictError);

    communityRepo.reviewSubmission = async () => ({
      outcome: "invalid_payload",
      field: "photoUrl",
      reason: "URL inválida",
    });
    await expect(
      service.reviewSubmission({
        submissionId: 1,
        decision: "approved",
        reviewerUserId: 2,
      })
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("validates category/coords and invalidates caches on updateSubmissionAdmin for approved pins", async () => {
    const mapDeps = createInMemoryMapDeps();
    const communityRepo = createInMemoryCommunityRepo();
    const pinService = new PinService(
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );
    const invalidateMemSpy = vi.spyOn(
      pinService,
      "invalidatePublishedMemoryCache"
    );
    const cacheDelSpy = vi.spyOn(mapDeps.cache, "del");

    communityRepo.updateSubmissionAdmin = async (input) => ({
      id: input.submissionId,
      targetPinId: 77,
      targetPinSlug: "community-bar-teste-1",
      targetPinTitlePt: "Bar Teste",
      submissionType: "new_pin",
      payload: input.payload ?? {},
      status: "approved",
      moderatorNotes: input.moderatorNotes ?? null,
      submittedByUserId: 1,
      submittedByUsername: "PlayerOne",
      reviewedByUserId: 2,
      createdAt: Date.now(),
      reviewedAt: Date.now(),
    });

    const service = new ModerationService(
      communityRepo,
      mapDeps.registry,
      mapDeps.cache,
      pinService
    );

    await expect(
      service.updateSubmissionAdmin({
        submissionId: 1,
        payload: { categorySlug: "nao-existe" },
      })
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      service.updateSubmissionAdmin({
        submissionId: 1,
        payload: { x: 25000, y: 0 },
      })
    ).rejects.toBeInstanceOf(ValidationError);

    const updated = await service.updateSubmissionAdmin({
      submissionId: 1,
      payload: {
        titlePt: "Bar Atualizado",
        categorySlug: "bars",
        x: 500,
        y: -300,
      },
      moderatorNotes: "Ajustado pela moderação",
    });

    expect(updated.status).toBe("approved");
    expect(invalidateMemSpy).toHaveBeenCalledTimes(1);
    expect(cacheDelSpy).toHaveBeenCalledTimes(3);
  });
});
