import type { ApiEnvelopeDto } from "@/types/config";
import { HttpClient } from "./HttpClient";

export interface AdminOverviewDto {
  uptimeSeconds: number;
  memoryRssMb: number;
  postgres: { ok: boolean; latencyMs: number; error?: string };
  redis: {
    ok: boolean;
    latencyMs: number;
    circuitOpen: boolean;
    error?: string;
  };
  counts: {
    usersCount: number;
    activeSessionsCount: number;
    publishedPinsCount: number;
    pendingSubmissionsCount: number;
    openErrorsCount: number;
    tipsCount: number;
    analyticsEvents24h: number;
  };
}

export interface AdminRedisInspectorDto {
  stats: {
    connected: boolean;
    circuitOpen: boolean;
    latencyMs: number;
    version: string;
    uptimeSeconds: number;
    usedMemoryHuman: string;
    usedMemoryPeakHuman: string;
    connectedClients: number;
    totalKeys: number;
    keyspaceHits: number;
    keyspaceMisses: number;
    hitRatePercent: number;
  };
  keys: Array<{ key: string; ttlSeconds: number; type: string }>;
}

export interface AdminDatabaseDto {
  databaseName: string;
  databaseSizeBytes: number;
  databaseSizePretty: string;
  postgresVersion: string;
  activeConnections: number;
  idleConnections: number;
  pool: {
    totalCount: number;
    idleCount: number;
    waitingCount: number;
  };
  tables: Array<{
    tableName: string;
    liveRows: number;
    deadRows: number;
    totalBytes: number;
    totalPretty: string;
  }>;
}

export interface AdminErrorLogDto {
  id: number;
  incidentId: string;
  userId: number | null;
  username: string | null;
  message: string;
  code: string;
  statusCode: number;
  errorTrace: string | null;
  contextData: Record<string, unknown> | null;
  timestamp: number;
  status: string;
}

export interface AdminUserDto {
  id: number;
  username: string;
  displayName: string | null;
  email: string;
  status: string;
  plan: string;
  roleCode: string;
  roleNamePt: string;
  roleColorHex: string;
  lastIp: string;
  lastLogin: number | null;
  registeredAt: number;
}

export class AdminApiService {
  private readonly httpClient: HttpClient;

  constructor(httpClient: HttpClient = new HttpClient()) {
    this.httpClient = httpClient;
  }

  public async getOverview(token: string): Promise<AdminOverviewDto> {
    const res = await this.httpClient.get<ApiEnvelopeDto<AdminOverviewDto>>(
      "/v1/admin/overview",
      { bearerToken: token }
    );
    return res.data;
  }

  public async getRedis(
    token: string,
    pattern?: string
  ): Promise<AdminRedisInspectorDto> {
    const qs = pattern ? `?pattern=${encodeURIComponent(pattern)}` : "";
    const res = await this.httpClient.get<
      ApiEnvelopeDto<AdminRedisInspectorDto>
    >(`/v1/admin/redis${qs}`, { bearerToken: token });
    return res.data;
  }

  public async deleteRedisKey(token: string, key: string): Promise<void> {
    await this.httpClient.request("/v1/admin/redis/key", {
      method: "DELETE",
      body: { key },
      bearerToken: token,
    });
  }

  public async flushRedisPrefix(
    token: string,
    prefix: string
  ): Promise<{ deletedCount: number }> {
    const res = await this.httpClient.post<
      ApiEnvelopeDto<{ deletedCount: number }>
    >("/v1/admin/redis/flush-prefix", { prefix }, { bearerToken: token });
    return res.data;
  }

  public async getDatabase(token: string): Promise<AdminDatabaseDto> {
    const res = await this.httpClient.get<ApiEnvelopeDto<AdminDatabaseDto>>(
      "/v1/admin/database",
      { bearerToken: token }
    );
    return res.data;
  }

  public async listErrors(
    token: string,
    status?: string
  ): Promise<AdminErrorLogDto[]> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{ errors: AdminErrorLogDto[] }>
    >(`/v1/admin/errors${qs}`, { bearerToken: token });
    return res.data.errors;
  }

  public async resolveError(token: string, id: number): Promise<void> {
    await this.httpClient.patch(`/v1/admin/errors/${id}/resolve`, {}, {
      bearerToken: token,
    });
  }

  public async listUsers(token: string, q?: string): Promise<AdminUserDto[]> {
    const qs = q ? `?q=${encodeURIComponent(q)}` : "";
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{ users: AdminUserDto[] }>
    >(`/v1/admin/users${qs}`, { bearerToken: token });
    return res.data.users;
  }

  public async listRoles(
    token: string
  ): Promise<Array<{ code: string; namePt: string; weight: number }>> {
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{
        roles: Array<{ code: string; namePt: string; weight: number }>;
      }>
    >("/v1/admin/roles", { bearerToken: token });
    return res.data.roles;
  }

  public async assignRole(
    token: string,
    userId: number,
    roleCode: string
  ): Promise<void> {
    await this.httpClient.post(
      `/v1/admin/users/${userId}/roles`,
      { roleCode, makePrimary: true },
      { bearerToken: token }
    );
  }
}
