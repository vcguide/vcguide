import type {
  GarageEntryDto,
  SubmitVehiclePayload,
  VehicleDto,
  VehiclesMetaDto,
} from "@/types/catalog";
import type { ApiEnvelopeDto, PaginationMetaDto } from "@/types/config";
import { HttpClient } from "./HttpClient";

/**
 * POO REST API service for Leonida vehicles, spawn pins, WAiNK / Key Cloner metadata,
 * and authenticated personal garage tracking.
 */
export class VehicleApiService {
  private readonly httpClient: HttpClient;

  constructor(httpClient: HttpClient = new HttpClient()) {
    this.httpClient = httpClient;
  }

  public async getConfig(): Promise<VehiclesMetaDto> {
    const response = await this.httpClient.get<ApiEnvelopeDto<VehiclesMetaDto>>(
      "/v1/public/vehicles/config"
    );
    return response.data;
  }

  public async listVehicles(filters?: {
    vehicleClass?: string;
    method?: string;
    keyCloner?: boolean;
    waink?: boolean;
    q?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    vehicles: VehicleDto[];
    totalCount: number;
    pagination: PaginationMetaDto;
  }> {
    const params = new URLSearchParams();
    if (filters?.vehicleClass) params.set("vehicleClass", filters.vehicleClass);
    if (filters?.method) params.set("method", filters.method);
    if (filters?.keyCloner !== undefined) {
      params.set("keyCloner", String(filters.keyCloner));
    }
    if (filters?.waink !== undefined) {
      params.set("waink", String(filters.waink));
    }
    if (filters?.q) params.set("q", filters.q);
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));
    const qs = params.toString();
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{
        vehicles: VehicleDto[];
        totalCount: number;
        pagination: PaginationMetaDto;
      }>
    >(qs ? `/v1/public/vehicles?${qs}` : "/v1/public/vehicles");
    return response.data;
  }

  public async getVehicleBySlug(slug: string): Promise<VehicleDto> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ vehicle: VehicleDto }>
    >(`/v1/public/vehicles/${encodeURIComponent(slug)}`);
    return response.data.vehicle;
  }

  public async listVehiclesByPin(pinSlug: string): Promise<VehicleDto[]> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{
        pinSlug: string;
        vehicles: VehicleDto[];
        totalCount: number;
      }>
    >(`/v1/public/vehicles/by-pin/${encodeURIComponent(pinSlug)}`);
    return response.data.vehicles;
  }

  public async listGarage(token?: string): Promise<{
    entries: GarageEntryDto[];
    vehicleIds: number[];
    totalCount: number;
    garageVehicles?: VehicleDto[];
    likedVehicles?: VehicleDto[];
    likedVehicleIds?: number[];
    likedVehicleSlugs?: string[];
  }> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{
        entries: GarageEntryDto[];
        vehicleIds: number[];
        totalCount: number;
        garageVehicles?: VehicleDto[];
        likedVehicles?: VehicleDto[];
        likedVehicleIds?: number[];
        likedVehicleSlugs?: string[];
      }>
    >("/v1/me/garage", { bearerToken: token });
    return response.data;
  }

  public async toggleVote(
    slug: string,
    token?: string
  ): Promise<{
    vehicleId: number;
    slug: string;
    voted: boolean;
    votesCount: number;
  }> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{
        vehicleId: number;
        slug: string;
        voted: boolean;
        votesCount: number;
      }>
    >(`/v1/vehicles/${encodeURIComponent(slug)}/vote`, undefined, {
      bearerToken: token,
    });
    return response.data;
  }

  public async addToGarage(
    vehicleId: number,
    token?: string,
    nickname?: string | null
  ): Promise<GarageEntryDto> {
    const response = await this.httpClient.put<
      ApiEnvelopeDto<{ entry: GarageEntryDto }>
    >(
      `/v1/garage/${vehicleId}`,
      nickname ? { nickname } : {},
      { bearerToken: token }
    );
    return response.data.entry;
  }

  public async removeFromGarage(
    vehicleId: number,
    token?: string
  ): Promise<void> {
    await this.httpClient.delete(`/v1/garage/${vehicleId}`, {
      bearerToken: token,
    });
  }

  public async submitVehicle(
    payload: SubmitVehiclePayload,
    token?: string
  ): Promise<VehicleDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ vehicle: VehicleDto }>
    >("/v1/vehicles", payload, { bearerToken: token });
    return response.data.vehicle;
  }

  public async listModerationVehicles(
    token?: string,
    status: "pending" | "approved" | "rejected" = "pending"
  ): Promise<VehicleDto[]> {
    const response = await this.httpClient.get<
      ApiEnvelopeDto<{ vehicles: VehicleDto[]; totalCount: number }>
    >(`/v1/admin/vehicles?status=${encodeURIComponent(status)}`, {
      bearerToken: token,
    });
    return response.data.vehicles;
  }

  public async reviewVehicle(
    id: number,
    decision: "approved" | "rejected",
    token?: string
  ): Promise<VehicleDto> {
    const response = await this.httpClient.post<
      ApiEnvelopeDto<{ vehicle: VehicleDto }>
    >(
      `/v1/admin/vehicles/${id}/review`,
      { decision },
      { bearerToken: token }
    );
    return response.data.vehicle;
  }

  public async updateAdminVehicle(
    id: number,
    payload: Record<string, unknown>,
    token?: string
  ): Promise<VehicleDto> {
    const response = await this.httpClient.patch<
      ApiEnvelopeDto<{ vehicle: VehicleDto }>
    >(`/v1/admin/vehicles/${id}`, payload, { bearerToken: token });
    return response.data.vehicle;
  }

  public async deleteAdminVehicle(id: number, token?: string): Promise<void> {
    await this.httpClient.delete(`/v1/admin/vehicles/${id}`, {
      bearerToken: token,
    });
  }
}
