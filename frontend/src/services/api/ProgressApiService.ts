import type {
  ApiEnvelopeDto,
  ProgressCatalogDto,
  ProgressEntryInputDto,
  SaveSlotDto,
  SharedProgressDto,
  UserProgressBundleDto,
} from "@/types/config";
import { HttpClient } from "./HttpClient";

/**
 * POO REST API service for 100% completion tracking, collectibles,
 * vehicle collections, wildlife, trophies, challenges, and multi-save slots.
 */
export class ProgressApiService {
  private readonly httpClient: HttpClient;

  constructor(httpClient: HttpClient = new HttpClient()) {
    this.httpClient = httpClient;
  }

  public async getCatalog(): Promise<ProgressCatalogDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<ProgressCatalogDto>
    >("/v1/public/progress/catalog");
    return response.data;
  }

  public async getSharedProgress(shareSlug: string): Promise<SharedProgressDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<SharedProgressDto>
    >(`/v1/public/saves/shared/${encodeURIComponent(shareSlug)}`, {
      cache: "no-store",
    });
    return response.data;
  }

  public async listSaveSlots(token?: string): Promise<SaveSlotDto[]> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ saveSlots: SaveSlotDto[] }>
    >("/v1/saves", { bearerToken: token });
    return response.data.saveSlots;
  }

  public async createSaveSlot(
    payload: { name: string; isPublic?: boolean },
    token?: string
  ): Promise<SaveSlotDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ saveSlot: SaveSlotDto }>
    >("/v1/saves", payload, { bearerToken: token });
    return response.data.saveSlot;
  }

  public async updateSaveSlot(
    slotId: number,
    payload: { name?: string; isDefault?: boolean; isPublic?: boolean },
    token?: string
  ): Promise<SaveSlotDto> {
    const response = await this.httpClient.patch<
      ApiEnvelopeDto<{ saveSlot: SaveSlotDto }>
    >(`/v1/saves/${slotId}`, payload, { bearerToken: token });
    return response.data.saveSlot;
  }

  public async deleteSaveSlot(slotId: number, token?: string): Promise<void> {
    await this.httpClient.delete(`/v1/saves/${slotId}`, {
      bearerToken: token,
    });
  }

  public async getUserProgress(
    token?: string,
    saveSlotId?: number
  ): Promise<UserProgressBundleDto> {
    const qs = saveSlotId ? `?saveSlotId=${saveSlotId}` : "";
    const response = await this.httpClient.get<
      ApiEnvelopeDto<UserProgressBundleDto>
    >(`/v1/progress/me${qs}`, { bearerToken: token });
    return response.data;
  }

  public async upsertEntry(
    payload: ProgressEntryInputDto & { saveSlotId?: number },
    token?: string
  ): Promise<UserProgressBundleDto> {
    const response = await this.httpClient.put<
      ApiEnvelopeDto<UserProgressBundleDto>
    >("/v1/progress/entry", payload, { bearerToken: token });
    return response.data;
  }

  public async syncProgress(
    payload: { saveSlotId?: number; entries: ProgressEntryInputDto[] },
    token?: string
  ): Promise<UserProgressBundleDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<UserProgressBundleDto>
    >("/v1/progress/sync", payload, { bearerToken: token });
    return response.data;
  }
}
