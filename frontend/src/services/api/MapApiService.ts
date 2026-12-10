import type {
  ApiEnvelopeDto,
  CheatCodeDto,
  NeighborhoodGeoJsonCollectionDto,
  OptimizedRouteResponseDto,
  PaginationMetaDto,
  PinDetailDto,
  PinFeatureCollectionDto,
  PinRarityMapDto,
  PinSubmissionDto,
  PinTipDto,
  PinVideoDto,
  PublicUserProfileDto,
} from "@/types/config";
import { HttpClient } from "./HttpClient";

export interface CatalogSummaryDto {
  totalPins: number;
  pinsHash: string;
  categories: Array<{
    slug: string;
    namePt: string;
    count: number;
  }>;
  regions: Array<{
    slug: string;
    namePt: string;
    count: number;
  }>;
}

/**
 * POO REST API service for public map pins, route optimization, cheats,
 * community video guides, tips, voting, and moderation.
 */
export class MapApiService {
  private readonly httpClient: HttpClient;

  constructor(httpClient: HttpClient = new HttpClient()) {
    this.httpClient = httpClient;
  }

  public async getCatalogSummary(): Promise<CatalogSummaryDto> {
    const response = await this.httpClient.get<ApiEnvelopeDto<CatalogSummaryDto>>(
      "/v1/public/catalog/summary"
    );
    return response.data;
  }

  public async getPins(filters?: {
    category?: string;
    region?: string;
    neighborhood?: string;
    trackable?: boolean;
    q?: string;
    bbox?: string;
    page?: number;
    limit?: number;
  }): Promise<PinFeatureCollectionDto> {
    const params = new URLSearchParams();
    if (filters?.category) params.set("category", filters.category);
    if (filters?.region) params.set("region", filters.region);
    if (filters?.neighborhood) params.set("neighborhood", filters.neighborhood);
    if (filters?.trackable !== undefined) {
      params.set("trackable", String(filters.trackable));
    }
    if (filters?.q) params.set("q", filters.q);
    if (filters?.bbox) params.set("bbox", filters.bbox);
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));
    const qs = params.toString();
    const path = qs ? `/v1/public/pins?${qs}` : "/v1/public/pins";

    const response =
      await this.httpClient.get<ApiEnvelopeDto<PinFeatureCollectionDto>>(path);
    return response.data;
  }

  public async getPinDetail(slug: string): Promise<PinDetailDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ pin: PinDetailDto }>
    >(
      `/v1/public/pins/${encodeURIComponent(slug)}`,
      typeof window === "undefined" ? { cache: "no-store" } : undefined
    );
    return response.data.pin;
  }

  public async updatePinMedia(
    slug: string,
    payload: {
      gamePhotoUrl?: string | null;
      realPhotoUrl?: string | null;
      screenshotUrl?: string | null;
    },
    token?: string
  ): Promise<PinDetailDto> {
    const response = await this.httpClient.patch<
      ApiEnvelopeDto<{ pin: PinDetailDto }>
    >(`/v1/pins/${encodeURIComponent(slug)}/media`, payload, {
      bearerToken: token,
    });
    return response.data.pin;
  }

  public async optimizeRoute(payload: {
    startX?: number;
    startY?: number;
    categorySlug?: string;
    regionSlug?: string;
    excludePinIds?: number[];
    maxStops?: number;
  }): Promise<OptimizedRouteResponseDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<OptimizedRouteResponseDto>
    >("/v1/public/routes/optimize", payload);
    return response.data;
  }

  public async planStreetRoute(payload: {
    pinIds?: number[];
    startX?: number;
    startY?: number;
    categorySlug?: string;
    regionSlug?: string;
    excludePinIds?: number[];
    maxStops?: number;
    optimizeOrder?: boolean;
    corridorRadius?: number;
  }): Promise<OptimizedRouteResponseDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<OptimizedRouteResponseDto>
    >("/v1/public/routes/plan", payload);
    return response.data;
  }

  public async submitVideoGuide(
    slug: string,
    payload: {
      url: string;
      titlePt: string;
      creatorName: string;
      creatorChannelUrl?: string | null;
      startSeconds?: number;
    },
    token?: string
  ): Promise<{
    video: PinVideoDto;
    submissionId: number;
    status: "approved" | "pending";
    message: string;
  }> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{
        video: PinVideoDto;
        submissionId: number;
        status: "approved" | "pending";
      }>
    >(`/v1/pins/${encodeURIComponent(slug)}/videos`, payload, {
      bearerToken: token,
    });
    return {
      ...response.data,
      message: response.message,
    };
  }

  public async updateVideo(
    videoId: number,
    payload: {
      url?: string;
      titlePt?: string;
      creatorName?: string;
      creatorChannelUrl?: string | null;
      startSeconds?: number;
    },
    token?: string
  ): Promise<PinVideoDto> {
    const response = await this.httpClient.patch<
      ApiEnvelopeDto<{ video: PinVideoDto }>
    >(`/v1/videos/${videoId}`, payload, { bearerToken: token });
    return response.data.video;
  }

  public async deleteVideo(videoId: number, token?: string): Promise<void> {
    await this.httpClient.delete(`/v1/videos/${videoId}`, {
      bearerToken: token,
    });
  }

  public async voteVideo(
    videoId: number,
    token?: string
  ): Promise<{ videoId: number; votesCount: number }> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ videoId: number; votesCount: number }>
    >(`/v1/videos/${videoId}/vote`, {}, { bearerToken: token });
    return response.data;
  }

  public async unvoteVideo(
    videoId: number,
    token?: string
  ): Promise<{ videoId: number; votesCount: number }> {
    const response = await this.httpClient.delete<
      ApiEnvelopeDto<{ videoId: number; votesCount: number }>
    >(`/v1/videos/${videoId}/vote`, { bearerToken: token });
    return response.data;
  }

  public async listCheats(filters?: {
    category?: string;
    q?: string;
    page?: number;
    limit?: number;
  }): Promise<CheatCodeDto[]> {
    const params = new URLSearchParams();
    if (filters?.category) params.set("category", filters.category);
    if (filters?.q) params.set("q", filters.q);
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));
    const qs = params.toString();
    const path = qs ? `/v1/public/cheats?${qs}` : "/v1/public/cheats";
    const response =
      await this.httpClient.get<ApiEnvelopeDto<{ cheats: CheatCodeDto[] }>>(
        path
      );
    return response.data.cheats;
  }

  public async listSubmissions(
    token?: string,
    status?: string
  ): Promise<PinSubmissionDto[]> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ submissions: PinSubmissionDto[] }>
    >(`/v1/admin/submissions${qs}`, { bearerToken: token });
    return response.data.submissions;
  }

  public async listSubmissionsPaged(
    token?: string,
    options?: { status?: string; page?: number; limit?: number }
  ): Promise<{
    submissions: PinSubmissionDto[];
    totalCount: number;
    pagination: PaginationMetaDto;
  }> {
    const params = new URLSearchParams();
    if (options?.status) params.set("status", options.status);
    params.set("page", String(options?.page ?? 1));
    params.set("limit", String(options?.limit ?? 20));
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{
        submissions: PinSubmissionDto[];
        totalCount: number;
        pagination: PaginationMetaDto;
      }>
    >(`/v1/admin/submissions?${params.toString()}`, { bearerToken: token });
    return response.data;
  }

  public async getSubmissionById(
    submissionId: number,
    token?: string
  ): Promise<PinSubmissionDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ submission: PinSubmissionDto }>
    >(`/v1/admin/submissions/${submissionId}`, { bearerToken: token });
    return response.data.submission;
  }

  public async updateSubmissionAdmin(
    submissionId: number,
    payload: {
      payload?: Record<string, unknown>;
      moderatorNotes?: string | null;
    },
    token?: string
  ): Promise<PinSubmissionDto> {
    const response = await this.httpClient.patch<
      ApiEnvelopeDto<{ submission: PinSubmissionDto }>
    >(`/v1/admin/submissions/${submissionId}`, payload, {
      bearerToken: token,
    });
    return response.data.submission;
  }

  public async deleteSubmissionAdmin(
    submissionId: number,
    token?: string
  ): Promise<void> {
    await this.httpClient.delete(`/v1/admin/submissions/${submissionId}`, {
      bearerToken: token,
    });
  }

  public async listMySubmissions(token?: string): Promise<PinSubmissionDto[]> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ submissions: PinSubmissionDto[] }>
    >("/v1/me/submissions", { bearerToken: token });
    return response.data.submissions;
  }

  public async cancelMySubmission(
    submissionId: number,
    token?: string
  ): Promise<void> {
    await this.httpClient.delete(`/v1/me/submissions/${submissionId}`, {
      bearerToken: token,
    });
  }

  public async reviewSubmission(
    submissionId: number,
    payload: { decision: "approved" | "rejected"; moderatorNotes?: string },
    token?: string
  ): Promise<PinSubmissionDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ submission: PinSubmissionDto }>
    >(`/v1/admin/submissions/${submissionId}/review`, payload, {
      bearerToken: token,
    });
    return response.data.submission;
  }

  public async submitPinPhoto(
    slug: string,
    payload: { kind: "game" | "real"; photoUrl: string },
    token?: string
  ): Promise<{
    submissionId: number;
    status: "approved" | "pending";
    kind: "game" | "real";
    photoUrl: string;
    message: string;
  }> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{
        submissionId: number;
        status: "approved" | "pending";
        kind: "game" | "real";
        photoUrl: string;
      }>
    >(`/v1/pins/${encodeURIComponent(slug)}/photos`, payload, {
      bearerToken: token,
    });
    return {
      ...response.data,
      message: response.message,
    };
  }

  public async submitNewPin(
    payload: {
      titlePt: string;
      categorySlug: string;
      regionSlug?: string | null;
      descriptionPt?: string | null;
      x: number;
      y: number;
    },
    token?: string
  ): Promise<{
    submissionId: number;
    status: "pending" | "published";
    pinId?: number;
    pinSlug?: string;
    possibleDuplicates?: Array<{
      id: number;
      slug: string;
      titlePt: string;
      categorySlug: string;
      x: number;
      y: number;
      distance: number;
    }>;
  }> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{
        submissionId: number;
        status: "pending" | "published";
        pinId?: number;
        pinSlug?: string;
        possibleDuplicates?: Array<{
          id: number;
          slug: string;
          titlePt: string;
          categorySlug: string;
          x: number;
          y: number;
          distance: number;
        }>;
      }>
    >("/v1/pins/submissions", payload, { bearerToken: token });
    return response.data;
  }

  public async getPublicUserProfile(
    username: string
  ): Promise<PublicUserProfileDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ profile: PublicUserProfileDto }>
    >(`/v1/public/users/${encodeURIComponent(username)}`);
    return response.data.profile;
  }

  public async listPinTips(slug: string): Promise<PinTipDto[]> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ tips: PinTipDto[] }>
    >(`/v1/public/pins/${encodeURIComponent(slug)}/tips`);
    return response.data.tips;
  }

  public async submitPinTip(
    slug: string,
    content: string,
    token?: string
  ): Promise<PinTipDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ tip: PinTipDto }>
    >(
      `/v1/pins/${encodeURIComponent(slug)}/tips`,
      { content },
      { bearerToken: token }
    );
    return response.data.tip;
  }

  public async updatePinTip(
    tipId: number,
    content: string,
    token?: string
  ): Promise<PinTipDto> {
    const response = await this.httpClient.patch<
      ApiEnvelopeDto<{ tip: PinTipDto }>
    >(`/v1/tips/${tipId}`, { content }, { bearerToken: token });
    return response.data.tip;
  }

  public async deletePinTip(tipId: number, token?: string): Promise<void> {
    await this.httpClient.delete(`/v1/tips/${tipId}`, { bearerToken: token });
  }

  public async votePinTip(
    tipId: number,
    token?: string
  ): Promise<{ tipId: number; votesCount: number }> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ tipId: number; votesCount: number }>
    >(`/v1/tips/${tipId}/vote`, {}, { bearerToken: token });
    return response.data;
  }

  public async unvotePinTip(
    tipId: number,
    token?: string
  ): Promise<{ tipId: number; votesCount: number }> {
    const response = await this.httpClient.delete<
      ApiEnvelopeDto<{ tipId: number; votesCount: number }>
    >(`/v1/tips/${tipId}/vote`, { bearerToken: token });
    return response.data;
  }

  public async getNeighborhoods(): Promise<NeighborhoodGeoJsonCollectionDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<NeighborhoodGeoJsonCollectionDto>
    >("/v1/public/neighborhoods");
    return response.data;
  }

  public async getNeighborhoodPins(
    slug: string
  ): Promise<PinFeatureCollectionDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<PinFeatureCollectionDto>
    >(`/v1/public/neighborhoods/${encodeURIComponent(slug)}/pins`);
    return response.data;
  }

  public async getPinRarityMap(): Promise<PinRarityMapDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<PinRarityMapDto>
    >("/v1/public/pins/rarity");
    return response.data;
  }
}
