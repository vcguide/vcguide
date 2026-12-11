import type {
  ApiEnvelopeDto,
  CheatCodeDto,
  PaginationMetaDto,
  PinDetailDto,
} from "@/types/config";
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
    onlineSessionsCount: number;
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

export interface AdminUserDetailDto extends AdminUserDto {
  firstLogin: number | null;
  firstIp: string;
  registeredIp: string;
  firstPlatform: string;
  lastPlatform: string;
  preferredLanguage: string;
  avatarUrl: string | null;
  stats: {
    activeSessionsCount: number;
    checklistCount: number;
    submissionsCount: number;
  };
}

export interface AdminRoleDto {
  id: number;
  code: string;
  namePt: string;
  nameEn: string | null;
  prefix: string;
  colorHex: string;
  weight: number;
  permissions: string[];
  isSystem: boolean;
  isDefault: boolean;
}

export interface RoleHistoryDto {
  id: number;
  userId: number;
  username: string | null;
  roleId: number;
  roleCode: string;
  roleNamePt: string;
  action: string;
  actorUserId: number | null;
  actorUsername: string | null;
  reason: string | null;
  createdAt: number;
}

export interface AdminPinDto {
  id: number;
  slug: string;
  titlePt: string;
  titleEn: string | null;
  descriptionPt: string | null;
  howToReachPt?: string | null;
  floridaRefPt?: string | null;
  screenshotUrl?: string | null;
  gamePhotoUrl?: string | null;
  realPhotoUrl?: string | null;
  categorySlug: string;
  categoryNamePt: string;
  regionSlug: string | null;
  regionNamePt: string | null;
  x: number;
  y: number;
  elevationHint: string;
  verified: boolean;
  status: string;
  createdAt: number;
  updatedAt: number;
}

export interface AdminAutomatedEmailTemplateDto {
  id: number;
  slug: string;
  name: string;
  description: string;
  subject: string;
  htmlBody: string;
  enabled: boolean;
  scheduleCron: string | null;
  lastTestSentAt: number | null;
  lastBroadcastAt: number | null;
  lastBroadcastCount: number;
  updatedByUserId: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface AdminAutomatedEmailVariableDto {
  token: string;
  label: string;
  example: string;
}

export interface AdminAutomatedEmailsBundleDto {
  templates: AdminAutomatedEmailTemplateDto[];
  totalRecipients: number;
  totalPublishedPins: number;
  testRecipient: string;
  mailConfigured: boolean;
  variables: AdminAutomatedEmailVariableDto[];
}

export interface AdminAutomatedEmailTestResultDto {
  sent: boolean;
  slug: string;
  to: string;
  subject: string;
  messageId?: string;
  sentAt: number;
}

export interface AdminAutomatedEmailBroadcastResultDto {
  slug: string;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  sentAt: number;
  failures: Array<{ username: string; error: string }>;
}

export class AdminApiService {
  private readonly httpClient: HttpClient;

  constructor(httpClient: HttpClient = new HttpClient()) {
    this.httpClient = httpClient;
  }

  public async getOverview(token?: string): Promise<AdminOverviewDto> {
    const res = await this.httpClient.get<ApiEnvelopeDto<AdminOverviewDto>>(
      "/v1/admin/overview",
      { bearerToken: token }
    );
    return res.data;
  }

  public async getRedis(
    token?: string,
    pattern?: string
  ): Promise<AdminRedisInspectorDto> {
    const qs = pattern ? `?pattern=${encodeURIComponent(pattern)}` : "";
    const res = await this.httpClient.get<
      ApiEnvelopeDto<AdminRedisInspectorDto>
    >(`/v1/admin/redis${qs}`, { bearerToken: token });
    return res.data;
  }

  public async deleteRedisKey(token: string | undefined, key: string): Promise<void> {
    await this.httpClient.delete(
      `/v1/admin/redis/key?key=${encodeURIComponent(key)}`,
      { bearerToken: token }
    );
  }

  public async flushRedisPrefix(
    token: string | undefined,
    prefix: string
  ): Promise<{ deletedCount: number }> {
    const res = await this.httpClient.post<
      ApiEnvelopeDto<{ deletedCount: number }>
    >("/v1/admin/redis/flush-prefix", { prefix }, { bearerToken: token });
    return res.data;
  }

  public async getDatabase(token?: string): Promise<AdminDatabaseDto> {
    const res = await this.httpClient.get<ApiEnvelopeDto<AdminDatabaseDto>>(
      "/v1/admin/database",
      { bearerToken: token }
    );
    return res.data;
  }

  public async listErrors(
    token?: string,
    status?: string
  ): Promise<AdminErrorLogDto[]> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{ errors: AdminErrorLogDto[] }>
    >(`/v1/admin/errors${qs}`, { bearerToken: token });
    return res.data.errors;
  }

  public async listErrorsPaged(
    token?: string,
    options?: { status?: string; page?: number; limit?: number }
  ): Promise<{
    errors: AdminErrorLogDto[];
    totalCount: number;
    pagination: PaginationMetaDto;
  }> {
    const params = new URLSearchParams();
    if (options?.status) params.set("status", options.status);
    params.set("page", String(options?.page ?? 1));
    params.set("limit", String(options?.limit ?? 20));
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{
        errors: AdminErrorLogDto[];
        totalCount: number;
        pagination: PaginationMetaDto;
      }>
    >(`/v1/admin/errors?${params.toString()}`, { bearerToken: token });
    return res.data;
  }

  public async resolveError(token: string | undefined, id: number): Promise<void> {
    await this.httpClient.patch(
      `/v1/admin/errors/${id}/resolve`,
      {},
      { bearerToken: token }
    );
  }

  public async updateErrorStatus(
    token: string | undefined,
    id: number,
    status: "OPEN" | "RESOLVED" | "IGNORED"
  ): Promise<void> {
    await this.httpClient.patch(
      `/v1/admin/errors/${id}/status`,
      { status },
      { bearerToken: token }
    );
  }

  public async listUsers(token?: string, q?: string): Promise<AdminUserDto[]> {
    const qs = q ? `?q=${encodeURIComponent(q)}` : "";
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{ users: AdminUserDto[] }>
    >(`/v1/admin/users${qs}`, { bearerToken: token });
    return res.data.users;
  }

  public async listUsersPaged(
    token?: string,
    options?: {
      q?: string;
      status?: string;
      plan?: string;
      page?: number;
      limit?: number;
    }
  ): Promise<{
    users: AdminUserDto[];
    totalCount: number;
    pagination: PaginationMetaDto;
  }> {
    const params = new URLSearchParams();
    if (options?.q) params.set("q", options.q);
    if (options?.status) params.set("status", options.status);
    if (options?.plan) params.set("plan", options.plan);
    params.set("page", String(options?.page ?? 1));
    params.set("limit", String(options?.limit ?? 20));
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{
        users: AdminUserDto[];
        totalCount: number;
        pagination: PaginationMetaDto;
      }>
    >(`/v1/admin/users?${params.toString()}`, { bearerToken: token });
    return res.data;
  }

  public async getUserDetail(
    token: string | undefined,
    userId: number
  ): Promise<AdminUserDetailDto> {
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{ user: AdminUserDetailDto }>
    >(`/v1/admin/users/${userId}`, { bearerToken: token });
    return res.data.user;
  }

  public async updateUserStatus(
    token: string | undefined,
    userId: number,
    status: "active" | "pending_verification" | "suspended" | "banned" | "deleted"
  ): Promise<void> {
    await this.httpClient.patch(
      `/v1/admin/users/${userId}/status`,
      { status },
      { bearerToken: token }
    );
  }

  public async updateUserPlan(
    token: string | undefined,
    userId: number,
    plan: "free" | "vip" | "administration"
  ): Promise<void> {
    await this.httpClient.patch(
      `/v1/admin/users/${userId}/plan`,
      { plan },
      { bearerToken: token }
    );
  }

  public async listRoles(token?: string): Promise<AdminRoleDto[]> {
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{ roles: AdminRoleDto[] }>
    >("/v1/admin/roles", { bearerToken: token });
    return res.data.roles;
  }

  public async createRole(
    token: string | undefined,
    payload: {
      code: string;
      namePt: string;
      nameEn?: string;
      prefix?: string;
      colorHex?: string;
      weight: number;
      permissions: string[];
    }
  ): Promise<AdminRoleDto> {
    const res = await this.httpClient.post<
      ApiEnvelopeDto<{ role: AdminRoleDto }>
    >("/v1/admin/roles", payload, { bearerToken: token });
    return res.data.role;
  }

  public async updateRole(
    token: string | undefined,
    id: number,
    payload: Partial<{
      namePt: string;
      nameEn: string | null;
      prefix: string;
      colorHex: string;
      weight: number;
      permissions: string[];
      isDefault: boolean;
    }>
  ): Promise<AdminRoleDto> {
    const res = await this.httpClient.patch<
      ApiEnvelopeDto<{ role: AdminRoleDto }>
    >(`/v1/admin/roles/${id}`, payload, { bearerToken: token });
    return res.data.role;
  }

  public async deleteRole(token: string | undefined, id: number): Promise<void> {
    await this.httpClient.delete(`/v1/admin/roles/${id}`, {
      bearerToken: token,
    });
  }

  public async assignRole(
    token: string | undefined,
    userId: number,
    roleCode: string
  ): Promise<void> {
    await this.httpClient.post(
      `/v1/admin/users/${userId}/roles`,
      { roleCode, makePrimary: true },
      { bearerToken: token }
    );
  }

  public async revokeUserRole(
    token: string | undefined,
    userId: number,
    roleCode: string
  ): Promise<void> {
    await this.httpClient.delete(
      `/v1/admin/users/${userId}/roles/${encodeURIComponent(roleCode)}`,
      { bearerToken: token }
    );
  }

  public async listRoleHistory(
    token?: string,
    options?: { userId?: number; page?: number; limit?: number }
  ): Promise<{
    history: RoleHistoryDto[];
    totalCount: number;
    pagination: PaginationMetaDto;
  }> {
    const params = new URLSearchParams();
    if (options?.userId) params.set("userId", String(options.userId));
    params.set("page", String(options?.page ?? 1));
    params.set("limit", String(options?.limit ?? 20));
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{
        history: RoleHistoryDto[];
        totalCount: number;
        pagination: PaginationMetaDto;
      }>
    >(`/v1/admin/role-history?${params.toString()}`, { bearerToken: token });
    return res.data;
  }

  public async listAdminPins(
    token?: string,
    options?: {
      status?: string;
      category?: string;
      region?: string;
      q?: string;
      page?: number;
      limit?: number;
    }
  ): Promise<{
    pins: AdminPinDto[];
    totalCount: number;
    pagination: PaginationMetaDto;
  }> {
    const params = new URLSearchParams();
    if (options?.status) params.set("status", options.status);
    if (options?.category) params.set("category", options.category);
    if (options?.region) params.set("region", options.region);
    if (options?.q) params.set("q", options.q);
    params.set("page", String(options?.page ?? 1));
    params.set("limit", String(options?.limit ?? 20));
    const res = await this.httpClient.get<
      ApiEnvelopeDto<{
        pins: AdminPinDto[];
        totalCount: number;
        pagination: PaginationMetaDto;
      }>
    >(`/v1/admin/pins?${params.toString()}`, { bearerToken: token });
    return res.data;
  }

  public async createAdminPin(
    token: string | undefined,
    payload: {
      slug?: string;
      titlePt: string;
      titleEn?: string | null;
      descriptionPt?: string | null;
      categorySlug: string;
      regionSlug?: string | null;
      x: number;
      y: number;
      status?: "published" | "pending" | "archived";
      verified?: boolean;
    }
  ): Promise<PinDetailDto> {
    const res = await this.httpClient.post<ApiEnvelopeDto<{ pin: PinDetailDto }>>(
      "/v1/admin/pins",
      payload,
      { bearerToken: token }
    );
    return res.data.pin;
  }

  public async updateAdminPin(
    token: string | undefined,
    id: number,
    payload: Record<string, unknown>
  ): Promise<PinDetailDto> {
    const res = await this.httpClient.patch<ApiEnvelopeDto<{ pin: PinDetailDto }>>(
      `/v1/admin/pins/${id}`,
      payload,
      { bearerToken: token }
    );
    return res.data.pin;
  }

  public async deleteAdminPin(
    token: string | undefined,
    id: number,
    hard = false
  ): Promise<void> {
    const qs = hard ? "?hard=1" : "";
    await this.httpClient.delete(`/v1/admin/pins/${id}${qs}`, {
      bearerToken: token,
    });
  }

  public async createCheat(
    token: string | undefined,
    payload: Omit<CheatCodeDto, "id">
  ): Promise<CheatCodeDto> {
    const res = await this.httpClient.post<
      ApiEnvelopeDto<{ cheat: CheatCodeDto }>
    >("/v1/admin/cheats", payload, { bearerToken: token });
    return res.data.cheat;
  }

  public async updateCheat(
    token: string | undefined,
    slug: string,
    payload: Partial<Omit<CheatCodeDto, "id" | "slug">>
  ): Promise<CheatCodeDto> {
    const res = await this.httpClient.patch<
      ApiEnvelopeDto<{ cheat: CheatCodeDto }>
    >(`/v1/admin/cheats/${encodeURIComponent(slug)}`, payload, {
      bearerToken: token,
    });
    return res.data.cheat;
  }

  public async deleteCheat(token: string | undefined, slug: string): Promise<void> {
    await this.httpClient.delete(
      `/v1/admin/cheats/${encodeURIComponent(slug)}`,
      { bearerToken: token }
    );
  }

  public async listAutomatedEmails(
    token?: string
  ): Promise<AdminAutomatedEmailsBundleDto> {
    const res = await this.httpClient.get<
      ApiEnvelopeDto<AdminAutomatedEmailsBundleDto>
    >("/v1/admin/emails/templates", { bearerToken: token });
    return res.data;
  }

  public async updateAutomatedEmail(
    token: string | undefined,
    slug: string,
    payload: {
      name?: string;
      description?: string;
      subject: string;
      htmlBody: string;
      enabled?: boolean;
    }
  ): Promise<AdminAutomatedEmailTemplateDto> {
    const res = await this.httpClient.put<
      ApiEnvelopeDto<AdminAutomatedEmailTemplateDto>
    >(`/v1/admin/emails/templates/${encodeURIComponent(slug)}`, payload, {
      bearerToken: token,
    });
    return res.data;
  }

  public async resetAutomatedEmail(
    token: string | undefined,
    slug: string
  ): Promise<AdminAutomatedEmailTemplateDto> {
    const res = await this.httpClient.post<
      ApiEnvelopeDto<AdminAutomatedEmailTemplateDto>
    >(
      `/v1/admin/emails/templates/${encodeURIComponent(slug)}/reset`,
      {},
      { bearerToken: token }
    );
    return res.data;
  }

  public async sendTestAutomatedEmail(
    token: string | undefined,
    slug: string,
    payload?: { subject?: string; htmlBody?: string }
  ): Promise<AdminAutomatedEmailTestResultDto> {
    const res = await this.httpClient.post<
      ApiEnvelopeDto<AdminAutomatedEmailTestResultDto>
    >(
      `/v1/admin/emails/templates/${encodeURIComponent(slug)}/test`,
      payload ?? {},
      { bearerToken: token }
    );
    return res.data;
  }

  public async sendBroadcastAutomatedEmail(
    token: string | undefined,
    slug: string
  ): Promise<AdminAutomatedEmailBroadcastResultDto> {
    const res = await this.httpClient.post<
      ApiEnvelopeDto<AdminAutomatedEmailBroadcastResultDto>
    >(
      `/v1/admin/emails/templates/${encodeURIComponent(slug)}/send`,
      { confirm: true },
      { bearerToken: token, timeoutMs: 120_000 }
    );
    return res.data;
  }
}
