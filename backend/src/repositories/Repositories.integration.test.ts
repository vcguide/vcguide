import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConfigRegistry } from "../config/ConfigRegistry.js";
import { RedisCacheService } from "../infrastructure/cache/RedisCacheService.js";
import { DatabaseInitializer } from "../infrastructure/database/DatabaseInitializer.js";
import { PostgresDatabase } from "../infrastructure/database/PostgresDatabase.js";
import { ChecklistRepository } from "./ChecklistRepository.js";
import { CommunityRepository } from "./CommunityRepository.js";
import { PinRepository } from "./PinRepository.js";
import { RoleRepository } from "./RoleRepository.js";
import { SessionRepository } from "./SessionRepository.js";
import { UserRepository } from "./UserRepository.js";

const runIntegration = process.env.RUN_INTEGRATION_TESTS === "1";

describe.skipIf(!runIntegration)(
  "PostgreSQL 16 + Redis 7 Live Repositories Integration",
  () => {
    const databaseUrl =
      process.env.DATABASE_URL ??
      "postgresql://gta6maps:gta6maps@127.0.0.1:5432/gta6maps";
    const redisUrl = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";
    const configDir = path.resolve(import.meta.dirname, "../../../config");

    let db: PostgresDatabase;
    let cache: RedisCacheService;
    let userRepo: UserRepository;
    let sessionRepo: SessionRepository;
    let roleRepo: RoleRepository;
    let pinRepo: PinRepository;
    let checklistRepo: ChecklistRepository;
    let communityRepo: CommunityRepository;

    beforeAll(async () => {
      db = new PostgresDatabase(databaseUrl);
      cache = new RedisCacheService(redisUrl);
      const registry = new ConfigRegistry(configDir);
      const initializer = new DatabaseInitializer(db, registry);
      await initializer.initialize();

      userRepo = new UserRepository(db);
      sessionRepo = new SessionRepository(db);
      roleRepo = new RoleRepository(db);
      pinRepo = new PinRepository(db);
      checklistRepo = new ChecklistRepository(db);
      communityRepo = new CommunityRepository(db);
    }, 30_000);

    afterAll(async () => {
      await cache?.deleteByPrefix("gta6maps:itest:");
      await cache?.close();
      await db?.close();
    });

    it("enforces pg_trgm index, transactional login/FOR UPDATE submission review, FK cascades, and LGPD export", async () => {
      const idxRows = await db.queryRows<{ indexname: string }>(
        `SELECT indexname FROM pg_indexes WHERE tablename = 'pins' AND indexname = 'idx_pins_title_trgm'`
      );
      expect(idxRows.length).toBe(1);

      const defaultRole = await roleRepo.findDefaultRole();
      expect(defaultRole).not.toBeNull();

      const suffix = Date.now().toString(36);
      const created = await userRepo.createWithDefaults({
        username: `it_user_${suffix}`,
        email: `it_${suffix}@gta6maps.com.br`,
        passwordHash: "hashed_secret",
        roleId: defaultRole!.id,
        plan: "free",
        status: "active",
        ip: "187.10.20.30",
        proxy: null,
        platform: "web_desktop",
        version: "1.0.0",
        preferredLanguage: "pt-BR",
        fastLogin: true,
      });
      expect(created.id).toBeGreaterThan(0);

      const { session } = await userRepo.createSessionAndRecordLogin({
        userId: created.id,
        proxyId: null,
        ip: "187.10.20.31",
        version: "1.0.1",
        platform: "web_desktop",
        userAgent: "vitest-integration",
        expiresAt: Date.now() + 60_000,
        loginTime: Date.now(),
        fastLogin: true,
      });
      expect(session.id).toBeGreaterThan(0);

      const publishedPins = await pinRepo.listPublishedPins();
      expect(publishedPins.length).toBeGreaterThan(2800);
      await checklistRepo.mergeFoundPins(
        created.id,
        [publishedPins[0]!.id],
        Date.now()
      );

      await communityRepo.createPinTip({
        pinId: publishedPins[0]!.id,
        userId: created.id,
        content: "Integration test tip",
        authorUsername: created.username,
      });

      const sub = await communityRepo.createNewPinSubmission({
        titlePt: `Spot IT ${suffix}`,
        categorySlug: "bars",
        regionSlug: "vice-city",
        descriptionPt: "Teste integração PG FOR UPDATE",
        x: 1200,
        y: 1200,
        submittedByUserId: created.id,
      });

      const [r1, r2] = await Promise.all([
        communityRepo.reviewSubmission({
          submissionId: sub.submissionId,
          decision: "rejected",
          reviewerUserId: created.id,
          moderatorNotes: "first",
        }),
        communityRepo.reviewSubmission({
          submissionId: sub.submissionId,
          decision: "rejected",
          reviewerUserId: created.id,
          moderatorNotes: "second",
        }),
      ]);
      const outcomes = [r1, r2];
      expect(
        outcomes.some((o) => o && "outcome" in o && o.outcome === "already_reviewed")
      ).toBe(true);

      const exported = await userRepo.exportUserData(created.id);
      expect(exported?.pinTips.length).toBeGreaterThanOrEqual(1);
      expect(exported?.checklistPinIds).toContain(publishedPins[0]!.id);

      const deleted = await userRepo.deleteUserById(created.id);
      expect(deleted).toBe(true);
      expect(await sessionRepo.findByUuid(session.sessionUuid)).toBeNull();
    });

    it("executes Redis EVALSHA rate limits, SCAN + UNLINK prefix flush, and atomic Idempotency-Key", async () => {
      const rate1 = await cache.checkRateLimit("itest_rl", "u1", 2, 30);
      const rate2 = await cache.checkRateLimit("itest_rl", "u1", 2, 30);
      const rate3 = await cache.checkRateLimit("itest_rl", "u1", 2, 30);
      expect(rate1.allowed).toBe(true);
      expect(rate2.allowed).toBe(true);
      expect(rate3.allowed).toBe(false);

      await cache.setJson("gta6maps:itest:k1", { a: 1 }, 60);
      const nx1 = await cache.setIfNotExists(
        "gta6maps:itest:nx1",
        { locked: true },
        30
      );
      const nx2 = await cache.setIfNotExists(
        "gta6maps:itest:nx1",
        { locked: true },
        30
      );
      expect(nx1).toBe(true);
      expect(nx2).toBe(false);

      const flushed = await cache.deleteByPrefix("gta6maps:itest:");
      expect(flushed).toBeGreaterThanOrEqual(2);
    });
  }
);
