import type {
  ApiEnvelopeDto,
  ChecklistPayloadDto,
  ChecklistSyncResponseDto,
} from "@/types/config";
import { HttpClient } from "./HttpClient";

export type CloudSyncMode = "merge" | "replace_cloud" | "cloud_only";

/**
 * POO REST API service synchronizing authenticated checklist state
 * with PostgreSQL (`user_checklists`) and Redis (`gta6maps:user:*`).
 */
export class ChecklistApiService {
  private readonly httpClient: HttpClient;

  constructor(httpClient: HttpClient = new HttpClient()) {
    this.httpClient = httpClient;
  }

  public async getChecklist(bearerToken?: string): Promise<ChecklistPayloadDto> {
    const res = await this.httpClient.get<ApiEnvelopeDto<ChecklistPayloadDto>>(
      "/v1/checklist",
      { bearerToken }
    );
    return res.data;
  }

  public async syncChecklist(
    bearerToken: string | undefined,
    localPinIds: number[],
    mode: CloudSyncMode
  ): Promise<ChecklistSyncResponseDto> {
    const res =
      await this.httpClient.post<ApiEnvelopeDto<ChecklistSyncResponseDto>>(
        "/v1/checklist/sync",
        { localPinIds, mode },
        { bearerToken }
      );
    return res.data;
  }

  public async markPinFound(
    bearerToken: string | undefined,
    pinId: number
  ): Promise<ChecklistPayloadDto> {
    const res = await this.httpClient.put<ApiEnvelopeDto<ChecklistPayloadDto>>(
      `/v1/checklist/${pinId}`,
      undefined,
      { bearerToken }
    );
    return res.data;
  }

  public async unmarkPinFound(
    bearerToken: string | undefined,
    pinId: number
  ): Promise<ChecklistPayloadDto> {
    const res =
      await this.httpClient.delete<ApiEnvelopeDto<ChecklistPayloadDto>>(
        `/v1/checklist/${pinId}`,
        { bearerToken }
      );
    return res.data;
  }

  public async clearChecklist(
    bearerToken?: string
  ): Promise<ChecklistPayloadDto> {
    const res = await this.httpClient.delete<
      ApiEnvelopeDto<ChecklistPayloadDto>
    >("/v1/checklist", { bearerToken });
    return res.data;
  }
}
