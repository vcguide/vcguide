import { describe, expect, it } from "vitest";
import { NotFoundError } from "../domain/errors/AppError.js";
import type { AuthenticatedUser } from "../domain/interfaces/index.js";
import {
  createInMemoryEasterEggRepo,
  createInMemoryMapDeps,
} from "../test-utils/inMemoryRepos.js";
import { EasterEggService } from "./EasterEggService.js";

const actor: AuthenticatedUser = {
  id: 5,
  username: "MysteryHunter",
  email: "hunter@gta6maps.com.br",
  plan: "free",
  roleId: 1,
  roleCode: "member",
  roleWeight: 10,
  permissions: ["easter_eggs:track", "easter_eggs:submit_step"],
  sessionId: 5,
  sessionUuid: "sess-ee",
};

describe("EasterEggService", () => {
  it("lists guides, resolves guide by pin slug, and tracks step completion progress", async () => {
    const mapDeps = createInMemoryMapDeps();
    const eeRepo = createInMemoryEasterEggRepo(mapDeps.registry);
    const service = new EasterEggService(
      eeRepo,
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );

    const all = await service.listGuides({ limit: 50, offset: 0 });
    expect(all.total).toBeGreaterThanOrEqual(6);

    const byPin = await service.getGuideByPinSlug("gps-gamersky-917858");
    expect(byPin.slug).toBe("torre-sinal-vice");
    expect(byPin.spoilerWarning).toBe(true);
    expect(byPin.steps.length).toBe(3);

    const step1 = byPin.steps[0]!;
    const completed1 = await service.markStepCompleted(
      actor.id,
      byPin.id,
      step1.id
    );
    expect(completed1.summary.completedCount).toBe(1);
    expect(completed1.summary.completionPercent).toBe(33);
    expect(completed1.summary.isComplete).toBe(false);

    for (const s of byPin.steps.slice(1)) {
      await service.markStepCompleted(actor.id, byPin.id, s.id);
    }

    const progress = await service.listUserProgress(actor.id);
    expect(progress).toHaveLength(3);

    const unmarked = await service.unmarkStepCompleted(
      actor.id,
      byPin.id,
      step1.id
    );
    expect(unmarked.summary.completedCount).toBe(2);
    expect(unmarked.summary.isComplete).toBe(false);
  });

  it("allows submitting new sequential step and validates missing guide/step", async () => {
    const mapDeps = createInMemoryMapDeps();
    const eeRepo = createInMemoryEasterEggRepo(mapDeps.registry);
    const service = new EasterEggService(
      eeRepo,
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );

    const guide = await service.getGuideBySlug("meteorito-colina-leonida");
    const initialCount = guide.steps.length;

    const addedStep = await service.submitStep({
      guideId: guide.id,
      titlePt: "Tirar foto com flash noturno",
      instructionPt: "Use o celular próximo à borda leste da cratera.",
      actionVerb: "photograph",
      pinSlug: "gps-gamersky-917861",
      actor,
    });
    expect(addedStep.stepOrder).toBe(initialCount + 1);
    expect(addedStep.pinSlug).toBe("gps-gamersky-917861");

    await expect(
      service.markStepCompleted(actor.id, guide.id, 999999)
    ).rejects.toThrowError(NotFoundError);
    await expect(service.getGuideBySlug("missing-guide")).rejects.toThrowError(
      NotFoundError
    );
  });
});
