import { describe, expect, it } from "vitest";
import { CacheKeys } from "../config/CacheKeys.js";
import { NotFoundError } from "../domain/errors/AppError.js";
import {
  createInMemoryCheatRepo,
  createInMemoryMapDeps,
} from "../test-utils/inMemoryRepos.js";
import { CheatService } from "./CheatService.js";

describe("CheatService", () => {
  it("lists cheats through Redis cache, filters by category/query, and handles CRUD", async () => {
    const mapDeps = createInMemoryMapDeps();
    const cheatRepo = createInMemoryCheatRepo(mapDeps.registry);
    const service = new CheatService(cheatRepo, mapDeps.cache);

    const all = await service.listCheats();
    expect(all.length).toBeGreaterThan(0);
    expect(mapDeps.redisMap.has(CacheKeys.cheatsAll())).toBe(true);

    const created = await service.createCheat({
      slug: "turbo-jet-test",
      titlePt: "Jato Turbo Teste",
      effectPt: "Aumenta velocidade máxima",
      category: "vehicles",
      codePs5: "L1 R1 SQUARE",
      verified: true,
    });
    expect(created.slug).toBe("turbo-jet-test");
    expect(mapDeps.redisMap.has(CacheKeys.cheatsAll())).toBe(false);

    const fetched = await service.getCheatBySlug("turbo-jet-test");
    expect(fetched.titlePt).toBe("Jato Turbo Teste");

    const filtered = await service.listCheats({ q: "Jato Turbo" });
    expect(filtered.length).toBe(1);

    const updated = await service.updateCheat("turbo-jet-test", {
      titlePt: "Jato Editado",
    });
    expect(updated.titlePt).toBe("Jato Editado");

    await service.deleteCheat("turbo-jet-test");
    await expect(service.getCheatBySlug("turbo-jet-test")).rejects.toBeInstanceOf(
      NotFoundError
    );
  });
});
