import type {
  CreateOutfitPayload,
  FashionCharacterCode,
  FashionMetaDto,
  FashionSlotCode,
  OutfitDetailDto,
  OutfitSummaryDto,
  StoreItemDto,
  SubmitStoreItemPayload,
} from "@/types/catalog";
import type { ApiEnvelopeDto, PaginationMetaDto } from "@/types/config";
import { HttpClient } from "./HttpClient";

/**
 * POO REST API service for Leonida stores, clothing catalogs, outfits,
 * favorites, votes, and community piece submissions.
 */
export class FashionApiService {
  private readonly httpClient: HttpClient;

  constructor(httpClient: HttpClient = new HttpClient()) {
    this.httpClient = httpClient;
  }

  public async getConfig(): Promise<FashionMetaDto> {
    const response = await this.httpClient.get<ApiEnvelopeDto<FashionMetaDto>>(
      "/v1/public/fashion/config"
    );
    return response.data;
  }

  public async listApprovedItems(filters?: {
    character?: FashionCharacterCode;
    slot?: FashionSlotCode;
    q?: string;
  }): Promise<StoreItemDto[]> {
    const params = new URLSearchParams();
    if (filters?.character) params.set("character", filters.character);
    if (filters?.slot) params.set("slot", filters.slot);
    if (filters?.q) params.set("q", filters.q);
    const qs = params.toString();
    const path = qs
      ? `/v1/public/fashion/items?${qs}`
      : "/v1/public/fashion/items";
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ items: StoreItemDto[]; totalCount: number }>
    >(path);
    return response.data.items;
  }

  public async listStoreItemsByPin(
    pinSlug: string,
    filters?: {
      character?: FashionCharacterCode;
      slot?: FashionSlotCode;
    }
  ): Promise<{ storePinSlug: string; items: StoreItemDto[]; totalCount: number }> {
    const params = new URLSearchParams();
    if (filters?.character) params.set("character", filters.character);
    if (filters?.slot) params.set("slot", filters.slot);
    const qs = params.toString();
    const base = `/v1/public/fashion/stores/${encodeURIComponent(pinSlug)}/items`;
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{
        storePinSlug: string;
        items: StoreItemDto[];
        totalCount: number;
      }>
    >(qs ? `${base}?${qs}` : base);
    return response.data;
  }

  public async listOutfits(filters?: {
    character?: FashionCharacterCode;
    characters?: FashionCharacterCode[];
    style?: string;
    styles?: string[];
    q?: string;
    sort?: "popular" | "recent";
    page?: number;
    limit?: number;
  }): Promise<{
    outfits: OutfitSummaryDto[];
    totalCount: number;
    pagination: PaginationMetaDto;
  }> {
    const params = new URLSearchParams();
    const chars =
      filters?.characters && filters.characters.length > 0
        ? filters.characters
        : filters?.character
          ? [filters.character]
          : [];
    const styles =
      filters?.styles && filters.styles.length > 0
        ? filters.styles
        : filters?.style
          ? [filters.style]
          : [];
    if (chars.length > 0) params.set("character", chars.join(","));
    if (styles.length > 0) params.set("style", styles.join(","));
    if (filters?.q) params.set("q", filters.q);
    if (filters?.sort) params.set("sort", filters.sort);
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));
    const qs = params.toString();
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{
        outfits: OutfitSummaryDto[];
        totalCount: number;
        pagination: PaginationMetaDto;
      }>
    >(qs ? `/v1/public/outfits?${qs}` : "/v1/public/outfits");
    return response.data;
  }

  public async getOutfitBySlug(slug: string): Promise<OutfitDetailDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ outfit: OutfitDetailDto }>
    >(`/v1/public/outfits/${encodeURIComponent(slug)}`);
    return response.data.outfit;
  }

  public async createOutfit(
    payload: CreateOutfitPayload,
    token?: string
  ): Promise<OutfitDetailDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ outfit: OutfitDetailDto }>
    >("/v1/outfits", payload, { bearerToken: token });
    return response.data.outfit;
  }

  public async toggleVote(
    slug: string,
    token?: string
  ): Promise<{
    outfitId: number;
    slug: string;
    voted: boolean;
    votesCount: number;
  }> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{
        outfitId: number;
        slug: string;
        voted: boolean;
        votesCount: number;
      }>
    >(`/v1/outfits/${encodeURIComponent(slug)}/vote`, undefined, {
      bearerToken: token,
    });
    return response.data;
  }

  public async saveOutfit(
    slug: string,
    token?: string
  ): Promise<{
    outfitId: number;
    slug: string;
    saved: boolean;
    savesCount: number;
  }> {
    const response = await this.httpClient.put<
      ApiEnvelopeDto<{
        outfitId: number;
        slug: string;
        saved: boolean;
        savesCount: number;
      }>
    >(`/v1/outfits/${encodeURIComponent(slug)}/save`, undefined, {
      bearerToken: token,
    });
    return response.data;
  }

  public async unsaveOutfit(
    slug: string,
    token?: string
  ): Promise<{
    outfitId: number;
    slug: string;
    saved: boolean;
    savesCount: number;
  }> {
    const response = await this.httpClient.delete<
      ApiEnvelopeDto<{
        outfitId: number;
        slug: string;
        saved: boolean;
        savesCount: number;
      }>
    >(`/v1/outfits/${encodeURIComponent(slug)}/save`, {
      bearerToken: token,
    });
    return response.data;
  }

  public async listMyOutfits(token?: string): Promise<{
    created: OutfitSummaryDto[];
    saved: OutfitSummaryDto[];
    liked?: OutfitSummaryDto[];
    savedSlugs?: string[];
    likedSlugs?: string[];
  }> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{
        created: OutfitSummaryDto[];
        saved: OutfitSummaryDto[];
        liked?: OutfitSummaryDto[];
        savedSlugs?: string[];
        likedSlugs?: string[];
      }>
    >("/v1/me/outfits", { bearerToken: token });
    return response.data;
  }

  public async submitStoreItem(
    payload: SubmitStoreItemPayload,
    token?: string
  ): Promise<StoreItemDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ item: StoreItemDto }>
    >("/v1/fashion/items", payload, { bearerToken: token });
    return response.data.item;
  }

  public async listModerationStoreItems(
    token?: string,
    status: "pending" | "approved" | "rejected" = "pending"
  ): Promise<StoreItemDto[]> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ items: StoreItemDto[]; totalCount: number }>
    >(`/v1/admin/fashion/items?status=${encodeURIComponent(status)}`, {
      bearerToken: token,
    });
    return response.data.items;
  }

  public async reviewStoreItem(
    id: number,
    decision: "approved" | "rejected",
    token?: string
  ): Promise<StoreItemDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ item: StoreItemDto }>
    >(
      `/v1/admin/fashion/items/${id}/review`,
      { decision },
      { bearerToken: token }
    );
    return response.data.item;
  }

  public async listModerationOutfits(
    token?: string,
    status: "pending" | "approved" | "rejected" = "pending"
  ): Promise<OutfitSummaryDto[]> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ outfits: OutfitSummaryDto[]; totalCount: number }>
    >(`/v1/admin/outfits?status=${encodeURIComponent(status)}`, {
      bearerToken: token,
    });
    return response.data.outfits;
  }

  public async reviewOutfit(
    id: number,
    decision: "approved" | "rejected",
    token?: string
  ): Promise<OutfitSummaryDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ outfit: OutfitSummaryDto }>
    >(
      `/v1/admin/outfits/${id}/review`,
      { decision },
      { bearerToken: token }
    );
    return response.data.outfit;
  }

  public async updateAdminStoreItem(
    id: number,
    payload: Record<string, unknown>,
    token?: string
  ): Promise<StoreItemDto> {
    const response = await this.httpClient.patch<
      ApiEnvelopeDto<{ item: StoreItemDto }>
    >(`/v1/admin/fashion/items/${id}`, payload, { bearerToken: token });
    return response.data.item;
  }

  public async deleteAdminStoreItem(id: number, token?: string): Promise<void> {
    await this.httpClient.delete(`/v1/admin/fashion/items/${id}`, {
      bearerToken: token,
    });
  }

  public async updateAdminOutfit(
    id: number,
    payload: Record<string, unknown>,
    token?: string
  ): Promise<OutfitDetailDto> {
    const response = await this.httpClient.patch<
      ApiEnvelopeDto<{ outfit: OutfitDetailDto }>
    >(`/v1/admin/outfits/${id}`, payload, { bearerToken: token });
    return response.data.outfit;
  }

  public async deleteAdminOutfit(id: number, token?: string): Promise<void> {
    await this.httpClient.delete(`/v1/admin/outfits/${id}`, {
      bearerToken: token,
    });
  }
}
