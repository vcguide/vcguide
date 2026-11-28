import type {
  CategoryConfigItemDto,
  CheatCodeDto,
  PublicConfigSnapshotDto,
  RegionConfigItemDto,
  ApiEnvelopeDto,
} from "@/types/config";
import { HttpClient } from "./HttpClient";

export interface PublicStatusResponse {
  status: string;
  service: string;
  brand: string;
  version: string;
  locale: string;
  features: Record<string, boolean>;
  timestamp: number;
}

export interface TranslationDictionaryResponse {
  language: string;
  messages: Record<string, string>;
  timestamp: number;
}

/**
 * POO API service consuming `/v1/public/*` endpoints exposed by `gta6maps-backend`.
 */
export class PublicApiService {
  private readonly httpClient: HttpClient;

  constructor(httpClient: HttpClient = new HttpClient()) {
    this.httpClient = httpClient;
  }

  public getStatus(): Promise<PublicStatusResponse> {
    return this.httpClient.get<PublicStatusResponse>("/v1/public/status");
  }

  public getConfig(): Promise<PublicConfigSnapshotDto> {
    return this.httpClient.get<PublicConfigSnapshotDto>("/v1/public/config");
  }

  public getEnums(): Promise<Record<string, unknown>> {
    return this.httpClient.get<Record<string, unknown>>("/v1/public/enums");
  }

  public getAssets(): Promise<Record<string, unknown>> {
    return this.httpClient.get<Record<string, unknown>>("/v1/public/assets");
  }

  public async getCategories(): Promise<CategoryConfigItemDto[]> {
    const res = await this.httpClient.get<{
      categories: CategoryConfigItemDto[];
    }>("/v1/public/categories");
    return res.categories;
  }

  public async getRegions(): Promise<RegionConfigItemDto[]> {
    const res = await this.httpClient.get<{
      regions: RegionConfigItemDto[];
    }>("/v1/public/regions");
    return res.regions;
  }

  public async getCheatBySlug(slug: string): Promise<CheatCodeDto> {
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{ cheat: CheatCodeDto }>
    >(`/v1/public/cheats/${encodeURIComponent(slug)}`);
    return res.data.cheat;
  }

  public getTranslations(lang: string): Promise<TranslationDictionaryResponse> {
    return this.httpClient.get<TranslationDictionaryResponse>(
      `/v1/public/translations/${encodeURIComponent(lang)}`
    );
  }
}
