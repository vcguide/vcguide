import type {
  EasterEggGuideDetailDto,
  EasterEggGuideSummaryDto,
  EasterEggsMetaDto,
  EasterEggStepDto,
  GuideCompletionSummaryDto,
  SubmitEasterEggGuidePayload,
  SubmitEasterEggStepPayload,
  UserEasterEggStepProgressDto,
} from "@/types/catalog";
import type { ApiEnvelopeDto, PaginationMetaDto } from "@/types/config";
import { HttpClient } from "./HttpClient";

/**
 * POO REST API service for Easter Eggs, step-by-step discovery guides,
 * anti-spoiler metadata, and authenticated step checklist sync.
 */
export class EasterEggApiService {
  private readonly httpClient: HttpClient;

  constructor(httpClient: HttpClient = new HttpClient()) {
    this.httpClient = httpClient;
  }

  public async getConfig(): Promise<EasterEggsMetaDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<EasterEggsMetaDto>
    >("/v1/public/easter-eggs/config");
    return response.data;
  }

  public async listGuides(filters?: {
    category?: string;
    difficulty?: string;
    q?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    guides: EasterEggGuideSummaryDto[];
    totalCount: number;
    pagination: PaginationMetaDto;
  }> {
    const params = new URLSearchParams();
    if (filters?.category) params.set("category", filters.category);
    if (filters?.difficulty) params.set("difficulty", filters.difficulty);
    if (filters?.q) params.set("q", filters.q);
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));
    const qs = params.toString();
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{
        guides: EasterEggGuideSummaryDto[];
        totalCount: number;
        pagination: PaginationMetaDto;
      }>
    >(qs ? `/v1/public/easter-eggs?${qs}` : "/v1/public/easter-eggs");
    return response.data;
  }

  public async getGuideBySlug(slug: string): Promise<EasterEggGuideDetailDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ guide: EasterEggGuideDetailDto }>
    >(`/v1/public/easter-eggs/${encodeURIComponent(slug)}`);
    return response.data.guide;
  }

  public async getGuideByPin(pinSlug: string): Promise<EasterEggGuideDetailDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ guide: EasterEggGuideDetailDto }>
    >(`/v1/public/easter-eggs/by-pin/${encodeURIComponent(pinSlug)}`);
    return response.data.guide;
  }

  public async listMyProgress(token?: string): Promise<{
    entries: UserEasterEggStepProgressDto[];
    completedStepIds: number[];
    totalCount: number;
    likedGuides?: EasterEggGuideSummaryDto[];
    likedGuideIds?: number[];
    likedGuideSlugs?: string[];
  }> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{
        entries: UserEasterEggStepProgressDto[];
        completedStepIds: number[];
        totalCount: number;
        likedGuides?: EasterEggGuideSummaryDto[];
        likedGuideIds?: number[];
        likedGuideSlugs?: string[];
      }>
    >("/v1/me/easter-eggs", { bearerToken: token });
    return response.data;
  }

  public async toggleVote(
    slug: string,
    token?: string
  ): Promise<{
    guideId: number;
    slug: string;
    voted: boolean;
    votesCount: number;
  }> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{
        guideId: number;
        slug: string;
        voted: boolean;
        votesCount: number;
      }>
    >(`/v1/easter-eggs/${encodeURIComponent(slug)}/vote`, undefined, {
      bearerToken: token,
    });
    return response.data;
  }

  public async markStepCompleted(
    guideId: number,
    stepId: number,
    token?: string
  ): Promise<{
    progress: UserEasterEggStepProgressDto;
    summary: GuideCompletionSummaryDto;
  }> {
    const response = await this.httpClient.put<
      ApiEnvelopeDto<{
        progress: UserEasterEggStepProgressDto;
        summary: GuideCompletionSummaryDto;
      }>
    >(`/v1/easter-eggs/${guideId}/steps/${stepId}`, undefined, {
      bearerToken: token,
    });
    return response.data;
  }

  public async unmarkStepCompleted(
    guideId: number,
    stepId: number,
    token?: string
  ): Promise<{
    guideId: number;
    stepId: number;
    summary: GuideCompletionSummaryDto;
  }> {
    const response = await this.httpClient.delete<
      ApiEnvelopeDto<{
        guideId: number;
        stepId: number;
        summary: GuideCompletionSummaryDto;
      }>
    >(`/v1/easter-eggs/${guideId}/steps/${stepId}`, {
      bearerToken: token,
    });
    return response.data;
  }

  public async submitStep(
    guideId: number,
    payload: SubmitEasterEggStepPayload,
    token?: string
  ): Promise<EasterEggStepDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ step: EasterEggStepDto }>
    >(`/v1/easter-eggs/${guideId}/steps`, payload, { bearerToken: token });
    return response.data.step;
  }

  public async submitGuide(
    payload: SubmitEasterEggGuidePayload,
    token?: string
  ): Promise<EasterEggGuideDetailDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ guide: EasterEggGuideDetailDto }>
    >("/v1/easter-eggs", payload, { bearerToken: token });
    return response.data.guide;
  }

  public async listModerationGuides(
    token?: string,
    status: "pending" | "approved" | "rejected" = "pending"
  ): Promise<EasterEggGuideSummaryDto[]> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ guides: EasterEggGuideSummaryDto[]; totalCount: number }>
    >(`/v1/admin/easter-eggs?status=${encodeURIComponent(status)}`, {
      bearerToken: token,
    });
    return response.data.guides;
  }

  public async reviewGuide(
    id: number,
    decision: "approved" | "rejected",
    token?: string
  ): Promise<EasterEggGuideSummaryDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ guide: EasterEggGuideSummaryDto }>
    >(
      `/v1/admin/easter-eggs/${id}/review`,
      { decision },
      { bearerToken: token }
    );
    return response.data.guide;
  }

  public async updateAdminGuide(
    id: number,
    payload: Record<string, unknown>,
    token?: string
  ): Promise<EasterEggGuideDetailDto> {
    const response = await this.httpClient.patch<
      ApiEnvelopeDto<{ guide: EasterEggGuideDetailDto }>
    >(`/v1/admin/easter-eggs/${id}`, payload, { bearerToken: token });
    return response.data.guide;
  }

  public async deleteAdminGuide(id: number, token?: string): Promise<void> {
    await this.httpClient.delete(`/v1/admin/easter-eggs/${id}`, {
      bearerToken: token,
    });
  }
}
