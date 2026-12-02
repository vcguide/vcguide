import { createHash, randomUUID } from "node:crypto";
import { CacheKeys } from "../config/CacheKeys.js";
import type { FashionMetaSnapshot } from "../config/ConfigSchemas.js";
import {
  canAutoApproveCatalogSubmission,
  deduplicateShoppingStoreStops,
  normalizeCatalogMedia,
  slugifyCatalogTitle,
} from "../domain/algorithms/CatalogDomainUtils.js";
import { SafeUrlValidator } from "../domain/algorithms/SafeUrlValidator.js";
import {
  NotFoundError,
  RateLimitError,
  ValidationError,
} from "../domain/errors/AppError.js";
import type {
  AuthenticatedUser,
  CharacterCode,
  ICacheService,
  IConfigProvider,
  IFashionRepository,
  IFashionService,
  IPinRepository,
  OutfitDetailWithStopsDto,
  OutfitListQuery,
  OutfitRecord,
  PaginatedResult,
  StoreItemRecord,
} from "../domain/interfaces/index.js";

function hashFilterQuery(query: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(query))
    .digest("hex")
    .slice(0, 16);
}

/**
 * Application service governing store clothing catalogs, outfits,
 * shopping route deduplication, community item submissions, and votes.
 */
export class FashionService implements IFashionService {
  private readonly fashionRepo: IFashionRepository;
  private readonly pinRepo: IPinRepository;
  private readonly configProvider: IConfigProvider;
  private readonly cache: ICacheService;

  constructor(
    fashionRepo: IFashionRepository,
    pinRepo: IPinRepository,
    configProvider: IConfigProvider,
    cache: ICacheService
  ) {
    this.fashionRepo = fashionRepo;
    this.pinRepo = pinRepo;
    this.configProvider = configProvider;
    this.cache = cache;
  }

  public getFashionConfigMeta(): FashionMetaSnapshot {
    return this.configProvider.getSnapshot().fashionMeta;
  }

  public async listStoreItemsByPinSlug(
    pinSlug: string,
    filters?: { characterCode?: string; slotCode?: string }
  ): Promise<{ storePinSlug: string; items: StoreItemRecord[] }> {
    const pinId = await this.pinRepo.findPublishedIdBySlug(pinSlug);
    if (!pinId) {
      throw new NotFoundError("map.pin.not_found");
    }

    const filterSuffix = hashFilterQuery({
      c: filters?.characterCode ?? "",
      s: filters?.slotCode ?? "",
    });
    const cacheKey = `${CacheKeys.fashionStoreItems(pinSlug)}:${filterSuffix}`;
    const cached = await this.cache.getJson<{
      storePinSlug: string;
      items: StoreItemRecord[];
    }>(cacheKey);
    if (cached) return cached;

    const items = await this.fashionRepo.listStoreItemsByPinId(pinId, filters);
    const result = { storePinSlug: pinSlug, items };
    await this.cache.setJson(cacheKey, result, 180);
    return result;
  }

  public async listApprovedStoreItems(filters?: {
    characterCode?: string;
    slotCode?: string;
    q?: string;
  }): Promise<StoreItemRecord[]> {
    return this.fashionRepo.listApprovedStoreItems(filters);
  }

  public async listOutfits(
    query: OutfitListQuery
  ): Promise<PaginatedResult<OutfitRecord>> {
    const normalizedChars = Array.from(
      new Set(
        [
          ...(query.characterCodes ?? []),
          ...(query.characterCode ? [query.characterCode] : []),
        ]
          .map((c) => c.trim().toLowerCase())
          .filter(Boolean)
      )
    ).sort() as CharacterCode[];

    const normalizedStyles = Array.from(
      new Set(
        [...(query.styleTags ?? []), ...(query.styleTag ? [query.styleTag] : [])]
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      )
    ).sort();

    const normalizedQuery: OutfitListQuery = {
      ...query,
      characterCode:
        normalizedChars.length === 1 ? normalizedChars[0] : undefined,
      characterCodes: normalizedChars.length > 0 ? normalizedChars : undefined,
      styleTag:
        normalizedStyles.length === 1 ? normalizedStyles[0] : undefined,
      styleTags: normalizedStyles.length > 0 ? normalizedStyles : undefined,
      q: query.q?.trim() || undefined,
    };

    const cacheKey = CacheKeys.outfitsFeed(hashFilterQuery(normalizedQuery));
    const cached = await this.cache.getJson<PaginatedResult<OutfitRecord>>(cacheKey);
    if (cached) return cached;

    const result = await this.fashionRepo.listOutfits(normalizedQuery);
    await this.cache.setJson(cacheKey, result, 120);
    return result;
  }

  public async getOutfitBySlug(slug: string): Promise<OutfitDetailWithStopsDto> {
    const cacheKey = CacheKeys.outfitDetail(slug);
    const cached = await this.cache.getJson<OutfitDetailWithStopsDto>(cacheKey);
    if (cached) return cached;

    const detail = await this.fashionRepo.findOutfitBySlug(slug);
    if (!detail) {
      throw new NotFoundError("outfit.error.not_found");
    }

    const routeSummary = deduplicateShoppingStoreStops(detail.items);
    const enriched: OutfitDetailWithStopsDto = {
      ...detail,
      shoppingStops: routeSummary.stops,
    };
    await this.cache.setJson(cacheKey, enriched, 180);
    return enriched;
  }

  public async createOutfit(input: {
    characterCode: CharacterCode;
    titlePt: string;
    titleEn?: string | null;
    descriptionPt?: string | null;
    descriptionEn?: string | null;
    styleTag: string;
    coverImageUrl?: string | null;
    imageUrls?: string[];
    videoUrl?: string | null;
    items: Array<{
      storeItemId: number;
      notesPt?: string | null;
      notesEn?: string | null;
    }>;
    customItems?: Array<{
      storePinSlug: string;
      slotCode: string;
      namePt: string;
      nameEn?: string | null;
      brandName?: string | null;
      priceUsd: number;
      colorNamePt?: string | null;
      notesPt?: string | null;
      notesEn?: string | null;
    }>;
    actor: AuthenticatedUser;
  }): Promise<OutfitDetailWithStopsDto> {
    const rate = await this.cache.checkRateLimit(
      "outfit_create",
      String(input.actor.id),
      10,
      3600
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    const media = normalizeCatalogMedia({
      imageUrls: input.imageUrls,
      primaryImageUrl: input.coverImageUrl,
      videoUrl: input.videoUrl,
      providersConfig: this.configProvider.getVideoProvidersConfig(),
    });

    const requestedIds = Array.from(
      new Set(input.items.map((piece) => piece.storeItemId))
    );
    const customInputs = input.customItems ?? [];
    if (
      requestedIds.length + customInputs.length === 0 ||
      requestedIds.length + customInputs.length > 12
    ) {
      throw new ValidationError("fashion.error.items_not_found");
    }

    const foundItems =
      requestedIds.length > 0
        ? await this.fashionRepo.findStoreItemsByIds(requestedIds)
        : [];
    const itemsById = new Map(foundItems.map((item) => [item.id, item]));
    if (itemsById.size !== requestedIds.length) {
      throw new ValidationError("fashion.error.items_not_found");
    }

    const orderedPieces = requestedIds.map((id, index) => {
      const storeItem = itemsById.get(id)!;
      const reqPiece = input.items.find((p) => p.storeItemId === id);
      return {
        storeItemId: id,
        slotCode: storeItem.slotCode,
        sortOrder: index + 1,
        notesPt: reqPiece?.notesPt ?? null,
        notesEn: reqPiece?.notesEn ?? null,
        priceUsd: storeItem.priceUsd,
      };
    });

    const resolvedCustomItems = [];
    for (const custom of customInputs) {
      const storePinId = await this.pinRepo.findPublishedIdBySlug(
        custom.storePinSlug
      );
      if (!storePinId) {
        throw new NotFoundError("map.pin.not_found");
      }
      resolvedCustomItems.push({
        slug: slugifyCatalogTitle(custom.namePt, randomUUID().slice(0, 6)),
        storePinId,
        slotCode: custom.slotCode,
        namePt: custom.namePt.trim(),
        nameEn: custom.nameEn?.trim() ?? null,
        brandName: custom.brandName?.trim() ?? null,
        priceUsd: Math.max(0, Math.round(custom.priceUsd)),
        colorNamePt: custom.colorNamePt?.trim() ?? null,
        notesPt: custom.notesPt?.trim() ?? null,
        notesEn: custom.notesEn?.trim() ?? null,
      });
    }

    const totalPriceUsd =
      orderedPieces.reduce((sum, piece) => sum + Math.max(0, piece.priceUsd), 0) +
      resolvedCustomItems.reduce((sum, piece) => sum + piece.priceUsd, 0);

    const autoApproved = canAutoApproveCatalogSubmission(
      input.actor.permissions,
      "outfits:moderate"
    );
    const suffix = randomUUID().slice(0, 6);
    const slug = slugifyCatalogTitle(input.titlePt, suffix);

    const created = await this.fashionRepo.createOutfit({
      slug,
      authorUserId: input.actor.id,
      characterCode: input.characterCode,
      titlePt: input.titlePt.trim(),
      titleEn: input.titleEn?.trim() ?? null,
      descriptionPt: input.descriptionPt?.trim() ?? null,
      descriptionEn: input.descriptionEn?.trim() ?? null,
      styleTag: input.styleTag.trim(),
      totalPriceUsd,
      coverImageUrl: media.primaryImageUrl,
      imageUrls: media.imageUrls,
      videoUrl: media.videoUrl,
      status: autoApproved ? "approved" : "pending",
      verified: autoApproved,
      items: orderedPieces.map(({ priceUsd: omitted, ...rest }) => {
        void omitted;
        return rest;
      }),
      customItems: resolvedCustomItems,
    });

    if (autoApproved) {
      await this.cache.deleteByPrefix(CacheKeys.prefixes.outfits);
      if (resolvedCustomItems.length > 0) {
        await this.cache.deleteByPrefix(CacheKeys.prefixes.fashion);
      }
    }
    const routeSummary = deduplicateShoppingStoreStops(created.items);
    return {
      ...created,
      shoppingStops: routeSummary.stops,
    };
  }

  public async listOutfitsForModeration(
    status: "pending" | "approved" | "rejected" = "pending"
  ): Promise<OutfitRecord[]> {
    return this.fashionRepo.listOutfitsByStatus(status);
  }

  public async reviewOutfit(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<OutfitRecord> {
    const updated = await this.fashionRepo.reviewOutfit(id, decision);
    if (!updated) {
      throw new NotFoundError("outfit.error.not_found");
    }
    await Promise.all([
      this.cache.deleteByPrefix(CacheKeys.prefixes.outfits),
      this.cache.deleteByPrefix(CacheKeys.prefixes.fashion),
    ]);
    return updated;
  }

  public async toggleVote(
    slug: string,
    actorId: number
  ): Promise<{ outfitId: number; slug: string; voted: boolean; votesCount: number }> {
    const rate = await this.cache.checkRateLimit(
      "outfit_vote",
      `${actorId}:${slug}`,
      10,
      60
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    const result = await this.fashionRepo.toggleOutfitVote(slug, actorId);
    if (!result) {
      throw new NotFoundError("outfit.error.not_found");
    }

    await this.cache.deleteByPrefix(CacheKeys.prefixes.outfits);
    return result;
  }

  public async saveOutfit(
    slug: string,
    actorId: number
  ): Promise<{ outfitId: number; slug: string; saved: boolean; savesCount: number }> {
    const result = await this.fashionRepo.saveOutfit(slug, actorId);
    if (!result) {
      throw new NotFoundError("outfit.error.not_found");
    }

    await this.cache.deleteByPrefix(CacheKeys.prefixes.outfits);
    return result;
  }

  public async unsaveOutfit(
    slug: string,
    actorId: number
  ): Promise<{ outfitId: number; slug: string; saved: boolean; savesCount: number }> {
    const result = await this.fashionRepo.unsaveOutfit(slug, actorId);
    if (!result) {
      throw new NotFoundError("outfit.error.not_found");
    }

    await this.cache.deleteByPrefix(CacheKeys.prefixes.outfits);
    return result;
  }

  public async listUserOutfits(userId: number): Promise<{
    created: OutfitRecord[];
    saved: OutfitRecord[];
    liked: OutfitRecord[];
  }> {
    return this.fashionRepo.listUserOutfits(userId);
  }

  public async submitStoreItem(input: {
    storePinSlug: string;
    characterCode: CharacterCode;
    slotCode: string;
    namePt: string;
    nameEn?: string | null;
    brandName?: string | null;
    priceUsd: number;
    colorNamePt?: string | null;
    colorNameEn?: string | null;
    imageUrl?: string | null;
    unlockRequirementPt?: string | null;
    unlockRequirementEn?: string | null;
    actor: AuthenticatedUser;
  }): Promise<StoreItemRecord> {
    const rate = await this.cache.checkRateLimit(
      "fashion_item_submit",
      String(input.actor.id),
      15,
      3600
    );
    if (!rate.allowed) {
      throw new RateLimitError();
    }

    if (input.imageUrl && !SafeUrlValidator.isSafeImageSource(input.imageUrl)) {
      throw new ValidationError("fashion.error.invalid_image_url");
    }

    const storePinId = await this.pinRepo.findPublishedIdBySlug(input.storePinSlug);
    if (!storePinId) {
      throw new NotFoundError("map.pin.not_found");
    }

    const autoApproved = canAutoApproveCatalogSubmission(
      input.actor.permissions,
      "fashion:moderate"
    );
    const slug = slugifyCatalogTitle(
      input.namePt,
      randomUUID().slice(0, 6)
    );

    const created = await this.fashionRepo.createStoreItem({
      slug,
      storePinId,
      characterCode: input.characterCode,
      slotCode: input.slotCode,
      namePt: input.namePt.trim(),
      nameEn: input.nameEn?.trim() ?? null,
      brandName: input.brandName?.trim() ?? null,
      priceUsd: Math.max(0, Math.round(input.priceUsd)),
      colorNamePt: input.colorNamePt?.trim() ?? null,
      colorNameEn: input.colorNameEn?.trim() ?? null,
      imageUrl: input.imageUrl?.trim() ?? null,
      unlockRequirementPt: input.unlockRequirementPt?.trim() ?? null,
      unlockRequirementEn: input.unlockRequirementEn?.trim() ?? null,
      status: autoApproved ? "approved" : "pending",
      verified: autoApproved,
      submittedByUserId: input.actor.id,
    });

    if (autoApproved) {
      await this.cache.deleteByPrefix(CacheKeys.prefixes.fashion);
    }

    return created;
  }

  public async listStoreItemsForModeration(
    status: "pending" | "approved" | "rejected" = "pending"
  ): Promise<StoreItemRecord[]> {
    return this.fashionRepo.listStoreItemsByStatus(status);
  }

  public async reviewStoreItem(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<StoreItemRecord> {
    const updated = await this.fashionRepo.reviewStoreItem(id, decision);
    if (!updated) {
      throw new NotFoundError("fashion.error.items_not_found");
    }
    await this.cache.deleteByPrefix(CacheKeys.prefixes.fashion);
    return updated;
  }

  public async updateAdminOutfit(
    id: number,
    input: {
      characterCode?: CharacterCode;
      titlePt?: string;
      titleEn?: string | null;
      descriptionPt?: string | null;
      descriptionEn?: string | null;
      styleTag?: string;
      totalPriceUsd?: number;
      coverImageUrl?: string | null;
      imageUrls?: string[];
      videoUrl?: string | null;
      featured?: boolean;
      verified?: boolean;
      status?: "pending" | "approved" | "rejected";
    }
  ): Promise<OutfitDetailWithStopsDto> {
    let nextCoverImageUrl = input.coverImageUrl;
    let nextImageUrls = input.imageUrls;
    let nextVideoUrl = input.videoUrl;

    if (
      input.imageUrls !== undefined ||
      input.coverImageUrl !== undefined ||
      input.videoUrl !== undefined
    ) {
      const normalized = normalizeCatalogMedia({
        imageUrls: input.imageUrls,
        primaryImageUrl:
          input.imageUrls !== undefined && input.imageUrls.length === 0
            ? undefined
            : input.coverImageUrl,
        videoUrl: input.videoUrl,
        providersConfig: this.configProvider.getVideoProvidersConfig(),
      });
      if (input.imageUrls !== undefined || input.coverImageUrl !== undefined) {
        nextImageUrls = normalized.imageUrls;
        nextCoverImageUrl = normalized.primaryImageUrl;
      }
      if (input.videoUrl !== undefined) {
        nextVideoUrl = normalized.videoUrl;
      }
    }

    const updated = await this.fashionRepo.updateOutfit(id, {
      characterCode: input.characterCode,
      titlePt: input.titlePt?.trim(),
      titleEn:
        input.titleEn !== undefined ? (input.titleEn?.trim() || null) : undefined,
      descriptionPt:
        input.descriptionPt !== undefined
          ? (input.descriptionPt?.trim() || null)
          : undefined,
      descriptionEn:
        input.descriptionEn !== undefined
          ? (input.descriptionEn?.trim() || null)
          : undefined,
      styleTag: input.styleTag?.trim(),
      totalPriceUsd:
        input.totalPriceUsd !== undefined
          ? Math.max(0, Math.round(input.totalPriceUsd))
          : undefined,
      coverImageUrl: nextCoverImageUrl,
      imageUrls: nextImageUrls,
      videoUrl: nextVideoUrl,
      featured: input.featured,
      verified: input.verified,
      status: input.status,
    });
    if (!updated) {
      throw new NotFoundError("outfit.error.not_found");
    }

    await Promise.all([
      this.cache.deleteByPrefix(CacheKeys.prefixes.outfits),
      this.cache.deleteByPrefix(CacheKeys.prefixes.fashion),
    ]);
    const routeSummary = deduplicateShoppingStoreStops(updated.items);
    return {
      ...updated,
      shoppingStops: routeSummary.stops,
    };
  }

  public async deleteAdminOutfit(id: number): Promise<void> {
    const deleted = await this.fashionRepo.deleteOutfit(id);
    if (!deleted) {
      throw new NotFoundError("outfit.error.not_found");
    }
    await Promise.all([
      this.cache.deleteByPrefix(CacheKeys.prefixes.outfits),
      this.cache.deleteByPrefix(CacheKeys.prefixes.fashion),
    ]);
  }

  public async updateAdminStoreItem(
    id: number,
    input: {
      characterCode?: CharacterCode;
      slotCode?: string;
      namePt?: string;
      nameEn?: string | null;
      brandName?: string | null;
      priceUsd?: number;
      colorNamePt?: string | null;
      colorNameEn?: string | null;
      imageUrl?: string | null;
      unlockRequirementPt?: string | null;
      unlockRequirementEn?: string | null;
      verified?: boolean;
      status?: "pending" | "approved" | "rejected";
    }
  ): Promise<StoreItemRecord> {
    if (
      input.imageUrl !== undefined &&
      input.imageUrl !== null &&
      input.imageUrl.trim() !== "" &&
      !SafeUrlValidator.isSafeImageSource(input.imageUrl)
    ) {
      throw new ValidationError("fashion.error.invalid_image_url");
    }

    const updated = await this.fashionRepo.updateStoreItem(id, {
      ...input,
      namePt: input.namePt?.trim(),
      nameEn: input.nameEn !== undefined ? (input.nameEn?.trim() || null) : undefined,
      brandName:
        input.brandName !== undefined ? (input.brandName?.trim() || null) : undefined,
      priceUsd:
        input.priceUsd !== undefined
          ? Math.max(0, Math.round(input.priceUsd))
          : undefined,
      imageUrl:
        input.imageUrl !== undefined ? (input.imageUrl?.trim() || null) : undefined,
    });
    if (!updated) {
      throw new NotFoundError("fashion.error.items_not_found");
    }
    await Promise.all([
      this.cache.deleteByPrefix(CacheKeys.prefixes.fashion),
      this.cache.deleteByPrefix(CacheKeys.prefixes.outfits),
    ]);
    return updated;
  }

  public async deleteAdminStoreItem(id: number): Promise<void> {
    const deleted = await this.fashionRepo.deleteStoreItem(id);
    if (!deleted) {
      throw new NotFoundError("fashion.error.items_not_found");
    }
    await Promise.all([
      this.cache.deleteByPrefix(CacheKeys.prefixes.fashion),
      this.cache.deleteByPrefix(CacheKeys.prefixes.outfits),
    ]);
  }
}
