import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type {
  CharacterCode,
  CreateOutfitRepoInput,
  CreateStoreItemRepoInput,
  IAppDatabase,
  IFashionRepository,
  OutfitDetailRecord,
  OutfitItemDetailRecord,
  OutfitListQuery,
  OutfitRecord,
  PaginatedResult,
  StoreItemRecord,
  UpdateOutfitAdminRepoInput,
  UpdateStoreItemAdminRepoInput,
} from "../domain/interfaces/index.js";
import {
  outfitItems,
  outfits,
  pins,
  storeItems,
  userOutfitVotes,
  userSavedOutfits,
  users,
} from "../infrastructure/database/schema.js";

/**
 * Drizzle/PostgreSQL implementation of `IFashionRepository`.
 */
export class FashionRepository implements IFashionRepository {
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
    this.database = database;
  }

  public async listStoreItemsByPinId(
    pinId: number,
    filters?: { characterCode?: string; slotCode?: string }
  ): Promise<StoreItemRecord[]> {
    const db = this.database.getDb();
    const conditions = [
      eq(storeItems.storePinId, pinId),
      eq(storeItems.status, "approved"),
    ];
    if (filters?.characterCode) {
      conditions.push(eq(storeItems.characterCode, filters.characterCode));
    }
    if (filters?.slotCode) {
      conditions.push(eq(storeItems.slotCode, filters.slotCode));
    }

    const rows = await db
      .select({
        item: storeItems,
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
      })
      .from(storeItems)
      .innerJoin(pins, eq(pins.id, storeItems.storePinId))
      .where(and(...conditions))
      .orderBy(asc(storeItems.slotCode), asc(storeItems.priceUsd), asc(storeItems.id));

    return rows.map((row) => ({
      ...row.item,
      characterCode: row.item.characterCode as CharacterCode,
      storePinSlug: row.pinSlug,
      storePinTitlePt: row.pinTitlePt,
    }));
  }

  public async listApprovedStoreItems(filters?: {
    characterCode?: string;
    slotCode?: string;
    q?: string;
  }): Promise<StoreItemRecord[]> {
    const db = this.database.getDb();
    const conditions = [eq(storeItems.status, "approved")];
    if (filters?.characterCode) {
      conditions.push(eq(storeItems.characterCode, filters.characterCode));
    }
    if (filters?.slotCode) {
      conditions.push(eq(storeItems.slotCode, filters.slotCode));
    }
    if (filters?.q?.trim()) {
      const pattern = `%${filters.q.trim()}%`;
      conditions.push(
        or(
          ilike(storeItems.namePt, pattern),
          ilike(storeItems.nameEn, pattern),
          ilike(storeItems.brandName, pattern)
        )!
      );
    }

    const rows = await db
      .select({
        item: storeItems,
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
      })
      .from(storeItems)
      .innerJoin(pins, eq(pins.id, storeItems.storePinId))
      .where(and(...conditions))
      .orderBy(asc(storeItems.slotCode), asc(storeItems.priceUsd), asc(storeItems.id))
      .limit(300);

    return rows.map((row) => ({
      ...row.item,
      characterCode: row.item.characterCode as CharacterCode,
      storePinSlug: row.pinSlug,
      storePinTitlePt: row.pinTitlePt,
    }));
  }

  public async findStoreItemsByIds(ids: number[]): Promise<StoreItemRecord[]> {
    if (ids.length === 0) return [];
    const db = this.database.getDb();
    const rows = await db
      .select({
        item: storeItems,
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
      })
      .from(storeItems)
      .innerJoin(pins, eq(pins.id, storeItems.storePinId))
      .where(and(inArray(storeItems.id, ids), eq(storeItems.status, "approved")));

    return rows.map((row) => ({
      ...row.item,
      characterCode: row.item.characterCode as CharacterCode,
      storePinSlug: row.pinSlug,
      storePinTitlePt: row.pinTitlePt,
    }));
  }

  public async createStoreItem(
    input: CreateStoreItemRepoInput
  ): Promise<StoreItemRecord> {
    const db = this.database.getDb();
    const now = Date.now();

    const [created] = await db
      .insert(storeItems)
      .values({
        slug: input.slug,
        storePinId: input.storePinId,
        characterCode: input.characterCode,
        slotCode: input.slotCode,
        namePt: input.namePt,
        nameEn: input.nameEn ?? null,
        brandName: input.brandName ?? null,
        priceUsd: input.priceUsd,
        colorNamePt: input.colorNamePt ?? null,
        colorNameEn: input.colorNameEn ?? null,
        imageUrl: input.imageUrl ?? null,
        unlockRequirementPt: input.unlockRequirementPt ?? null,
        unlockRequirementEn: input.unlockRequirementEn ?? null,
        status: input.status,
        verified: input.verified,
        submittedByUserId: input.submittedByUserId,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (!created) {
      throw new Error("Failed to insert store item.");
    }

    const [pinRow] = await db
      .select({ slug: pins.slug, titlePt: pins.titlePt })
      .from(pins)
      .where(eq(pins.id, created.storePinId))
      .limit(1);

    return {
      ...created,
      characterCode: created.characterCode as CharacterCode,
      storePinSlug: pinRow?.slug ?? String(created.storePinId),
      storePinTitlePt: pinRow?.titlePt ?? "",
    };
  }

  public async listOutfits(
    query: OutfitListQuery
  ): Promise<PaginatedResult<OutfitRecord>> {
    const db = this.database.getDb();
    const conditions = [eq(outfits.status, "approved")];
    const effectiveChars =
      query.characterCodes && query.characterCodes.length > 0
        ? query.characterCodes
        : query.characterCode
          ? [query.characterCode]
          : [];
    if (effectiveChars.length === 1) {
      conditions.push(eq(outfits.characterCode, effectiveChars[0]!));
    } else if (effectiveChars.length > 1) {
      conditions.push(inArray(outfits.characterCode, effectiveChars));
    }

    const effectiveStyles =
      query.styleTags && query.styleTags.length > 0
        ? query.styleTags
        : query.styleTag
          ? [query.styleTag]
          : [];
    if (effectiveStyles.length === 1) {
      conditions.push(eq(outfits.styleTag, effectiveStyles[0]!));
    } else if (effectiveStyles.length > 1) {
      conditions.push(inArray(outfits.styleTag, effectiveStyles));
    }

    if (query.q?.trim()) {
      const pattern = `%${query.q.trim()}%`;
      conditions.push(
        or(
          ilike(outfits.titlePt, pattern),
          ilike(outfits.titleEn, pattern),
          ilike(outfits.descriptionPt, pattern),
          ilike(outfits.styleTag, pattern)
        )!
      );
    }

    const whereClause = and(...conditions);
    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(outfits)
      .where(whereClause);

    const orderByClauses =
      query.sort === "recent"
        ? [desc(outfits.createdAt), desc(outfits.id)]
        : [desc(outfits.featured), desc(outfits.votesCount), desc(outfits.createdAt)];

    const rows = await db
      .select({
        outfit: outfits,
        authorUsername: users.username,
      })
      .from(outfits)
      .leftJoin(users, eq(users.id, outfits.authorUserId))
      .where(whereClause)
      .orderBy(...orderByClauses)
      .limit(query.limit)
      .offset(query.offset);

    const hydrated = await this.hydrateOutfitSummaries(rows);
    return {
      items: hydrated,
      total: countRow?.count ?? 0,
      limit: query.limit,
      offset: query.offset,
    };
  }

  public async findOutfitBySlug(slug: string): Promise<OutfitDetailRecord | null> {
    return this.findOutfitBySlugInternal(slug, false);
  }

  private async findOutfitBySlugInternal(
    slug: string,
    includeNonApproved: boolean
  ): Promise<OutfitDetailRecord | null> {
    const db = this.database.getDb();
    const whereCondition = includeNonApproved
      ? eq(outfits.slug, slug)
      : and(eq(outfits.slug, slug), eq(outfits.status, "approved"));
    const [row] = await db
      .select({
        outfit: outfits,
        authorUsername: users.username,
      })
      .from(outfits)
      .leftJoin(users, eq(users.id, outfits.authorUserId))
      .where(whereCondition)
      .limit(1);

    if (!row) return null;

    const itemRows = await db
      .select({
        id: outfitItems.id,
        storeItemId: outfitItems.storeItemId,
        itemSlug: storeItems.slug,
        slotCode: outfitItems.slotCode,
        sortOrder: outfitItems.sortOrder,
        namePt: storeItems.namePt,
        nameEn: storeItems.nameEn,
        brandName: storeItems.brandName,
        priceUsd: storeItems.priceUsd,
        colorNamePt: storeItems.colorNamePt,
        colorNameEn: storeItems.colorNameEn,
        imageUrl: storeItems.imageUrl,
        storePinId: storeItems.storePinId,
        storePinSlug: pins.slug,
        storePinTitlePt: pins.titlePt,
        notesPt: outfitItems.notesPt,
        notesEn: outfitItems.notesEn,
      })
      .from(outfitItems)
      .innerJoin(storeItems, eq(storeItems.id, outfitItems.storeItemId))
      .innerJoin(pins, eq(pins.id, storeItems.storePinId))
      .where(eq(outfitItems.outfitId, row.outfit.id))
      .orderBy(asc(outfitItems.sortOrder), asc(outfitItems.id));

    const items: OutfitItemDetailRecord[] = itemRows;
    const storePinSlugs = Array.from(new Set(items.map((item) => item.storePinSlug)));
    const imageUrls =
      Array.isArray(row.outfit.imageUrls) && row.outfit.imageUrls.length > 0
        ? row.outfit.imageUrls
        : row.outfit.coverImageUrl
          ? [row.outfit.coverImageUrl]
          : [];

    return {
      ...row.outfit,
      coverImageUrl: row.outfit.coverImageUrl ?? imageUrls[0] ?? null,
      imageUrls,
      videoUrl: row.outfit.videoUrl ?? null,
      characterCode: row.outfit.characterCode as CharacterCode,
      authorUsername: row.authorUsername ?? null,
      itemsCount: items.length,
      storePinSlugs,
      items,
    };
  }

  public async createOutfit(
    input: CreateOutfitRepoInput
  ): Promise<OutfitDetailRecord> {
    const slug = await this.database.withTransaction(async (tx) => {
      const now = Date.now();
      const [created] = await tx
        .insert(outfits)
        .values({
          slug: input.slug,
          authorUserId: input.authorUserId,
          characterCode: input.characterCode,
          titlePt: input.titlePt,
          titleEn: input.titleEn ?? null,
          descriptionPt: input.descriptionPt ?? null,
          descriptionEn: input.descriptionEn ?? null,
          styleTag: input.styleTag,
          totalPriceUsd: input.totalPriceUsd,
          coverImageUrl: input.coverImageUrl ?? input.imageUrls?.[0] ?? null,
          imageUrls:
            input.imageUrls && input.imageUrls.length > 0
              ? input.imageUrls
              : input.coverImageUrl
                ? [input.coverImageUrl]
                : [],
          videoUrl: input.videoUrl ?? null,
          votesCount: 1,
          savesCount: 0,
          featured: false,
          verified: input.verified,
          status: input.status,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      if (!created) {
        throw new Error("Failed to insert outfit.");
      }

      const itemsToInsert = [...input.items];
      let nextOrder = itemsToInsert.length + 1;

      if (input.customItems && input.customItems.length > 0) {
        for (const custom of input.customItems) {
          const [insertedStoreItem] = await tx
            .insert(storeItems)
            .values({
              slug: custom.slug,
              storePinId: custom.storePinId,
              characterCode: input.characterCode,
              slotCode: custom.slotCode,
              namePt: custom.namePt,
              nameEn: custom.nameEn ?? null,
              brandName: custom.brandName ?? null,
              priceUsd: custom.priceUsd,
              colorNamePt: custom.colorNamePt ?? null,
              colorNameEn: null,
              imageUrl: null,
              unlockRequirementPt: null,
              unlockRequirementEn: null,
              status: input.status,
              verified: input.verified,
              submittedByUserId: input.authorUserId,
              createdAt: now,
              updatedAt: now,
            })
            .returning({ id: storeItems.id });

          if (!insertedStoreItem) {
            throw new Error("Failed to insert custom store item for outfit.");
          }
          itemsToInsert.push({
            storeItemId: insertedStoreItem.id,
            slotCode: custom.slotCode,
            sortOrder: nextOrder++,
            notesPt: custom.notesPt ?? null,
            notesEn: custom.notesEn ?? null,
          });
        }
      }

      if (itemsToInsert.length > 0) {
        await tx.insert(outfitItems).values(
          itemsToInsert.map((piece) => ({
            outfitId: created.id,
            storeItemId: piece.storeItemId,
            slotCode: piece.slotCode,
            sortOrder: piece.sortOrder,
            notesPt: piece.notesPt ?? null,
            notesEn: piece.notesEn ?? null,
            createdAt: now,
          }))
        );
      }

      return created.slug;
    });

    const detail = await this.findOutfitBySlugInternal(slug, true);
    if (!detail) {
      throw new Error("Created outfit could not be reloaded.");
    }
    return detail;
  }

  public async listOutfitsByStatus(
    status: "pending" | "approved" | "rejected"
  ): Promise<OutfitRecord[]> {
    const db = this.database.getDb();
    const rows = await db
      .select({
        outfit: outfits,
        authorUsername: users.username,
      })
      .from(outfits)
      .leftJoin(users, eq(users.id, outfits.authorUserId))
      .where(eq(outfits.status, status))
      .orderBy(desc(outfits.createdAt), desc(outfits.id))
      .limit(100);

    return this.hydrateOutfitSummaries(rows);
  }

  public async reviewOutfit(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<OutfitRecord | null> {
    const updatedId = await this.database.withTransaction(async (tx) => {
      const now = Date.now();
      const [updated] = await tx
        .update(outfits)
        .set({
          status: decision,
          verified: decision === "approved",
          updatedAt: now,
        })
        .where(eq(outfits.id, id))
        .returning({ id: outfits.id });

      if (!updated) return null;

      const linkedItems = await tx
        .select({ storeItemId: outfitItems.storeItemId })
        .from(outfitItems)
        .where(eq(outfitItems.outfitId, updated.id));

      const storeItemIds = linkedItems.map((l) => l.storeItemId);
      if (storeItemIds.length > 0) {
        await tx
          .update(storeItems)
          .set({
            status: decision,
            verified: decision === "approved",
            updatedAt: now,
          })
          .where(
            and(
              inArray(storeItems.id, storeItemIds),
              eq(storeItems.status, "pending")
            )
          );
      }

      return updated.id;
    });

    if (!updatedId) return null;
    const rows = await this.database
      .getDb()
      .select({
        outfit: outfits,
        authorUsername: users.username,
      })
      .from(outfits)
      .leftJoin(users, eq(users.id, outfits.authorUserId))
      .where(eq(outfits.id, updatedId))
      .limit(1);

    const [summary] = await this.hydrateOutfitSummaries(rows);
    return summary ?? null;
  }

  public async toggleOutfitVote(
    slug: string,
    userId: number
  ): Promise<{
    outfitId: number;
    slug: string;
    voted: boolean;
    votesCount: number;
  } | null> {
    return this.database.withTransaction(async (tx) => {
      const [outfit] = await tx
        .select({
          id: outfits.id,
          slug: outfits.slug,
          votesCount: outfits.votesCount,
        })
        .from(outfits)
        .where(and(eq(outfits.slug, slug), eq(outfits.status, "approved")))
        .limit(1);

      if (!outfit) return null;

      const [existing] = await tx
        .select({ id: userOutfitVotes.id })
        .from(userOutfitVotes)
        .where(
          and(
            eq(userOutfitVotes.userId, userId),
            eq(userOutfitVotes.outfitId, outfit.id)
          )
        )
        .limit(1);

      const now = Date.now();
      let voted: boolean;
      let nextVotesCount: number;

      if (existing) {
        await tx
          .delete(userOutfitVotes)
          .where(eq(userOutfitVotes.id, existing.id));
        voted = false;
        nextVotesCount = Math.max(0, outfit.votesCount - 1);
      } else {
        await tx.insert(userOutfitVotes).values({
          userId,
          outfitId: outfit.id,
          createdAt: now,
        });
        voted = true;
        nextVotesCount = outfit.votesCount + 1;
      }

      await tx
        .update(outfits)
        .set({ votesCount: nextVotesCount, updatedAt: now })
        .where(eq(outfits.id, outfit.id));

      return {
        outfitId: outfit.id,
        slug: outfit.slug,
        voted,
        votesCount: nextVotesCount,
      };
    });
  }

  public async saveOutfit(
    slug: string,
    userId: number
  ): Promise<{
    outfitId: number;
    slug: string;
    saved: boolean;
    savesCount: number;
  } | null> {
    return this.database.withTransaction(async (tx) => {
      const [outfit] = await tx
        .select({
          id: outfits.id,
          slug: outfits.slug,
          savesCount: outfits.savesCount,
        })
        .from(outfits)
        .where(and(eq(outfits.slug, slug), eq(outfits.status, "approved")))
        .limit(1);

      if (!outfit) return null;

      const [existing] = await tx
        .select({ id: userSavedOutfits.id })
        .from(userSavedOutfits)
        .where(
          and(
            eq(userSavedOutfits.userId, userId),
            eq(userSavedOutfits.outfitId, outfit.id)
          )
        )
        .limit(1);

      if (existing) {
        return {
          outfitId: outfit.id,
          slug: outfit.slug,
          saved: true,
          savesCount: outfit.savesCount,
        };
      }

      const now = Date.now();
      await tx.insert(userSavedOutfits).values({
        userId,
        outfitId: outfit.id,
        createdAt: now,
      });

      const nextCount = outfit.savesCount + 1;
      await tx
        .update(outfits)
        .set({ savesCount: nextCount, updatedAt: now })
        .where(eq(outfits.id, outfit.id));

      return {
        outfitId: outfit.id,
        slug: outfit.slug,
        saved: true,
        savesCount: nextCount,
      };
    });
  }

  public async unsaveOutfit(
    slug: string,
    userId: number
  ): Promise<{
    outfitId: number;
    slug: string;
    saved: boolean;
    savesCount: number;
  } | null> {
    return this.database.withTransaction(async (tx) => {
      const [outfit] = await tx
        .select({
          id: outfits.id,
          slug: outfits.slug,
          savesCount: outfits.savesCount,
        })
        .from(outfits)
        .where(eq(outfits.slug, slug))
        .limit(1);

      if (!outfit) return null;

      const deleted = await tx
        .delete(userSavedOutfits)
        .where(
          and(
            eq(userSavedOutfits.userId, userId),
            eq(userSavedOutfits.outfitId, outfit.id)
          )
        )
        .returning({ id: userSavedOutfits.id });

      if (deleted.length === 0) {
        return {
          outfitId: outfit.id,
          slug: outfit.slug,
          saved: false,
          savesCount: outfit.savesCount,
        };
      }

      const now = Date.now();
      const nextCount = Math.max(0, outfit.savesCount - 1);
      await tx
        .update(outfits)
        .set({ savesCount: nextCount, updatedAt: now })
        .where(eq(outfits.id, outfit.id));

      return {
        outfitId: outfit.id,
        slug: outfit.slug,
        saved: false,
        savesCount: nextCount,
      };
    });
  }

  public async listUserOutfits(userId: number): Promise<{
    created: OutfitRecord[];
    saved: OutfitRecord[];
    liked: OutfitRecord[];
  }> {
    const db = this.database.getDb();

    const [createdRows, savedRows, likedRows] = await Promise.all([
      db
        .select({ outfit: outfits, authorUsername: users.username })
        .from(outfits)
        .leftJoin(users, eq(users.id, outfits.authorUserId))
        .where(eq(outfits.authorUserId, userId))
        .orderBy(desc(outfits.createdAt))
        .limit(100),
      db
        .select({ outfit: outfits, authorUsername: users.username })
        .from(userSavedOutfits)
        .innerJoin(outfits, eq(outfits.id, userSavedOutfits.outfitId))
        .leftJoin(users, eq(users.id, outfits.authorUserId))
        .where(eq(userSavedOutfits.userId, userId))
        .orderBy(desc(userSavedOutfits.createdAt))
        .limit(100),
      db
        .select({ outfit: outfits, authorUsername: users.username })
        .from(userOutfitVotes)
        .innerJoin(outfits, eq(outfits.id, userOutfitVotes.outfitId))
        .leftJoin(users, eq(users.id, outfits.authorUserId))
        .where(
          and(
            eq(userOutfitVotes.userId, userId),
            eq(outfits.status, "approved")
          )
        )
        .orderBy(desc(userOutfitVotes.createdAt))
        .limit(100),
    ]);

    const [created, saved, liked] = await Promise.all([
      this.hydrateOutfitSummaries(createdRows),
      this.hydrateOutfitSummaries(savedRows),
      this.hydrateOutfitSummaries(likedRows),
    ]);

    return { created, saved, liked };
  }

  public async listStoreItemsByStatus(
    status: "pending" | "approved" | "rejected"
  ): Promise<StoreItemRecord[]> {
    const rows = await this.database
      .getDb()
      .select({
        item: storeItems,
        pinSlug: pins.slug,
        pinTitlePt: pins.titlePt,
      })
      .from(storeItems)
      .innerJoin(pins, eq(pins.id, storeItems.storePinId))
      .where(eq(storeItems.status, status))
      .orderBy(desc(storeItems.createdAt), desc(storeItems.id))
      .limit(100);

    return rows.map((row) => ({
      ...row.item,
      characterCode: row.item.characterCode as CharacterCode,
      storePinSlug: row.pinSlug,
      storePinTitlePt: row.pinTitlePt,
    }));
  }

  public async reviewStoreItem(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<StoreItemRecord | null> {
    const db = this.database.getDb();
    const [updated] = await db
      .update(storeItems)
      .set({
        status: decision,
        verified: decision === "approved",
        updatedAt: Date.now(),
      })
      .where(eq(storeItems.id, id))
      .returning();

    if (!updated) return null;

    const [pinRow] = await db
      .select({ slug: pins.slug, titlePt: pins.titlePt })
      .from(pins)
      .where(eq(pins.id, updated.storePinId))
      .limit(1);

    return {
      ...updated,
      characterCode: updated.characterCode as CharacterCode,
      storePinSlug: pinRow?.slug ?? String(updated.storePinId),
      storePinTitlePt: pinRow?.titlePt ?? "",
    };
  }

  public async updateOutfit(
    id: number,
    input: UpdateOutfitAdminRepoInput
  ): Promise<OutfitDetailRecord | null> {
    const db = this.database.getDb();
    const updateSet: Partial<typeof outfits.$inferInsert> = {
      updatedAt: Date.now(),
    };
    if (input.characterCode !== undefined) updateSet.characterCode = input.characterCode;
    if (input.titlePt !== undefined) updateSet.titlePt = input.titlePt;
    if (input.titleEn !== undefined) updateSet.titleEn = input.titleEn;
    if (input.descriptionPt !== undefined) updateSet.descriptionPt = input.descriptionPt;
    if (input.descriptionEn !== undefined) updateSet.descriptionEn = input.descriptionEn;
    if (input.styleTag !== undefined) updateSet.styleTag = input.styleTag;
    if (input.totalPriceUsd !== undefined) updateSet.totalPriceUsd = input.totalPriceUsd;
    if (input.coverImageUrl !== undefined) updateSet.coverImageUrl = input.coverImageUrl;
    if (input.imageUrls !== undefined) {
      updateSet.imageUrls = input.imageUrls;
      if (input.coverImageUrl === undefined) {
        updateSet.coverImageUrl = input.imageUrls[0] ?? null;
      }
    }
    if (input.videoUrl !== undefined) updateSet.videoUrl = input.videoUrl;
    if (input.featured !== undefined) updateSet.featured = input.featured;
    if (input.verified !== undefined) updateSet.verified = input.verified;
    if (input.status !== undefined) updateSet.status = input.status;

    const [updated] = await db
      .update(outfits)
      .set(updateSet)
      .where(eq(outfits.id, id))
      .returning({ slug: outfits.slug });

    if (!updated) return null;
    return this.findOutfitBySlugInternal(updated.slug, true);
  }

  public async deleteOutfit(id: number): Promise<boolean> {
    const deleted = await this.database
      .getDb()
      .delete(outfits)
      .where(eq(outfits.id, id))
      .returning({ id: outfits.id });
    return deleted.length > 0;
  }

  public async updateStoreItem(
    id: number,
    input: UpdateStoreItemAdminRepoInput
  ): Promise<StoreItemRecord | null> {
    const db = this.database.getDb();
    const updateSet: Partial<typeof storeItems.$inferInsert> = {
      updatedAt: Date.now(),
    };
    if (input.characterCode !== undefined) updateSet.characterCode = input.characterCode;
    if (input.slotCode !== undefined) updateSet.slotCode = input.slotCode;
    if (input.namePt !== undefined) updateSet.namePt = input.namePt;
    if (input.nameEn !== undefined) updateSet.nameEn = input.nameEn;
    if (input.brandName !== undefined) updateSet.brandName = input.brandName;
    if (input.priceUsd !== undefined) updateSet.priceUsd = input.priceUsd;
    if (input.colorNamePt !== undefined) updateSet.colorNamePt = input.colorNamePt;
    if (input.colorNameEn !== undefined) updateSet.colorNameEn = input.colorNameEn;
    if (input.imageUrl !== undefined) updateSet.imageUrl = input.imageUrl;
    if (input.unlockRequirementPt !== undefined) {
      updateSet.unlockRequirementPt = input.unlockRequirementPt;
    }
    if (input.unlockRequirementEn !== undefined) {
      updateSet.unlockRequirementEn = input.unlockRequirementEn;
    }
    if (input.verified !== undefined) updateSet.verified = input.verified;
    if (input.status !== undefined) updateSet.status = input.status;

    const [updated] = await db
      .update(storeItems)
      .set(updateSet)
      .where(eq(storeItems.id, id))
      .returning();

    if (!updated) return null;

    const [pinRow] = await db
      .select({ slug: pins.slug, titlePt: pins.titlePt })
      .from(pins)
      .where(eq(pins.id, updated.storePinId))
      .limit(1);

    return {
      ...updated,
      characterCode: updated.characterCode as CharacterCode,
      storePinSlug: pinRow?.slug ?? String(updated.storePinId),
      storePinTitlePt: pinRow?.titlePt ?? "",
    };
  }

  public async deleteStoreItem(id: number): Promise<boolean> {
    const deleted = await this.database
      .getDb()
      .delete(storeItems)
      .where(eq(storeItems.id, id))
      .returning({ id: storeItems.id });
    return deleted.length > 0;
  }

  private async hydrateOutfitSummaries(
    rows: Array<{
      outfit: typeof outfits.$inferSelect;
      authorUsername: string | null;
    }>
  ): Promise<OutfitRecord[]> {
    if (rows.length === 0) return [];
    const outfitIds = rows.map((r) => r.outfit.id);
    const db = this.database.getDb();

    const itemLinks = await db
      .select({
        outfitId: outfitItems.outfitId,
        storePinSlug: pins.slug,
      })
      .from(outfitItems)
      .innerJoin(storeItems, eq(storeItems.id, outfitItems.storeItemId))
      .innerJoin(pins, eq(pins.id, storeItems.storePinId))
      .where(inArray(outfitItems.outfitId, outfitIds))
      .orderBy(asc(outfitItems.sortOrder));

    const countsMap = new Map<number, number>();
    const slugsMap = new Map<number, Set<string>>();
    for (const link of itemLinks) {
      countsMap.set(link.outfitId, (countsMap.get(link.outfitId) ?? 0) + 1);
      const set = slugsMap.get(link.outfitId) ?? new Set<string>();
      set.add(link.storePinSlug);
      slugsMap.set(link.outfitId, set);
    }

    return rows.map((row) => {
      const imageUrls =
        Array.isArray(row.outfit.imageUrls) && row.outfit.imageUrls.length > 0
          ? row.outfit.imageUrls
          : row.outfit.coverImageUrl
            ? [row.outfit.coverImageUrl]
            : [];
      return {
        ...row.outfit,
        coverImageUrl: row.outfit.coverImageUrl ?? imageUrls[0] ?? null,
        imageUrls,
        videoUrl: row.outfit.videoUrl ?? null,
        characterCode: row.outfit.characterCode as CharacterCode,
        authorUsername: row.authorUsername ?? null,
        itemsCount: countsMap.get(row.outfit.id) ?? 0,
        storePinSlugs: Array.from(slugsMap.get(row.outfit.id) ?? []),
      };
    });
  }
}
