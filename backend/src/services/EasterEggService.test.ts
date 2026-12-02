import { describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "../domain/errors/AppError.js";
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
  permissions: [
    "easter_eggs:track",
    "easter_eggs:submit",
    "easter_eggs:submit_step",
  ],
  sessionId: 5,
  sessionUuid: "sess-ee",
};

const staffActor: AuthenticatedUser = {
  id: 6,
  username: "CartographerPro",
  email: "carto@gta6maps.com.br",
  plan: "administration",
  roleId: 4,
  roleCode: "cartographer",
  roleWeight: 40,
  permissions: [
    "easter_eggs:track",
    "easter_eggs:submit",
    "easter_eggs:submit_step",
    "submissions:auto_approve",
  ],
  sessionId: 6,
  sessionUuid: "sess-ee-staff",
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

  it("queues player-submitted easter eggs for moderation while auto-approving staff guides", async () => {
    const mapDeps = createInMemoryMapDeps();
    const eeRepo = createInMemoryEasterEggRepo(mapDeps.registry);
    const service = new EasterEggService(
      eeRepo,
      mapDeps.pinRepo,
      mapDeps.registry,
      mapDeps.cache
    );

    await expect(
      service.submitGuide({
        pinSlug: "gps-gamersky-917858",
        categoryCode: "ufo",
        difficulty: "hard",
        titlePt: "OVNI com URL inválida",
        summaryPt: "Resumo de teste com imagem bloqueada pelo validador.",
        coverImageUrl: "http://localhost/bad.png",
        steps: [
          {
            titlePt: "Passo 1",
            instructionPt: "Observe o céu às 03:00 da manhã.",
          },
        ],
        actor,
      })
    ).rejects.toThrowError(ValidationError);

    const pendingGuide = await service.submitGuide({
      pinSlug: "gps-gamersky-917858",
      categoryCode: "myth",
      difficulty: "secret",
      titlePt: "Fantasma do Pântano de Grassrivers",
      summaryPt: "Aparição noturna encontrada perto das docas abandonadas.",
      triggerTimeWindow: "00:00 - 02:30",
      triggerWeather: "Neblina",
      coverImageUrl: "https://cdn.gta6maps.com.br/ghost-guide.webp",
      spoilerWarning: true,
      steps: [
        {
          titlePt: "Chegue às docas",
          instructionPt: "Aproxime-se de barco silenciosamente durante a neblina.",
          actionVerb: "visit",
          pinSlug: "gps-gamersky-917861",
        },
      ],
      actor,
    });
    expect(pendingGuide.status).toBe("pending");
    expect(pendingGuide.verified).toBe(false);
    expect(pendingGuide.steps).toHaveLength(1);
    await expect(service.getGuideBySlug(pendingGuide.slug)).rejects.toThrowError(
      NotFoundError
    );

    const queue = await service.listGuidesForModeration("pending");
    expect(queue.some((g) => g.id === pendingGuide.id)).toBe(true);

    const reviewed = await service.reviewGuide(pendingGuide.id, "approved");
    expect(reviewed.status).toBe("approved");
    expect(reviewed.verified).toBe(true);

    const published = await service.getGuideBySlug(pendingGuide.slug);
    expect(published.stepsCount).toBe(1);

    const staffGuide = await service.submitGuide({
      pinSlug: "gps-gamersky-917858",
      categoryCode: "reference",
      difficulty: "easy",
      titlePt: "Homenagem Clássica Vice City 1986",
      summaryPt: "Cartaz escondido no beco lateral documentado pela equipe.",
      steps: [
        {
          titlePt: "Inspecione a parede",
          instructionPt: "Use a câmera para dar zoom no pôster retrô.",
          actionVerb: "photograph",
        },
      ],
      actor: staffActor,
    });
    expect(staffGuide.status).toBe("approved");
    expect(staffGuide.verified).toBe(true);
    const loadedStaff = await service.getGuideBySlug(staffGuide.slug);
    expect(loadedStaff.id).toBe(staffGuide.id);

    const liked = await service.toggleVote(staffGuide.slug, actor.id);
    expect(liked.voted).toBe(true);
    expect(liked.votesCount).toBe(1);
    const likedList = await service.listUserLikedGuides(actor.id);
    expect(likedList.some((g) => g.slug === staffGuide.slug)).toBe(true);
  });
});
