import type { PublicConfigSnapshotDto } from "@/types/config";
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
}
