import fs from "node:fs";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import type { IAppDatabase, IConfigProvider } from "../../domain/interfaces/index.js";
import {
  categories,
  cheatCodes,
  pins,
  pinVideos,
  regions,
  roleHistory,
  roles,
  userRoles,
  users,
} from "./schema.js";

export interface DatabaseInitOptions {
  ownerUsernames?: string[];
  pruneRemovedSeeds?: boolean;
}

/**
 * Applies idempotent DDL (`schema.sql`) and seeds initial catalog data
 * (`roles`, `regions`, `categories`, `pins`, `pin_videos`) directly from
 * `config/*.config.json` and `config/pins.seed.json`.
 */
export class DatabaseInitializer {
  private readonly database: IAppDatabase;
  private readonly configProvider: IConfigProvider;
  private readonly ownerUsernames: string[];
  private readonly pruneRemovedSeeds: boolean;

  constructor(
    database: IAppDatabase,
    configProvider: IConfigProvider,
    options: DatabaseInitOptions = {}
  ) {
    this.database = database;
    this.configProvider = configProvider;
    this.ownerUsernames = (options.ownerUsernames ?? [])
      .map((s) => s.trim().replace(/^@+/, "").toLowerCase())
      .filter(Boolean);
    this.pruneRemovedSeeds = options.pruneRemovedSeeds ?? false;
  }

  public async initialize(): Promise<void> {
    const schemaSql = this.loadSchemaSql();
    await this.database.queryRaw(schemaSql);
    await this.seedFromConfigs();
  }

  private loadSchemaSql(): string {
    const candidates = [
      path.resolve(import.meta.dirname, "schema.sql"),
      path.resolve(process.cwd(), "dist/infrastructure/database/schema.sql"),
      path.resolve(process.cwd(), "src/infrastructure/database/schema.sql"),
    ];

    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return fs.readFileSync(candidate, "utf-8");
      }
    }

    throw new Error("Could not locate schema.sql for database initialization.");
  }

  private async seedFromConfigs(): Promise<void> {
    const now = Date.now();
    const rolesCfg = this.configProvider.getRolesConfig().roles;
    const regionsCfg = this.configProvider.getRegionsConfig().regions;
    const categoriesCfg = this.configProvider.getCategoriesConfig().categories;

    await this.database.withTransaction(async (tx) => {
      for (const role of rolesCfg) {
        await tx
          .insert(roles)
          .values({
            code: role.code,
            namePt: role.namePt,
            nameEn: role.nameEn,
            prefix: role.prefix,
            colorHex: role.colorHex,
            weight: role.weight,
            permissions: role.permissions,
            isSystem: role.isSystem,
            isDefault: role.isDefault,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: roles.code,
            set: {
              namePt: role.namePt,
              nameEn: role.nameEn,
              prefix: role.prefix,
              colorHex: role.colorHex,
              weight: role.weight,
              permissions: role.permissions,
              isSystem: role.isSystem,
              isDefault: role.isDefault,
              updatedAt: now,
            },
            where: eq(roles.isSystem, true),
          });
      }

      for (const region of regionsCfg) {
        await tx
          .insert(regions)
          .values({
            slug: region.slug,
            namePt: region.namePt,
            nameEn: region.nameEn,
            descriptionPt: region.descriptionPt,
            centerX: region.centerX,
            centerY: region.centerY,
            defaultZoom: region.defaultZoom,
            sortOrder: region.sortOrder,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: regions.slug,
            set: {
              namePt: region.namePt,
              nameEn: region.nameEn,
              descriptionPt: region.descriptionPt,
              centerX: region.centerX,
              centerY: region.centerY,
              defaultZoom: region.defaultZoom,
              sortOrder: region.sortOrder,
              updatedAt: now,
            },
          });
      }

      for (const cat of categoriesCfg) {
        await tx
          .insert(categories)
          .values({
            slug: cat.slug,
            groupKey: cat.groupKey,
            groupLabelPt: cat.groupLabelPt,
            namePt: cat.namePt,
            nameEn: cat.nameEn,
            iconKey: cat.iconKey,
            colorHex: cat.colorHex,
            defaultVisible: cat.defaultVisible,
            sortOrder: cat.sortOrder,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: categories.slug,
            set: {
              groupKey: cat.groupKey,
              groupLabelPt: cat.groupLabelPt,
              namePt: cat.namePt,
              nameEn: cat.nameEn,
              iconKey: cat.iconKey,
              colorHex: cat.colorHex,
              defaultVisible: cat.defaultVisible,
              sortOrder: cat.sortOrder,
              updatedAt: now,
            },
          });
      }

      const categoryRows = await tx
        .select({ id: categories.id, slug: categories.slug })
        .from(categories);
      const regionRows = await tx
        .select({ id: regions.id, slug: regions.slug })
        .from(regions);

      const categoryIdBySlug = new Map(categoryRows.map((c) => [c.slug, c.id]));
      const regionIdBySlug = new Map(regionRows.map((r) => [r.slug, r.id]));

      const pinsSeed = this.configProvider.getPinsSeedConfig().pins;
      if (this.pruneRemovedSeeds && pinsSeed.length > 0 && pinsSeed[0]?.slug.startsWith("gps-")) {
        const activeSeedSlugs = pinsSeed.map((p) => p.slug);
        await tx.execute(
          sql`DELETE FROM pins WHERE slug NOT LIKE 'community-%' AND slug NOT LIKE 'custom-%' AND slug <> ALL(ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(activeSeedSlugs)}::jsonb)))`
        );
        const activeCategorySlugs = categoriesCfg.map((c) => c.slug);
        if (activeCategorySlugs.length > 0) {
          await tx.execute(
            sql`DELETE FROM categories WHERE slug <> ALL(ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(activeCategorySlugs)}::jsonb))) AND id NOT IN (SELECT DISTINCT category_id FROM pins)`
          );
        }
      }

      const valuesToInsert = [];
      for (const item of pinsSeed) {
        const categoryId = categoryIdBySlug.get(item.categorySlug);
        if (!categoryId) continue;

        valuesToInsert.push({
          slug: item.slug,
          titlePt: item.titlePt,
          titleEn: item.titleEn ?? null,
          descriptionPt: item.descriptionPt,
          howToReachPt: item.howToReachPt ?? null,
          floridaRefPt: item.floridaRefPt ?? null,
          categoryId,
          regionId: regionIdBySlug.get(item.regionSlug) ?? null,
          x: item.x,
          y: item.y,
          elevationHint: item.elevationHint ?? "ground",
          status: "published",
          verified: item.verified ?? false,
          screenshotUrl: item.screenshotUrl ?? null,
          gamePhotoUrl: item.gamePhotoUrl ?? null,
          realPhotoUrl: item.realPhotoUrl ?? null,
          createdAt: now,
          updatedAt: now,
        });
      }

      const BATCH_SIZE = 300;
      for (let i = 0; i < valuesToInsert.length; i += BATCH_SIZE) {
        const batch = valuesToInsert.slice(i, i + BATCH_SIZE);
        await tx
          .insert(pins)
          .values(batch)
          .onConflictDoUpdate({
            target: pins.slug,
            set: {
              titlePt: sql`EXCLUDED.title_pt`,
              titleEn: sql`EXCLUDED.title_en`,
              descriptionPt: sql`EXCLUDED.description_pt`,
              howToReachPt: sql`EXCLUDED.how_to_reach_pt`,
              floridaRefPt: sql`EXCLUDED.florida_ref_pt`,
              categoryId: sql`EXCLUDED.category_id`,
              regionId: sql`EXCLUDED.region_id`,
              x: sql`EXCLUDED.x`,
              y: sql`EXCLUDED.y`,
              elevationHint: sql`EXCLUDED.elevation_hint`,
              verified: sql`EXCLUDED.verified`,
              screenshotUrl: sql`EXCLUDED.screenshot_url`,
              gamePhotoUrl: sql`COALESCE(pins.game_photo_url, EXCLUDED.game_photo_url)`,
              realPhotoUrl: sql`COALESCE(pins.real_photo_url, EXCLUDED.real_photo_url)`,
              updatedAt: now,
            },
            setWhere: sql`(
              pins.title_pt,
              pins.title_en,
              pins.description_pt,
              pins.how_to_reach_pt,
              pins.florida_ref_pt,
              pins.category_id,
              pins.region_id,
              pins.x,
              pins.y,
              pins.elevation_hint,
              pins.verified,
              pins.screenshot_url,
              pins.game_photo_url,
              pins.real_photo_url
            ) IS DISTINCT FROM (
              EXCLUDED.title_pt,
              EXCLUDED.title_en,
              EXCLUDED.description_pt,
              EXCLUDED.how_to_reach_pt,
              EXCLUDED.florida_ref_pt,
              EXCLUDED.category_id,
              EXCLUDED.region_id,
              EXCLUDED.x,
              EXCLUDED.y,
              EXCLUDED.elevation_hint,
              EXCLUDED.verified,
              EXCLUDED.screenshot_url,
              COALESCE(pins.game_photo_url, EXCLUDED.game_photo_url),
              COALESCE(pins.real_photo_url, EXCLUDED.real_photo_url)
            )`,
          });
      }

      const pinRows = await tx
        .select({ id: pins.id, slug: pins.slug })
        .from(pins);
      const pinIdBySlug = new Map(pinRows.map((p) => [p.slug, p.id]));

      const existingVideos = await tx
        .select({
          pinId: pinVideos.pinId,
          provider: pinVideos.provider,
          videoId: pinVideos.videoId,
        })
        .from(pinVideos);
      const existingVideoKeys = new Set(
        existingVideos.map((v) => `${v.pinId}:${v.provider}:${v.videoId}`)
      );

      for (const item of pinsSeed) {
        if (!item.videos || item.videos.length === 0) continue;
        const pinId = pinIdBySlug.get(item.slug);
        if (!pinId) continue;

        for (const vid of item.videos) {
          const compositeKey = `${pinId}:${vid.provider}:${vid.videoId}`;
          if (existingVideoKeys.has(compositeKey)) continue;

          await tx.insert(pinVideos).values({
            pinId,
            provider: vid.provider,
            videoId: vid.videoId,
            originalUrl: vid.originalUrl,
            startSeconds: vid.startSeconds,
            titlePt: vid.titlePt,
            creatorName: vid.creatorName,
            creatorChannelUrl: vid.creatorChannelUrl ?? null,
            status: "approved",
            votesCount: 1,
            createdAt: now,
            updatedAt: now,
          });
          existingVideoKeys.add(compositeKey);
        }
      }

      const cheatsSeed = this.configProvider.getCheatsSeedConfig().cheats;
      if (this.pruneRemovedSeeds && cheatsSeed.length > 0) {
        const activeCheatSlugs = cheatsSeed.map((c) => c.slug);
        await tx.execute(
          sql`DELETE FROM cheat_codes WHERE slug <> ALL(ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(activeCheatSlugs)}::jsonb)))`
        );
      }
      for (const cheat of cheatsSeed) {
        await tx
          .insert(cheatCodes)
          .values({
            slug: cheat.slug,
            titlePt: cheat.titlePt,
            effectPt: cheat.effectPt,
            category: cheat.category,
            codePs5: cheat.codePs5 ?? null,
            codeXbox: cheat.codeXbox ?? null,
            codePc: cheat.codePc ?? null,
            phoneNumber: cheat.phoneNumber ?? null,
            verified: cheat.verified ?? false,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: cheatCodes.slug,
            set: {
              titlePt: cheat.titlePt,
              effectPt: cheat.effectPt,
              category: cheat.category,
              codePs5: cheat.codePs5 ?? null,
              codeXbox: cheat.codeXbox ?? null,
              codePc: cheat.codePc ?? null,
              phoneNumber: cheat.phoneNumber ?? null,
              verified: cheat.verified ?? false,
              updatedAt: now,
            },
          });
      }

      /* Ensure configured owner usernames (from EnvConfig OWNER_USERNAMES) hold the owner role */
      const ownerHandles = this.ownerUsernames;

      if (ownerHandles.length > 0) {
        const [ownerRole] = await tx
          .select({ id: roles.id })
          .from(roles)
          .where(eq(roles.code, "owner"))
          .limit(1);

        if (ownerRole) {
          for (const handle of ownerHandles) {
            const [targetUser] = await tx
              .select({ id: users.id, roleId: users.roleId })
              .from(users)
              .where(sql`LOWER(${users.username}) = ${handle}`)
              .limit(1);

            if (targetUser && targetUser.roleId !== ownerRole.id) {
              await tx
                .update(users)
                .set({ roleId: ownerRole.id, updatedAt: now })
                .where(eq(users.id, targetUser.id));

              await tx
                .insert(userRoles)
                .values({
                  userId: targetUser.id,
                  roleId: ownerRole.id,
                  status: "active",
                  grantedByUserId: null,
                  expiresAt: null,
                  createdAt: now,
                  updatedAt: now,
                })
                .onConflictDoUpdate({
                  target: [userRoles.userId, userRoles.roleId],
                  set: { status: "active", updatedAt: now },
                });

              await tx.insert(roleHistory).values({
                userId: targetUser.id,
                roleId: ownerRole.id,
                action: "granted",
                actorUserId: null,
                reason: "OWNER_USERNAMES bootstrap promotion",
                createdAt: now,
              });
            }
          }
        }
      }
    });
  }
}
