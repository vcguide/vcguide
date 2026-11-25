import type {
  AppConfig,
  AssetsConfig,
  CategoriesConfig,
  CheatsSeedConfig,
  EnumsConfig,
  MapConfig,
  PinsSeedConfig,
  PublicConfigSnapshot,
  RegionsConfig,
  RoadNetworkConfig,
  RolesConfig,
  ThemeConfig,
  VideoProvidersConfig,
} from "../../config/ConfigSchemas.js";
export type { RoadNetworkConfig };

export interface HealthProbeResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtEpochMs: number;
}

export interface IConfigProvider {
  getConfigDir(): string;
  getSnapshot(): PublicConfigSnapshot;
  getAppConfig(): AppConfig;
  getMapConfig(): MapConfig;
  getAssetsConfig(): AssetsConfig;
  getThemeConfig(): ThemeConfig;
  getRegionsConfig(): RegionsConfig;
  getCategoriesConfig(): CategoriesConfig;
  getVideoProvidersConfig(): VideoProvidersConfig;
  getRolesConfig(): RolesConfig;
  getEnumsConfig(): EnumsConfig;
  getPinsSeedConfig(): PinsSeedConfig;
  getCheatsSeedConfig(): CheatsSeedConfig;
  getRoadNetworkConfig(): RoadNetworkConfig;
  reload(): void;
}

export interface ITranslationService {
  reload(): void;
  getAvailableLanguages(): string[];
  getDictionary(lang?: string): Record<string, string>;
  resolveLanguage(headerOrLang?: string): string;
  t(
    key: string,
    lang?: string,
    params?: Record<string, string | number> | Array<string | number>,
    fallback?: string
  ): string;
}

export interface IDatabaseClient {
  ping(): Promise<HealthProbeResult>;
  queryRaw(sqlText: string): Promise<void>;
  close(): Promise<void>;
}

export interface ICacheService {
  key(...parts: Array<string | number>): string;
  isCircuitOpen(): boolean;
  getJson<T>(key: string): Promise<T | null>;
  setJson(key: string, value: unknown, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  deleteByPrefix(prefix: string): Promise<number>;
  checkRateLimit(
    scope: string,
    identifier: string,
    limit: number,
    windowSeconds: number
  ): Promise<RateLimitResult>;
  ping(): Promise<HealthProbeResult>;
  close(): Promise<void>;
}

export interface IRedisInspector {
  getAdminStats(): Promise<{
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
  }>;
  scanKeys(
    pattern?: string,
    limit?: number
  ): Promise<Array<{ key: string; ttlSeconds: number; type: string }>>;
}

export interface ErrorLogInsertInput {
  incidentId: string;
  userId: number | null;
  message: string;
  code: string;
  statusCode: number;
  errorTrace: string | null;
  contextData: Record<string, unknown>;
  timestamp: number;
}

export interface IErrorLogRepository {
  insertErrorLog(input: ErrorLogInsertInput): Promise<void>;
}

export interface AdminOverviewCounts {
  usersCount: number;
  activeSessionsCount: number;
  publishedPinsCount: number;
  pendingSubmissionsCount: number;
  openErrorsCount: number;
  tipsCount: number;
  analyticsEvents24h: number;
}

export interface AdminDbTableStat {
  tableName: string;
  liveRows: number;
  deadRows: number;
  totalBytes: number;
  totalPretty: string;
}

export interface AdminDatabaseDiagnostics {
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
  tables: AdminDbTableStat[];
}

export interface AdminErrorLogItem {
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

export interface AdminUserItem {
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

export interface IAdminOpsRepository {
  getOverviewCounts(): Promise<AdminOverviewCounts>;
  getDatabaseDiagnostics(): Promise<AdminDatabaseDiagnostics>;
  listErrorLogs(status?: string, limit?: number): Promise<AdminErrorLogItem[]>;
  resolveErrorLog(id: number): Promise<boolean>;
  listUsers(query?: string, limit?: number): Promise<AdminUserItem[]>;
}

export interface IHealthRepository {
  checkDependencies(): Promise<{
    postgres: HealthProbeResult;
    redis: HealthProbeResult;
  }>;
}

export interface ErrorAuditContext {
  userId?: number | null;
  requestUrl?: string;
  method?: string;
  statusCode?: number;
  code?: string;
  extra?: Record<string, unknown>;
}

export interface IErrorAuditor {
  logError(error: unknown, context?: ErrorAuditContext): Promise<string>;
}

export interface RoleRecord {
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
  createdAt: number;
  updatedAt: number;
}

export interface IpHistoryEntry {
  ip: string;
  lastSeenAt: number;
}

export interface UserRecord {
  id: number;
  username: string;
  displayName: string | null;
  email: string;
  passwordHash: string;
  roleId: number;
  plan: string;
  status: string;
  firstLogin: number | null;
  lastLogin: number | null;
  firstIp: string;
  lastIp: string;
  registeredIp: string;
  ipHistory: IpHistoryEntry[];
  firstProxy: string | null;
  lastProxy: string | null;
  firstVersion: string;
  lastVersion: string;
  firstPlatform: string;
  lastPlatform: string;
  lastSessionId: number | null;
  preferredLanguage: string;
  avatarUrl: string | null;
  registeredAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface SessionRecord {
  id: number;
  sessionUuid: string;
  userId: number;
  proxyId: string | null;
  loginTime: number;
  logoutTime: number | null;
  duration: number | null;
  status: string;
  ip: string;
  version: string;
  platform: string;
  userAgent: string | null;
  expiresAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface AuthenticatedUser {
  id: number;
  username: string;
  email: string;
  plan: string;
  roleId: number;
  roleCode: string;
  roleWeight?: number;
  permissions: string[];
  sessionId: number;
  sessionUuid: string;
}

export interface ITokenVerifier {
  verifyRequest(authorizationHeader?: string): Promise<AuthenticatedUser | null>;
}

export interface IRoleRepository {
  findByCode(code: string): Promise<RoleRecord | null>;
  findById(id: number): Promise<RoleRecord | null>;
  findDefaultRole(): Promise<RoleRecord | null>;
  listAll(): Promise<RoleRecord[]>;
  create(input: {
    code: string;
    namePt: string;
    nameEn?: string | null;
    prefix?: string;
    colorHex?: string;
    weight: number;
    permissions: string[];
    isSystem?: boolean;
    isDefault?: boolean;
  }): Promise<RoleRecord>;
  getUserEffectivePermissions(userId: number): Promise<{
    primaryRole: RoleRecord | null;
    roles: RoleRecord[];
    permissions: string[];
  }>;
  assignRoleToUser(input: {
    userId: number;
    roleId: number;
    actorUserId: number | null;
    reason?: string | null;
    expiresAt?: number | null;
    makePrimary?: boolean;
  }): Promise<void>;
}

export interface CreateUserRepoInput {
  username: string;
  displayName?: string | null;
  email: string;
  passwordHash: string;
  roleId: number;
  plan: string;
  status: string;
  ip: string;
  proxy: string | null;
  version: string;
  platform: string;
  preferredLanguage: string;
  fastLogin: boolean;
}

export interface UserPersonalDataExport {
  exportedAt: number;
  user: Omit<UserRecord, "passwordHash">;
  preferences: {
    fastLogin: boolean;
    hideFoundPins: boolean;
    defaultMapLayer: string;
    updatedAt: number;
  } | null;
  sessions: Array<{
    id: number;
    status: string;
    ip: string;
    platform: string;
    version: string;
    loginTime: number;
    logoutTime: number | null;
    expiresAt: number;
  }>;
  checklistPinIds: number[];
  submissionsCount: number;
}

export interface IUserRepository {
  findById(id: number): Promise<UserRecord | null>;
  findByUsernameOrEmail(identifier: string): Promise<UserRecord | null>;
  findByUsernameLower(username: string): Promise<UserRecord | null>;
  findByEmailLower(email: string): Promise<UserRecord | null>;
  createWithDefaults(input: CreateUserRepoInput): Promise<UserRecord>;
  recordLoginActivity(input: {
    userId: number;
    sessionId: number;
    ip: string;
    proxy: string | null;
    version: string;
    platform: string;
    ipHistory: IpHistoryEntry[];
    loginAt: number;
    fastLogin?: boolean;
  }): Promise<UserRecord>;
  getFastLoginPreference(userId: number): Promise<boolean>;
  updatePreferences(input: {
    userId: number;
    preferredLanguage?: string;
    hideFoundPins?: boolean;
    updatedAt: number;
  }): Promise<UserRecord>;
  updateProfile?(input: {
    userId: number;
    displayName: string;
    updatedAt: number;
  }): Promise<UserRecord>;
  updatePasswordHash?(input: {
    userId: number;
    passwordHash: string;
    updatedAt: number;
  }): Promise<void>;
  exportUserData?(userId: number): Promise<UserPersonalDataExport | null>;
  deleteUserById?(userId: number): Promise<boolean>;
}

export interface ISessionRepository {
  create(input: {
    userId: number;
    proxyId: string | null;
    ip: string;
    version: string;
    platform: string;
    userAgent: string | null;
    expiresAt: number;
    loginTime: number;
  }): Promise<SessionRecord>;
  findByUuid(sessionUuid: string): Promise<SessionRecord | null>;
  listByUserId(userId: number, limit?: number): Promise<SessionRecord[]>;
  revokeByUuid(sessionUuid: string, logoutTime: number): Promise<boolean>;
  revokeByIdForUser(
    sessionId: number,
    userId: number,
    logoutTime: number
  ): Promise<string | null>;
  listActiveUuidsByUserId?(userId: number): Promise<string[]>;
  revokeAllForUser?(
    userId: number,
    logoutTime: number,
    excludeSessionUuid?: string
  ): Promise<string[]>;
  extendExpiration(
    sessionUuid: string,
    newExpiresAt: number,
    now: number
  ): Promise<boolean>;
}

export interface PinSummaryRecord {
  id: number;
  slug: string;
  titlePt: string;
  titleEn: string | null;
  descriptionPt: string | null;
  categorySlug: string;
  categoryNamePt: string;
  iconKey: string;
  colorHex: string;
  regionSlug: string | null;
  regionNamePt: string | null;
  x: number;
  y: number;
  elevationHint: string;
  verified: boolean;
  hasVideo: boolean;
  videoCount: number;
}

export interface PinVideoRecord {
  id: number;
  provider: string;
  videoId: string;
  originalUrl: string;
  startSeconds: number;
  titlePt: string;
  creatorName: string;
  creatorChannelUrl: string | null;
  thumbnailUrl: string | null;
  votesCount: number;
}

export interface PinDetailRecord extends PinSummaryRecord {
  howToReachPt: string | null;
  floridaRefPt: string | null;
  screenshotUrl: string | null;
  gamePhotoUrl: string | null;
  realPhotoUrl: string | null;
  gamePhotoAuthorUsername?: string | null;
  realPhotoAuthorUsername?: string | null;
  createdAt: number;
  updatedAt: number;
  videos: PinVideoRecord[];
}

export interface UpdatePinMediaInput {
  slug: string;
  gamePhotoUrl?: string | null;
  realPhotoUrl?: string | null;
  screenshotUrl?: string | null;
  updatedByUserId?: number | null;
}

export interface CategoryCountRecord {
  slug: string;
  count: number;
}

export interface RegionCountRecord {
  slug: string;
  count: number;
}

export interface IPinRepository {
  listPublishedPins(): Promise<PinSummaryRecord[]>;
  findPublishedBySlug(slug: string): Promise<PinDetailRecord | null>;
  findExistingPinIds(pinIds: number[]): Promise<number[]>;
  listCategoryCounts(): Promise<CategoryCountRecord[]>;
  listRegionCounts(): Promise<RegionCountRecord[]>;
  updatePinMedia?(input: UpdatePinMediaInput): Promise<PinDetailRecord | null>;
}

export interface IChecklistRepository {
  getFoundPinIds(userId: number): Promise<number[]>;
  addFoundPin(userId: number, pinId: number, foundAt: number): Promise<void>;
  removeFoundPin(userId: number, pinId: number): Promise<boolean>;
  mergeFoundPins(
    userId: number,
    pinIds: number[],
    foundAt: number
  ): Promise<number[]>;
  replaceFoundPins(
    userId: number,
    pinIds: number[],
    foundAt: number
  ): Promise<number[]>;
}

export interface CheatCodeRecord {
  id: number;
  slug: string;
  titlePt: string;
  effectPt: string;
  category: string;
  codePs5: string | null;
  codeXbox: string | null;
  codePc: string | null;
  phoneNumber: string | null;
  verified: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ICheatRepository {
  listAll(): Promise<CheatCodeRecord[]>;
}

export interface PinSubmissionRecord {
  id: number;
  targetPinId: number | null;
  targetPinSlug: string | null;
  targetPinTitlePt: string | null;
  submissionType: string;
  payload: Record<string, unknown>;
  status: string;
  moderatorNotes: string | null;
  submittedByUserId: number | null;
  submittedByUsername: string | null;
  reviewedByUserId: number | null;
  createdAt: number;
  reviewedAt: number | null;
}

export interface CreatePinVideoInput {
  pinId: number;
  provider: string;
  videoId: string;
  originalUrl: string;
  startSeconds: number;
  titlePt: string;
  creatorName: string;
  creatorChannelUrl: string | null;
  thumbnailUrl: string | null;
  status: "approved" | "pending";
  submittedByUserId: number;
}

export interface CreatePinPhotoSubmissionInput {
  pinId: number;
  kind: "game" | "real";
  photoUrl: string;
  status: "approved" | "pending";
  submittedByUserId: number;
}

export interface CreateNewPinSubmissionInput {
  titlePt: string;
  categorySlug: string;
  regionSlug?: string | null;
  descriptionPt?: string | null;
  x: number;
  y: number;
  submittedByUserId: number;
}

export interface PublicUserProfileRecord {
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  plan: string;
  createdAt: number;
  role: {
    code: string;
    namePt: string;
    prefix: string;
    colorHex: string;
  } | null;
  stats: {
    foundPinsCount: number;
    totalPinsCount: number;
    completionPercent: number;
    approvedPhotosCount: number;
    approvedVideosCount: number;
  };
  recentContributions: Array<{
    type: "photo" | "video";
    pinSlug: string;
    pinTitlePt: string;
    categorySlug: string;
    regionSlug: string | null;
    label: string;
    createdAt: number;
  }>;
}

export interface PinTipRecord {
  id: number;
  pinId: number;
  content: string;
  votesCount: number;
  authorUsername: string | null;
  createdAt: number;
}

export interface ICommunityRepository {
  createVideoWithSubmission(input: CreatePinVideoInput): Promise<{
    video: PinVideoRecord;
    submissionId: number;
    status: "approved" | "pending";
  }>;
  createPhotoSubmission(input: CreatePinPhotoSubmissionInput): Promise<{
    submissionId: number;
    status: "approved" | "pending";
    kind: "game" | "real";
    photoUrl: string;
  }>;
  createNewPinSubmission(input: CreateNewPinSubmissionInput): Promise<{
    submissionId: number;
    status: "pending";
  }>;
  publishDirectPin?(input: {
    titlePt: string;
    categorySlug: string;
    regionSlug?: string | null;
    descriptionPt?: string | null;
    x: number;
    y: number;
    createdByUserId?: number | null;
  }): Promise<{ pinId: number; pinSlug: string }>;
  incrementVideoVotes(
    videoId: number,
    userId?: number
  ): Promise<{
    videoId: number;
    pinSlug: string;
    votesCount: number;
  } | null>;
  listSubmissions(status?: string): Promise<PinSubmissionRecord[]>;
  listUserSubmissions?(userId: number): Promise<PinSubmissionRecord[]>;
  reviewSubmission(input: {
    submissionId: number;
    decision: "approved" | "rejected";
    reviewerUserId: number;
    moderatorNotes?: string | null;
  }): Promise<{
    submission: PinSubmissionRecord;
    affectedPinSlug: string | null;
  } | null>;
  getPublicUserProfile(username: string): Promise<PublicUserProfileRecord | null>;
  listPinTips?(pinId: number): Promise<PinTipRecord[]>;
  createPinTip?(input: {
    pinId: number;
    userId: number;
    content: string;
  }): Promise<PinTipRecord>;
  incrementTipVotes?(
    tipId: number,
    userId?: number
  ): Promise<{
    tipId: number;
    votesCount: number;
  } | null>;
}

export interface AnalyticsEventInput {
  sessionKey: string;
  userId?: number | null;
  eventType: string;
  categorySlug?: string | null;
  regionSlug?: string | null;
  pinSlug?: string | null;
  routeId?: string | null;
  durationMs?: number | null;
  x?: number | null;
  y?: number | null;
  countryCode?: string | null;
  city?: string | null;
  geoLat?: number | null;
  geoLon?: number | null;
  deviceType: string;
  language?: string | null;
  pagePath?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: number;
}

export interface ApiRequestLogInput {
  method: string;
  route: string;
  statusCode: number;
  latencyMs: number;
  userId?: number | null;
  ip?: string | null;
  countryCode?: string | null;
  createdAt: number;
}

export interface ITelemetryRepository {
  insertEventsBatch(events: AnalyticsEventInput[]): Promise<number>;
  insertApiRequestLog(log: ApiRequestLogInput): Promise<void>;
  insertApiRequestLogsBatch?(logs: ApiRequestLogInput[]): Promise<void>;
  pruneOldLogs?(input: {
    analyticsCutoffMs: number;
    apiLogsCutoffMs: number;
  }): Promise<{ deletedAnalytics: number; deletedApiLogs: number }>;
}
