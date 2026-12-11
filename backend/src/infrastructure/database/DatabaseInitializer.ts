import fs from "node:fs";
import path from "node:path";
import { and, eq, sql } from "drizzle-orm";
import type { IAppDatabase, IConfigProvider } from "../../domain/interfaces/index.js";
import { DEFAULT_AUTOMATED_EMAIL_TEMPLATES } from "../mail/DefaultAutomatedEmailTemplates.js";
import {
  automatedEmailTemplates,
  categories,
  cheatCodes,
  easterEggGuides,
  easterEggSteps,
  neighborhoods,
  outfitItems,
  outfits,
  pins,
  pinVideos,
  regions,
  roleHistory,
  roles,
  storeItems,
  userRoles,
  users,
  vehicleLocations,
  vehicles,
} from "./schema.js";
import { PolygonUtils } from "../../domain/algorithms/PolygonUtils.js";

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
            isTrackable: cat.isTrackable ?? true,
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
              isTrackable: cat.isTrackable ?? true,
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

      const neighborhoodsCfg = this.configProvider.getNeighborhoodsConfig().neighborhoods;
      for (const n of neighborhoodsCfg) {
        await tx
          .insert(neighborhoods)
          .values({
            slug: n.slug,
            regionId: regionIdBySlug.get(n.regionSlug) ?? null,
            countyCode: n.countyCode,
            countyNamePt: n.countyNamePt,
            namePt: n.namePt,
            nameEn: n.nameEn,
            isCounty: n.isCounty ?? false,
            polygonGeoJson: n.rings,
            bboxMinX: n.bbox.minX,
            bboxMaxX: n.bbox.maxX,
            bboxMinY: n.bbox.minY,
            bboxMaxY: n.bbox.maxY,
            centerX: n.centerX,
            centerY: n.centerY,
            areaScore: n.areaScore,
            sortOrder: n.sortOrder,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: neighborhoods.slug,
            set: {
              regionId: regionIdBySlug.get(n.regionSlug) ?? null,
              countyCode: n.countyCode,
              countyNamePt: n.countyNamePt,
              namePt: n.namePt,
              nameEn: n.nameEn,
              isCounty: n.isCounty ?? false,
              polygonGeoJson: n.rings,
              bboxMinX: n.bbox.minX,
              bboxMaxX: n.bbox.maxX,
              bboxMinY: n.bbox.minY,
              bboxMaxY: n.bbox.maxY,
              centerX: n.centerX,
              centerY: n.centerY,
              areaScore: n.areaScore,
              sortOrder: n.sortOrder,
              updatedAt: now,
            },
          });
      }

      const neighborhoodRows = await tx
        .select({ id: neighborhoods.id, slug: neighborhoods.slug })
        .from(neighborhoods);
      const neighborhoodIdBySlug = new Map(
        neighborhoodRows.map((n) => [n.slug, n.id])
      );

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

        const resolvedNeighborhoodSlug =
          item.neighborhoodSlug ??
          PolygonUtils.findContainingNeighborhood(
            { x: item.x, y: item.y },
            neighborhoodsCfg
          )?.slug ??
          null;

        valuesToInsert.push({
          slug: item.slug,
          titlePt: item.titlePt,
          titleEn: item.titleEn ?? null,
          descriptionPt: item.descriptionPt,
          howToReachPt: item.howToReachPt ?? null,
          floridaRefPt: item.floridaRefPt ?? null,
          categoryId,
          regionId: regionIdBySlug.get(item.regionSlug) ?? null,
          neighborhoodId: resolvedNeighborhoodSlug
            ? (neighborhoodIdBySlug.get(resolvedNeighborhoodSlug) ?? null)
            : null,
          x: item.x,
          y: item.y,
          elevationHint: item.elevationHint ?? "ground",
          status: "published",
          verified: item.verified ?? false,
          isTrackable: item.isTrackable ?? true,
          isMissable: item.isMissable ?? false,
          chapterTag: item.chapterTag ?? null,
          sourceExternalId: item.sourceExternalId ?? null,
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
              neighborhoodId: sql`COALESCE(EXCLUDED.neighborhood_id, pins.neighborhood_id)`,
              x: sql`EXCLUDED.x`,
              y: sql`EXCLUDED.y`,
              elevationHint: sql`EXCLUDED.elevation_hint`,
              verified: sql`EXCLUDED.verified`,
              isTrackable: sql`EXCLUDED.is_trackable`,
              isMissable: sql`EXCLUDED.is_missable`,
              chapterTag: sql`EXCLUDED.chapter_tag`,
              sourceExternalId: sql`COALESCE(pins.source_external_id, EXCLUDED.source_external_id)`,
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
              pins.neighborhood_id,
              pins.x,
              pins.y,
              pins.elevation_hint,
              pins.verified,
              pins.is_trackable,
              pins.is_missable,
              pins.chapter_tag,
              pins.source_external_id,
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
              COALESCE(EXCLUDED.neighborhood_id, pins.neighborhood_id),
              EXCLUDED.x,
              EXCLUDED.y,
              EXCLUDED.elevation_hint,
              EXCLUDED.verified,
              EXCLUDED.is_trackable,
              EXCLUDED.is_missable,
              EXCLUDED.chapter_tag,
              COALESCE(pins.source_external_id, EXCLUDED.source_external_id),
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

      /* Idempotent batched Fashion stores, clothing items, and curated outfits seed */
      const fashionConfig = this.configProvider.getFashionConfig();
      const storeItemIdBySlug = new Map<string, number>();

      const storeItemRows = [];
      for (const item of fashionConfig.items) {
        const storePinId = pinIdBySlug.get(item.storePinSlug);
        if (!storePinId) continue;
        storeItemRows.push({
          slug: item.slug,
          storePinId,
          characterCode: item.characterCode,
          slotCode: item.slotCode,
          namePt: item.namePt,
          nameEn: item.nameEn ?? null,
          brandName: item.brandName ?? null,
          priceUsd: item.priceUsd,
          colorNamePt: item.colorNamePt ?? null,
          colorNameEn: item.colorNameEn ?? null,
          imageUrl: item.imageUrl ?? null,
          unlockRequirementPt: item.unlockRequirementPt ?? null,
          unlockRequirementEn: item.unlockRequirementEn ?? null,
          status: "approved",
          verified: item.verified,
          submittedByUserId: null,
          createdAt: now,
          updatedAt: now,
        });
      }

      const FASHION_BATCH_SIZE = 150;
      for (let i = 0; i < storeItemRows.length; i += FASHION_BATCH_SIZE) {
        const batch = storeItemRows.slice(i, i + FASHION_BATCH_SIZE);
        const upsertedItems = await tx
          .insert(storeItems)
          .values(batch)
          .onConflictDoUpdate({
            target: storeItems.slug,
            set: {
              storePinId: sql`EXCLUDED.store_pin_id`,
              characterCode: sql`EXCLUDED.character_code`,
              slotCode: sql`EXCLUDED.slot_code`,
              namePt: sql`EXCLUDED.name_pt`,
              nameEn: sql`EXCLUDED.name_en`,
              brandName: sql`EXCLUDED.brand_name`,
              priceUsd: sql`EXCLUDED.price_usd`,
              colorNamePt: sql`EXCLUDED.color_name_pt`,
              colorNameEn: sql`EXCLUDED.color_name_en`,
              imageUrl: sql`EXCLUDED.image_url`,
              unlockRequirementPt: sql`EXCLUDED.unlock_requirement_pt`,
              unlockRequirementEn: sql`EXCLUDED.unlock_requirement_en`,
              verified: sql`EXCLUDED.verified`,
              updatedAt: now,
            },
          })
          .returning({ id: storeItems.id, slug: storeItems.slug });
        for (const row of upsertedItems) {
          storeItemIdBySlug.set(row.slug, row.id);
        }
      }

      const outfitRows = fashionConfig.outfits.map((outfit) => ({
        slug: outfit.slug,
        authorUserId: null,
        characterCode: outfit.characterCode,
        titlePt: outfit.titlePt,
        titleEn: outfit.titleEn ?? null,
        descriptionPt: outfit.descriptionPt ?? null,
        descriptionEn: outfit.descriptionEn ?? null,
        styleTag: outfit.styleTag,
        totalPriceUsd: outfit.totalPriceUsd,
        coverImageUrl: outfit.coverImageUrl ?? null,
        featured: outfit.featured,
        verified: outfit.verified,
        status: outfit.status,
        createdAt: now,
        updatedAt: now,
      }));

      const outfitIdBySlug = new Map<string, number>();
      for (let i = 0; i < outfitRows.length; i += FASHION_BATCH_SIZE) {
        const batch = outfitRows.slice(i, i + FASHION_BATCH_SIZE);
        const upsertedOutfits = await tx
          .insert(outfits)
          .values(batch)
          .onConflictDoUpdate({
            target: outfits.slug,
            set: {
              characterCode: sql`EXCLUDED.character_code`,
              titlePt: sql`EXCLUDED.title_pt`,
              titleEn: sql`EXCLUDED.title_en`,
              descriptionPt: sql`EXCLUDED.description_pt`,
              descriptionEn: sql`EXCLUDED.description_en`,
              styleTag: sql`EXCLUDED.style_tag`,
              totalPriceUsd: sql`EXCLUDED.total_price_usd`,
              coverImageUrl: sql`EXCLUDED.cover_image_url`,
              featured: sql`EXCLUDED.featured`,
              verified: sql`EXCLUDED.verified`,
              updatedAt: now,
            },
          })
          .returning({ id: outfits.id, slug: outfits.slug });
        for (const row of upsertedOutfits) {
          outfitIdBySlug.set(row.slug, row.id);
        }
      }

      const outfitItemRows = [];
      for (const outfit of fashionConfig.outfits) {
        const outfitId = outfitIdBySlug.get(outfit.slug);
        if (!outfitId) continue;
        for (const piece of outfit.items) {
          const storeItemId = storeItemIdBySlug.get(piece.itemSlug);
          if (!storeItemId) continue;
          outfitItemRows.push({
            outfitId,
            storeItemId,
            slotCode: piece.slotCode,
            sortOrder: piece.sortOrder,
            notesPt: piece.notesPt ?? null,
            notesEn: piece.notesEn ?? null,
            createdAt: now,
          });
        }
      }

      for (let i = 0; i < outfitItemRows.length; i += FASHION_BATCH_SIZE) {
        const batch = outfitItemRows.slice(i, i + FASHION_BATCH_SIZE);
        await tx
          .insert(outfitItems)
          .values(batch)
          .onConflictDoUpdate({
            target: [outfitItems.outfitId, outfitItems.storeItemId],
            set: {
              slotCode: sql`EXCLUDED.slot_code`,
              sortOrder: sql`EXCLUDED.sort_order`,
              notesPt: sql`EXCLUDED.notes_pt`,
              notesEn: sql`EXCLUDED.notes_en`,
            },
          });
      }

      /* Idempotent Vehicles & spawn locations seed */
      const vehiclesConfig = this.configProvider.getVehiclesConfig();
      for (const vehicle of vehiclesConfig.vehicles) {
        const recommendedModShopPinId = vehicle.recommendedModShopPinSlug
          ? (pinIdBySlug.get(vehicle.recommendedModShopPinSlug) ?? null)
          : null;

        const [upsertedVehicle] = await tx
          .insert(vehicles)
          .values({
            slug: vehicle.slug,
            manufacturer: vehicle.manufacturer,
            modelName: vehicle.modelName,
            vehicleClass: vehicle.vehicleClass,
            acquisitionMethod: vehicle.acquisitionMethod,
            priceUsd: vehicle.priceUsd ?? null,
            topSpeedMph: vehicle.topSpeedMph ?? null,
            accelerationScore: vehicle.accelerationScore ?? null,
            handlingScore: vehicle.handlingScore ?? null,
            keyClonerRequired: vehicle.keyClonerRequired,
            wainkCompatible: vehicle.wainkCompatible,
            recommendedModShopPinId,
            imageUrl: vehicle.imageUrl ?? null,
            descriptionPt: vehicle.descriptionPt,
            descriptionEn: vehicle.descriptionEn ?? null,
            verified: vehicle.verified,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: vehicles.slug,
            set: {
              manufacturer: vehicle.manufacturer,
              modelName: vehicle.modelName,
              vehicleClass: vehicle.vehicleClass,
              acquisitionMethod: vehicle.acquisitionMethod,
              priceUsd: vehicle.priceUsd ?? null,
              topSpeedMph: vehicle.topSpeedMph ?? null,
              accelerationScore: vehicle.accelerationScore ?? null,
              handlingScore: vehicle.handlingScore ?? null,
              keyClonerRequired: vehicle.keyClonerRequired,
              wainkCompatible: vehicle.wainkCompatible,
              recommendedModShopPinId,
              imageUrl: vehicle.imageUrl ?? null,
              descriptionPt: vehicle.descriptionPt,
              descriptionEn: vehicle.descriptionEn ?? null,
              verified: vehicle.verified,
              updatedAt: now,
            },
          })
          .returning({ id: vehicles.id });

        if (!upsertedVehicle) continue;

        for (const loc of vehicle.locations) {
          const locPinId = pinIdBySlug.get(loc.pinSlug);
          if (!locPinId) continue;

          await tx
            .insert(vehicleLocations)
            .values({
              vehicleId: upsertedVehicle.id,
              pinId: locPinId,
              spawnType: loc.spawnType,
              conditionPt: loc.conditionPt ?? null,
              conditionEn: loc.conditionEn ?? null,
              createdAt: now,
            })
            .onConflictDoUpdate({
              target: [vehicleLocations.vehicleId, vehicleLocations.pinId],
              set: {
                spawnType: loc.spawnType,
                conditionPt: loc.conditionPt ?? null,
                conditionEn: loc.conditionEn ?? null,
              },
            });
        }
      }

      /* Idempotent Easter Egg guides & ordered steps seed */
      const easterEggsConfig = this.configProvider.getEasterEggsConfig();
      for (const guide of easterEggsConfig.guides) {
        const guidePinId = pinIdBySlug.get(guide.pinSlug);
        if (!guidePinId) continue;

        const [upsertedGuide] = await tx
          .insert(easterEggGuides)
          .values({
            slug: guide.slug,
            pinId: guidePinId,
            categoryCode: guide.categoryCode,
            difficulty: guide.difficulty,
            titlePt: guide.titlePt,
            titleEn: guide.titleEn ?? null,
            summaryPt: guide.summaryPt,
            summaryEn: guide.summaryEn ?? null,
            triggerTimeWindow: guide.triggerTimeWindow ?? null,
            triggerWeather: guide.triggerWeather ?? null,
            chapterRequirementPt: guide.chapterRequirementPt ?? null,
            chapterRequirementEn: guide.chapterRequirementEn ?? null,
            rewardDescriptionPt: guide.rewardDescriptionPt ?? null,
            rewardDescriptionEn: guide.rewardDescriptionEn ?? null,
            coverImageUrl: guide.coverImageUrl ?? null,
            videoUrl: guide.videoUrl ?? null,
            spoilerWarning: guide.spoilerWarning,
            verified: guide.verified,
            status: guide.status,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: easterEggGuides.slug,
            set: {
              pinId: guidePinId,
              categoryCode: guide.categoryCode,
              difficulty: guide.difficulty,
              titlePt: guide.titlePt,
              titleEn: guide.titleEn ?? null,
              summaryPt: guide.summaryPt,
              summaryEn: guide.summaryEn ?? null,
              triggerTimeWindow: guide.triggerTimeWindow ?? null,
              triggerWeather: guide.triggerWeather ?? null,
              chapterRequirementPt: guide.chapterRequirementPt ?? null,
              chapterRequirementEn: guide.chapterRequirementEn ?? null,
              rewardDescriptionPt: guide.rewardDescriptionPt ?? null,
              rewardDescriptionEn: guide.rewardDescriptionEn ?? null,
              ...(guide.coverImageUrl ? { coverImageUrl: guide.coverImageUrl } : {}),
              ...(guide.videoUrl ? { videoUrl: guide.videoUrl } : {}),
              spoilerWarning: guide.spoilerWarning,
              verified: guide.verified,
              updatedAt: now,
            },
          })
          .returning({ id: easterEggGuides.id });

        if (!upsertedGuide) continue;

        if (guide.videoUrl && guide.videoUrl.includes("x.com/n1Yousf/status/2127810282634281422")) {
          const [existingPinVideo] = await tx
            .select({ id: pinVideos.id })
            .from(pinVideos)
            .where(
              and(
                eq(pinVideos.pinId, guidePinId),
                eq(pinVideos.videoId, "2127810282634281422")
              )
            )
            .limit(1);

          if (!existingPinVideo) {
            await tx.insert(pinVideos).values({
              pinId: guidePinId,
              provider: "x_twitter",
              videoId: "2127810282634281422",
              originalUrl: guide.videoUrl,
              startSeconds: 0,
              titlePt: "Tutorial: Faca Tallaloko + ~$70k (Código 7304)",
              creatorName: "@n1Yousf",
              creatorChannelUrl: "https://x.com/n1Yousf",
              thumbnailUrl: null,
              status: "approved",
              votesCount: 1,
              submittedByUserId: null,
              createdAt: now,
            });
          }
        }

        for (const step of guide.steps) {
          const stepPinId = step.pinSlug
            ? (pinIdBySlug.get(step.pinSlug) ?? null)
            : null;

          await tx
            .insert(easterEggSteps)
            .values({
              guideId: upsertedGuide.id,
              stepOrder: step.stepOrder,
              titlePt: step.titlePt,
              titleEn: step.titleEn ?? null,
              instructionPt: step.instructionPt,
              instructionEn: step.instructionEn ?? null,
              actionVerb: step.actionVerb,
              requiredItemPt: step.requiredItemPt ?? null,
              requiredItemEn: step.requiredItemEn ?? null,
              pinId: stepPinId,
              createdAt: now,
            })
            .onConflictDoUpdate({
              target: [easterEggSteps.guideId, easterEggSteps.stepOrder],
              set: {
                titlePt: step.titlePt,
                titleEn: step.titleEn ?? null,
                instructionPt: step.instructionPt,
                instructionEn: step.instructionEn ?? null,
                actionVerb: step.actionVerb,
                requiredItemPt: step.requiredItemPt ?? null,
                requiredItemEn: step.requiredItemEn ?? null,
                pinId: stepPinId,
              },
            });
        }
      }

      /* Ensure configured owner usernames (from EnvConfig OWNER_USERNAMES) hold owner + admin roles */
      const ownerHandles = this.ownerUsernames;

      if (ownerHandles.length > 0) {
        const [ownerRole] = await tx
          .select({ id: roles.id })
          .from(roles)
          .where(eq(roles.code, "owner"))
          .limit(1);

        const [adminRole] = await tx
          .select({ id: roles.id })
          .from(roles)
          .where(eq(roles.code, "admin"))
          .limit(1);

        if (ownerRole) {
          const targetRoleIds = [
            ownerRole.id,
            ...(adminRole ? [adminRole.id] : []),
          ];

          for (const handle of ownerHandles) {
            const [targetUser] = await tx
              .select({ id: users.id, roleId: users.roleId })
              .from(users)
              .where(sql`LOWER(${users.username}) = ${handle}`)
              .limit(1);

            if (!targetUser) continue;

            if (targetUser.roleId !== ownerRole.id) {
              await tx
                .update(users)
                .set({ roleId: ownerRole.id, updatedAt: now })
                .where(eq(users.id, targetUser.id));
            }

            const existingActiveRoles = await tx
              .select({ roleId: userRoles.roleId })
              .from(userRoles)
              .where(
                sql`${userRoles.userId} = ${targetUser.id} AND ${userRoles.status} = 'active'`
              );
            const activeRoleIdSet = new Set(
              existingActiveRoles.map((r) => r.roleId)
            );

            for (const roleId of targetRoleIds) {
              if (activeRoleIdSet.has(roleId)) continue;

              await tx
                .insert(userRoles)
                .values({
                  userId: targetUser.id,
                  roleId,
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
                roleId,
                action: "granted",
                actorUserId: null,
                reason: "OWNER_USERNAMES bootstrap promotion",
                createdAt: now,
              });
            }
          }
        }
      }

      for (const tpl of DEFAULT_AUTOMATED_EMAIL_TEMPLATES) {
        await tx
          .insert(automatedEmailTemplates)
          .values({
            slug: tpl.slug,
            name: tpl.name,
            description: tpl.description,
            subject: tpl.subject,
            htmlBody: tpl.htmlBody,
            enabled: true,
            scheduleCron: tpl.scheduleCron,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoNothing({ target: automatedEmailTemplates.slug });
      }
    });
  }
}
