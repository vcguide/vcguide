import type {
  ApiEnvelopeDto,
  PinDetailDto,
  PinFeatureCollectionDto,
} from "@/types/config";
import { HttpClient } from "./HttpClient";

/**
 * POO REST API service for public map pins and details.
 */
export class MapApiService {
  private readonly httpClient: HttpClient;

  constructor(httpClient: HttpClient = new HttpClient()) {
    this.httpClient = httpClient;
  }

  public async getPins(filters?: {
    category?: string;
    region?: string;
    q?: string;
  }): Promise<PinFeatureCollectionDto> {
    const params = new URLSearchParams();
    if (filters?.category) params.set("category", filters.category);
    if (filters?.region) params.set("region", filters.region);
    if (filters?.q) params.set("q", filters.q);
    const qs = params.toString();
    const path = qs ? `/v1/public/pins?${qs}` : "/v1/public/pins";

    const response =
      await this.httpClient.get<ApiEnvelopeDto<PinFeatureCollectionDto>>(path);
    return response.data;
  }

  public async getPinDetail(slug: string): Promise<PinDetailDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ pin: PinDetailDto }>
    >(`/v1/public/pins/${encodeURIComponent(slug)}`);
    return response.data.pin;
  }

  public async updatePinMedia(
    slug: string,
    payload: {
      gamePhotoUrl?: string | null;
      realPhotoUrl?: string | null;
      screenshotUrl?: string | null;
    },
    token: string
  ): Promise<PinDetailDto> {
    const response = await this.httpClient.patch<
      ApiEnvelopeDto<{ pin: PinDetailDto }>
    >(`/v1/pins/${encodeURIComponent(slug)}/media`, payload, {
      bearerToken: token,
    });
    return response.data.pin;
  }
}
