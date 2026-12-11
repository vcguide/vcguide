import type {
  AssetsConfig,
  EasterEggsMetaSnapshot,
  EnumsConfig,
  FashionMetaSnapshot,
  ProgressConfig,
  PublicConfigSnapshot,
  VehiclesMetaSnapshot,
} from "../../config/ConfigSchemas.js";
import type {
  GuideCompletionSummary,
  ShoppingStoreStop,
} from "../algorithms/CatalogDomainUtils.js";
import type { MapBounds } from "../algorithms/CoordinateUtils.js";
import type { HealthProbeResult } from "./database.js";
import type {
  AdminDatabaseDiagnostics,
  AdminErrorLogItem,
  AdminOverviewCounts,
  AdminPinListFilter,
  AdminPinRecord,
  AdminUserDetailRecord,
  AdminUserItem,
  CategoryCountRecord,
  CharacterCode,
  CheatCodeRecord,
  CreateAdminPinInput,
  CreateCheatInput,
  EasterEggGuideDetailRecord,
  EasterEggGuideSummaryRecord,
  EasterEggListQuery,
  EasterEggStepRecord,
  GarageEntryRecord,
  OutfitDetailRecord,
  OutfitListQuery,
  OutfitRecord,
  PaginatedResult,
  PinDetailRecord,
  PinSubmissionRecord,
  PinTipRecord,
  PinVideoRecord,
  PublicUserProfileRecord,
  RegionCountRecord,
  RoleHistoryRecord,
  RoleRecord,
  SessionRecord,
  StoreItemRecord,
  UpdateAdminPinInput,
  UpdateCheatInput,
  UserEasterEggStepProgressRecord,
  UserPersonalDataExport,
  UserPreferencesRecord,
  VehicleListQuery,
  VehicleRecord,
} from "./repositories.js";
import type { AuthenticatedUser, RequestClientMeta } from "./security.js";

export interface HealthReportDto {
  status: "ok" | "degraded";
  service: string;
  timestamp: number;
  checks: {
    postgres: HealthProbeResult;
    redis: HealthProbeResult;
  };
}

export interface IHealthService {
  getHealthReport(): Promise<HealthReportDto>;
}

export interface IPublicCatalogService {
  getConfigSnapshot(): Promise<PublicConfigSnapshot>;
  getEnums(): Promise<EnumsConfig>;
  getAssets(): Promise<AssetsConfig>;
}

export interface SafeUserDto {
  id: number;
  username: string;
  displayName: string | null;
  email: string;
  plan: string;
  status: string;
  avatarUrl: string | null;
  role: {
    id: number;
    code: string;
    namePt: string;
    prefix: string;
    colorHex: string;
    weight: number;
    permissions?: string[];
  } | null;
  firstLogin: number | null;
  lastLogin: number | null;
  firstIp: string;
  lastIp: string;
  registeredIp: string;
  firstProxy: string | null;
  lastProxy: string | null;
  firstVersion: string;
  lastVersion: string;
  firstPlatform: string;
  lastPlatform: string;
  preferredLanguage: string;
  displayNameUpdatedAt?: number | null;
  usernameUpdatedAt?: number | null;
  emailUpdatedAt?: number | null;
  emailVerified: boolean;
  emailVerifiedAt: number | null;
  registeredAt: number;
}

export interface CachedSessionPayload {
  userId: number;
  username: string;
  email: string;
  plan: string;
  roleId: number;
  roleCode: string;
  roleWeight?: number;
  permissions: string[];
  roleExpiresAt?: number | null;
  sessionId: number;
  sessionUuid: string;
  expiresAt: number;
  loginTime: number;
}

export interface AuthLoginResult {
  token: string;
  expiresInSeconds: number;
  expiresAt: number;
  user: SafeUserDto;
  role: {
    id: number;
    code: string;
    namePt: string;
    prefix: string;
    colorHex: string;
    weight: number;
    permissions: string[];
  } | null;
  session: SessionRecord;
  permissions: string[];
}

export interface AuthRegisterResult {
  user: SafeUserDto;
  requiresVerification: boolean;
  verificationExpiresInSeconds: number;
  resendCooldownSeconds: number;
}

export interface VerificationCodeDispatchResult {
  sent: boolean;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
}

export interface IAuthService {
  register(
    input: {
      username: string;
      email: string;
      password: string;
      displayName?: string;
      preferredLanguage?: string;
      fastLogin?: boolean;
    },
    meta: RequestClientMeta
  ): Promise<AuthRegisterResult>;
  login(
    input: {
      login: string;
      password: string;
      fastLogin?: boolean;
    },
    meta: RequestClientMeta
  ): Promise<AuthLoginResult>;
  verifyEmail(
    input: {
      email: string;
      code: string;
      fastLogin?: boolean;
    },
    meta: RequestClientMeta
  ): Promise<AuthLoginResult>;
  resendVerificationCode(
    input: {
      email: string;
      preferredLanguage?: string;
    },
    meta: RequestClientMeta
  ): Promise<VerificationCodeDispatchResult>;
  requestPasswordReset(
    input: {
      email: string;
      preferredLanguage?: string;
    },
    meta: RequestClientMeta
  ): Promise<VerificationCodeDispatchResult>;
  resetPassword(
    input: {
      email: string;
      code: string;
      newPassword: string;
    },
    meta: RequestClientMeta
  ): Promise<{ reset: boolean; revokedSessionsCount: number }>;
  requestAccountRecovery(
    input: {
      identifier: string;
      preferredLanguage?: string;
    },
    meta: RequestClientMeta
  ): Promise<VerificationCodeDispatchResult>;
  confirmAccountRecovery(
    input: {
      identifier: string;
      code: string;
      newPassword?: string;
      fastLogin?: boolean;
    },
    meta: RequestClientMeta
  ): Promise<AuthLoginResult>;
  requestAuthenticatedEmailVerification(
    userId: number,
    meta: RequestClientMeta,
    preferredLanguage?: string
  ): Promise<VerificationCodeDispatchResult>;
  confirmAuthenticatedEmailVerification(
    userId: number,
    code: string,
    meta: RequestClientMeta
  ): Promise<{ user: SafeUserDto; welcomeEmailSent: boolean }>;
  pruneExpiredVerificationCodes(): Promise<number>;
  logout(sessionUuid: string): Promise<boolean>;
  validateSession(sessionUuid: string): Promise<AuthenticatedUser | null>;
}

export interface ISessionService {
  refreshSession(sessionUuid: string): Promise<{
    token: string;
    expiresInSeconds: number;
    expiresAt: number;
  }>;
  listUserSessions(userId: number): Promise<SessionRecord[]>;
  listUserSessionsPaginated(
    userId: number,
    options?: { limit?: number; offset?: number }
  ): Promise<PaginatedResult<SessionRecord>>;
  revokeUserSession(userId: number, sessionId: number): Promise<void>;
  revokeOtherSessions(
    userId: number,
    currentSessionUuid: string
  ): Promise<number>;
  markExpiredSessions(): Promise<number>;
}

export interface UserProfileResult {
  user: SafeUserDto;
  roles: RoleRecord[];
  permissions: string[];
  preferences?: UserPreferencesRecord | null;
}

export interface IUserAccountService {
  getProfile(userId: number, sessionUuid?: string): Promise<UserProfileResult>;
  getUserPreferences(userId: number): Promise<UserPreferencesRecord>;
  updateUserPreferences(
    userId: number,
    input: {
      preferredLanguage?: string;
      hideFoundPins?: boolean;
      fastLogin?: boolean;
      defaultMapLayer?: string;
    }
  ): Promise<SafeUserDto>;
  updateProfile(
    userId: number,
    input: {
      displayName?: string;
      username?: string;
      email?: string;
      avatarUrl?: string | null;
    }
  ): Promise<SafeUserDto>;
  changePassword(
    userId: number,
    input: { currentPassword: string; newPassword: string }
  ): Promise<void>;
  exportPersonalData(userId: number): Promise<UserPersonalDataExport>;
  deleteAccount(
    userId: number,
    confirmation: { username: string; email: string; password: string }
  ): Promise<void>;
}

export interface RoleActorContextDto {
  id: number;
  roleCode: string;
  roleWeight: number;
  permissions: string[];
}

export interface IRoleService {
  listRoles(): Promise<RoleRecord[]>;
  createRole(input: {
    code: string;
    namePt: string;
    nameEn?: string;
    prefix?: string;
    colorHex?: string;
    weight: number;
    permissions: string[];
    actor?: RoleActorContextDto;
  }): Promise<RoleRecord>;
  updateRole(input: {
    id: number;
    namePt?: string;
    nameEn?: string | null;
    prefix?: string;
    colorHex?: string;
    weight?: number;
    permissions?: string[];
    isDefault?: boolean;
    actor?: RoleActorContextDto;
  }): Promise<RoleRecord>;
  deleteCustomRole(id: number): Promise<void>;
  assignRoleToUser(input: {
    userId: number;
    roleCode: string;
    actorUserId: number;
    actor?: RoleActorContextDto;
    reason?: string;
    expiresAt?: number;
    makePrimary?: boolean;
  }): Promise<{ username: string; roleCode: string }>;
  revokeRoleFromUser(input: {
    userId: number;
    roleCode: string;
    actorUserId: number;
    actor?: RoleActorContextDto;
    reason?: string;
  }): Promise<void>;
  listRoleHistory(options?: {
    userId?: number;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<RoleHistoryRecord>>;
}

export interface GeoJsonPinPropertiesDto {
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
  neighborhoodSlug: string | null;
  neighborhoodNamePt: string | null;
  x: number;
  y: number;
  elevationHint: string;
  verified: boolean;
  isTrackable: boolean;
  isMissable: boolean;
  hasVideo: boolean;
  videoCount: number;
}

export interface NeighborhoodGeoJsonFeatureDto {
  type: "Feature";
  id: number;
  geometry: {
    type: "MultiPolygon";
    coordinates: Array<Array<Array<[number, number]>>>;
  };
  properties: {
    id: number;
    slug: string;
    regionSlug: string;
    countyCode: string;
    countyNamePt: string;
    namePt: string;
    nameEn: string;
    isCounty: boolean;
    tier: "county" | "city" | "district";
    parentCitySlug: string | null;
    parentCityNamePt: string | null;
    centerCoordinates: [number, number];
    areaScore: number;
    totalPins: number;
    trackablePins: number;
  };
}

export interface NeighborhoodGeoJsonCollectionDto {
  type: "FeatureCollection";
  totalCount: number;
  features: NeighborhoodGeoJsonFeatureDto[];
}

export interface PinRarityMapDto {
  totalPlayers: number;
  rarityByPinId: Record<number, number>;
}

export interface GeoJsonPinFeatureDto {
  type: "Feature";
  id: number;
  geometry: {
    type: "Point";
    coordinates: [number, number];
  };
  properties: GeoJsonPinPropertiesDto;
}

export interface GeoJsonPinCollectionDto {
  type: "FeatureCollection";
  totalCount: number;
  features: GeoJsonPinFeatureDto[];
  contentHash?: string;
}

export interface PinQueryFilterDto {
  category?: string;
  region?: string;
  neighborhood?: string;
  trackable?: boolean;
  q?: string;
  bbox?: MapBounds;
}

export interface StreetRouteResultDto {
  totalDistance: number;
  estimatedDriveSeconds: number;
  usedDirectFallback: boolean;
  stopsCount: number;
  stops: Array<{
    order: number;
    id: number;
    slug: string;
    titlePt: string;
    categorySlug: string;
    categoryNamePt: string;
    regionNamePt: string | null;
    x: number;
    y: number;
    coordinates: [number, number];
  }>;
  lineCoordinates: Array<[number, number]>;
  nearbySuggestions: Array<{
    id: number;
    slug: string;
    titlePt: string;
    categorySlug: string;
    categoryNamePt: string;
    regionNamePt: string | null;
    x: number;
    y: number;
    coordinates: [number, number];
    distanceToRoute: number;
  }>;
}

export interface NearbyPinDuplicateDto {
  id: number;
  slug: string;
  titlePt: string;
  categorySlug: string;
  x: number;
  y: number;
  distance: number;
}

export interface IPinService {
  invalidatePublishedMemoryCache(): void;
  getPublishedPinsGeoJson(
    filters?: PinQueryFilterDto
  ): Promise<GeoJsonPinCollectionDto>;
  findNearbyDuplicatePins(
    x: number,
    y: number,
    categorySlug?: string,
    radius?: number
  ): Promise<NearbyPinDuplicateDto[]>;
  getPinBySlug(
    slug: string
  ): Promise<PinDetailRecord & { coordinates: [number, number] }>;
  getCatalogSummary(): Promise<{
    categories: CategoryCountRecord[];
    regions: RegionCountRecord[];
    totalPins: number;
    pinsHash: string;
  }>;
  getNeighborhoodsGeoJson(): Promise<NeighborhoodGeoJsonCollectionDto>;
  getPinRarityMap(): Promise<PinRarityMapDto>;
  listAdminPins(filter?: AdminPinListFilter): Promise<PaginatedResult<AdminPinRecord>>;
  createAdminPin(
    input: CreateAdminPinInput
  ): Promise<PinDetailRecord & { coordinates: [number, number] }>;
  updateAdminPin(
    id: number,
    input: UpdateAdminPinInput
  ): Promise<PinDetailRecord & { coordinates: [number, number] }>;
  archiveAdminPin(id: number, actorUserId?: number | null): Promise<void>;
  deleteAdminPinHard(id: number): Promise<void>;
  optimizeRoute(input: {
    startX?: number;
    startY?: number;
    categorySlug?: string;
    regionSlug?: string;
    excludePinIds?: number[];
    maxStops?: number;
  }): Promise<StreetRouteResultDto>;
  planStreetRoute(input: {
    pinIds?: number[];
    startX?: number;
    startY?: number;
    categorySlug?: string;
    regionSlug?: string;
    excludePinIds?: number[];
    maxStops?: number;
    optimizeOrder?: boolean;
    corridorRadius?: number;
  }): Promise<StreetRouteResultDto>;
}

export type ChecklistSyncModeDto = "merge" | "replace_cloud" | "cloud_only";

export interface CachedChecklistPayloadDto {
  pinIds: number[];
  updatedAt: number;
}

export interface ChecklistSyncResultDto {
  pinIds: number[];
  mode: ChecklistSyncModeDto;
  addedCount: number;
  totalCount: number;
  syncedAt: number;
}

export interface IChecklistService {
  getChecklist(userId: number): Promise<CachedChecklistPayloadDto>;
  syncChecklist(
    userId: number,
    localPinIds: readonly number[],
    mode: ChecklistSyncModeDto
  ): Promise<ChecklistSyncResultDto>;
  markFound(userId: number, pinId: number): Promise<CachedChecklistPayloadDto>;
  unmarkFound(userId: number, pinId: number): Promise<CachedChecklistPayloadDto>;
  clearChecklist(userId: number): Promise<CachedChecklistPayloadDto>;
}

export interface ICheatService {
  listCheats(filters?: {
    category?: string;
    q?: string;
  }): Promise<CheatCodeRecord[]>;
  getCheatBySlug(slug: string): Promise<CheatCodeRecord>;
  createCheat(input: CreateCheatInput): Promise<CheatCodeRecord>;
  updateCheat(slug: string, input: UpdateCheatInput): Promise<CheatCodeRecord>;
  deleteCheat(slug: string): Promise<void>;
}

export interface IVideoGuideService {
  submitVideoGuide(input: {
    pinSlug: string;
    url: string;
    titlePt: string;
    creatorName: string;
    creatorChannelUrl?: string | null;
    startSeconds?: number;
    actor: AuthenticatedUser;
  }): Promise<{
    video: PinVideoRecord;
    submissionId: number;
    status: "approved" | "pending";
  }>;
  voteVideo(
    videoId: number,
    actorId: number
  ): Promise<{ videoId: number; votesCount: number }>;
  unvoteVideo(
    videoId: number,
    actorId: number
  ): Promise<{ videoId: number; votesCount: number }>;
  updateVideo(input: {
    videoId: number;
    titlePt?: string;
    url?: string;
    creatorName?: string;
    creatorChannelUrl?: string | null;
    startSeconds?: number;
    actor: AuthenticatedUser;
  }): Promise<PinVideoRecord>;
  deleteVideo(videoId: number, actor: AuthenticatedUser): Promise<void>;
}

export interface IPinMediaService {
  submitPinPhoto(input: {
    pinSlug: string;
    kind: "game" | "real";
    photoUrl: string;
    actor: AuthenticatedUser;
  }): Promise<{
    submissionId: number;
    status: "approved" | "pending";
    kind: "game" | "real";
    photoUrl: string;
  }>;
  updatePinMedia(input: {
    slug: string;
    gamePhotoUrl?: string | null;
    realPhotoUrl?: string | null;
    screenshotUrl?: string | null;
    updatedByUserId?: number | null;
  }): Promise<PinDetailRecord & { coordinates: [number, number] }>;
}

export interface IPinTipService {
  listPinTips(pinSlug: string): Promise<PinTipRecord[]>;
  createPinTip(input: {
    pinSlug: string;
    content: string;
    actor: AuthenticatedUser;
  }): Promise<PinTipRecord>;
  updateTip(
    tipId: number,
    content: string,
    actor: AuthenticatedUser
  ): Promise<PinTipRecord>;
  deleteTip(tipId: number, actor: AuthenticatedUser): Promise<void>;
  votePinTip(
    tipId: number,
    actorId: number
  ): Promise<{ tipId: number; votesCount: number }>;
  unvotePinTip(
    tipId: number,
    actorId: number
  ): Promise<{ tipId: number; votesCount: number }>;
}

export interface IModerationService {
  submitNewPin(input: {
    titlePt: string;
    categorySlug: string;
    regionSlug?: string | null;
    descriptionPt?: string | null;
    x: number;
    y: number;
    actor: AuthenticatedUser;
  }): Promise<{
    submissionId: number;
    status: "pending" | "published";
    pinId?: number;
    pinSlug?: string;
    possibleDuplicates?: NearbyPinDuplicateDto[];
  }>;
  listSubmissions(status?: string): Promise<PinSubmissionRecord[]>;
  listSubmissionsPaginated(options?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<PinSubmissionRecord>>;
  getSubmissionById(id: number): Promise<PinSubmissionRecord>;
  listUserSubmissions(userId: number): Promise<PinSubmissionRecord[]>;
  cancelPendingSubmission(submissionId: number, userId: number): Promise<void>;
  reviewSubmission(input: {
    submissionId: number;
    decision: "approved" | "rejected";
    reviewerUserId: number;
    moderatorNotes?: string | null;
  }): Promise<PinSubmissionRecord>;
  updateSubmissionAdmin(input: {
    submissionId: number;
    payload?: Record<string, unknown>;
    moderatorNotes?: string | null;
  }): Promise<PinSubmissionRecord>;
  deleteSubmissionAdmin(submissionId: number): Promise<void>;
}

export interface IPublicProfileService {
  getPublicUserProfile(username: string): Promise<PublicUserProfileRecord>;
}

export interface IAdminOpsService {
  getOverview(): Promise<{
    uptimeSeconds: number;
    memoryRssMb: number;
    postgres: { ok: boolean; latencyMs: number; error?: string };
    redis: {
      ok: boolean;
      latencyMs: number;
      circuitOpen: boolean;
      error?: string;
    };
    counts: AdminOverviewCounts;
  }>;
  getRedisInspector(pattern?: string): Promise<{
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
  }>;
  deleteRedisKey(key: string): Promise<void>;
  flushRedisPrefix(prefix: string): Promise<{ deletedCount: number }>;
  getDatabaseDiagnostics(): Promise<AdminDatabaseDiagnostics>;
  listErrorLogs(status?: string): Promise<AdminErrorLogItem[]>;
  listErrorLogsPaginated(options?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<AdminErrorLogItem>>;
  resolveErrorLog(id: number): Promise<void>;
  updateErrorLogStatus(
    id: number,
    status: "OPEN" | "RESOLVED" | "IGNORED"
  ): Promise<void>;
  listUsers(query?: string): Promise<AdminUserItem[]>;
  listUsersPaginated(options?: {
    query?: string;
    status?: string;
    plan?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<AdminUserItem>>;
  getUserDetail(userId: number): Promise<AdminUserDetailRecord>;
  updateUserStatus(
    userId: number,
    status: "active" | "pending_verification" | "suspended" | "banned" | "deleted"
  ): Promise<void>;
  updateUserPlan(
    userId: number,
    plan: "free" | "vip" | "administration"
  ): Promise<void>;
}

export interface IncomingTelemetryEventDto {
  eventType: string;
  categorySlug?: string | null;
  regionSlug?: string | null;
  pinSlug?: string | null;
  routeId?: string | null;
  durationMs?: number | null;
  x?: number | null;
  y?: number | null;
  language?: string | null;
  pagePath?: string | null;
  metadata?: Record<string, unknown>;
  createdAt?: number;
}

export interface ITelemetryService {
  ingestEvents(input: {
    sessionKey: string;
    userId?: number | null;
    countryCode?: string | null;
    city?: string | null;
    geoLat?: number | null;
    geoLon?: number | null;
    userAgent?: string;
    events: IncomingTelemetryEventDto[];
  }): Promise<{ accepted: number }>;
  recordApiRequestNonBlocking(log: {
    method: string;
    route: string;
    statusCode: number;
    latencyMs: number;
    userId?: number | null;
    ip?: string | null;
    countryCode?: string | null;
    createdAt: number;
  }): void;
  flushApiRequestLogs(): Promise<void>;
  pruneExpiredTelemetry(): Promise<{
    deletedAnalytics: number;
    deletedApiLogs: number;
  }>;
}

export interface GeoIpLocationDto {
  countryCode: string | null;
  city: string | null;
  lat: number | null;
  lon: number | null;
}

export interface IGeoIpResolver {
  resolve(rawIp?: string | null): Promise<GeoIpLocationDto>;
}

export interface OutfitDetailWithStopsDto extends OutfitDetailRecord {
  shoppingStops: ShoppingStoreStop[];
}

export interface IFashionService {
  getFashionConfigMeta(): FashionMetaSnapshot;
  listStoreItemsByPinSlug(
    pinSlug: string,
    filters?: { characterCode?: string; slotCode?: string }
  ): Promise<{ storePinSlug: string; items: StoreItemRecord[] }>;
  listApprovedStoreItems(filters?: {
    characterCode?: string;
    slotCode?: string;
    q?: string;
  }): Promise<StoreItemRecord[]>;
  listOutfits(query: OutfitListQuery): Promise<PaginatedResult<OutfitRecord>>;
  getOutfitBySlug(slug: string): Promise<OutfitDetailWithStopsDto>;
  createOutfit(input: {
    characterCode: CharacterCode;
    titlePt: string;
    titleEn?: string | null;
    descriptionPt?: string | null;
    descriptionEn?: string | null;
    styleTag: string;
    coverImageUrl?: string | null;
    imageUrls?: string[];
    videoUrl?: string | null;
    items: Array<{
      storeItemId: number;
      notesPt?: string | null;
      notesEn?: string | null;
    }>;
    customItems?: Array<{
      storePinSlug: string;
      slotCode: string;
      namePt: string;
      nameEn?: string | null;
      brandName?: string | null;
      priceUsd: number;
      colorNamePt?: string | null;
      notesPt?: string | null;
      notesEn?: string | null;
    }>;
    actor: AuthenticatedUser;
  }): Promise<OutfitDetailWithStopsDto>;
  listOutfitsForModeration(
    status?: "pending" | "approved" | "rejected"
  ): Promise<OutfitRecord[]>;
  reviewOutfit(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<OutfitRecord>;
  toggleVote(
    slug: string,
    actorId: number
  ): Promise<{ outfitId: number; slug: string; voted: boolean; votesCount: number }>;
  saveOutfit(
    slug: string,
    actorId: number
  ): Promise<{ outfitId: number; slug: string; saved: boolean; savesCount: number }>;
  unsaveOutfit(
    slug: string,
    actorId: number
  ): Promise<{ outfitId: number; slug: string; saved: boolean; savesCount: number }>;
  listUserOutfits(userId: number): Promise<{
    created: OutfitRecord[];
    saved: OutfitRecord[];
    liked: OutfitRecord[];
  }>;
  submitStoreItem(input: {
    storePinSlug: string;
    characterCode: CharacterCode;
    slotCode: string;
    namePt: string;
    nameEn?: string | null;
    brandName?: string | null;
    priceUsd: number;
    colorNamePt?: string | null;
    colorNameEn?: string | null;
    imageUrl?: string | null;
    unlockRequirementPt?: string | null;
    unlockRequirementEn?: string | null;
    actor: AuthenticatedUser;
  }): Promise<StoreItemRecord>;
  listStoreItemsForModeration(
    status?: "pending" | "approved" | "rejected"
  ): Promise<StoreItemRecord[]>;
  reviewStoreItem(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<StoreItemRecord>;
  updateAdminOutfit(
    id: number,
    input: {
      characterCode?: CharacterCode;
      titlePt?: string;
      titleEn?: string | null;
      descriptionPt?: string | null;
      descriptionEn?: string | null;
      styleTag?: string;
      totalPriceUsd?: number;
      coverImageUrl?: string | null;
      imageUrls?: string[];
      videoUrl?: string | null;
      featured?: boolean;
      verified?: boolean;
      status?: "pending" | "approved" | "rejected";
    }
  ): Promise<OutfitDetailWithStopsDto>;
  deleteAdminOutfit(id: number): Promise<void>;
  updateAdminStoreItem(
    id: number,
    input: {
      characterCode?: CharacterCode;
      slotCode?: string;
      namePt?: string;
      nameEn?: string | null;
      brandName?: string | null;
      priceUsd?: number;
      colorNamePt?: string | null;
      colorNameEn?: string | null;
      imageUrl?: string | null;
      unlockRequirementPt?: string | null;
      unlockRequirementEn?: string | null;
      verified?: boolean;
      status?: "pending" | "approved" | "rejected";
    }
  ): Promise<StoreItemRecord>;
  deleteAdminStoreItem(id: number): Promise<void>;
}

export interface IVehicleService {
  getVehiclesConfigMeta(): VehiclesMetaSnapshot;
  listVehicles(query: VehicleListQuery): Promise<PaginatedResult<VehicleRecord>>;
  getVehicleBySlug(slug: string): Promise<VehicleRecord>;
  listVehiclesByPinSlug(pinSlug: string): Promise<VehicleRecord[]>;
  submitVehicle(input: {
    manufacturer: string;
    modelName: string;
    vehicleClass: string;
    acquisitionMethod: string;
    priceUsd?: number | null;
    topSpeedMph?: number | null;
    accelerationScore?: number | null;
    handlingScore?: number | null;
    keyClonerRequired: boolean;
    wainkCompatible: boolean;
    recommendedModShopPinSlug?: string | null;
    imageUrl?: string | null;
    imageUrls?: string[];
    videoUrl?: string | null;
    descriptionPt: string;
    descriptionEn?: string | null;
    locations: Array<{
      pinSlug: string;
      spawnType: string;
      conditionPt?: string | null;
      conditionEn?: string | null;
    }>;
    actor: AuthenticatedUser;
  }): Promise<VehicleRecord>;
  listVehiclesForModeration(
    status?: "pending" | "approved" | "rejected"
  ): Promise<VehicleRecord[]>;
  reviewVehicle(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<VehicleRecord>;
  updateAdminVehicle(
    id: number,
    input: {
      manufacturer?: string;
      modelName?: string;
      vehicleClass?: string;
      acquisitionMethod?: string;
      priceUsd?: number | null;
      topSpeedMph?: number | null;
      accelerationScore?: number | null;
      handlingScore?: number | null;
      keyClonerRequired?: boolean;
      wainkCompatible?: boolean;
      imageUrl?: string | null;
      imageUrls?: string[];
      videoUrl?: string | null;
      descriptionPt?: string;
      descriptionEn?: string | null;
      verified?: boolean;
      status?: "pending" | "approved" | "rejected";
    }
  ): Promise<VehicleRecord>;
  deleteAdminVehicle(id: number): Promise<void>;
  listUserGarage(userId: number): Promise<GarageEntryRecord[]>;
  listUserGarageVehicles(userId: number): Promise<VehicleRecord[]>;
  listUserLikedVehicles(userId: number): Promise<VehicleRecord[]>;
  toggleVote(
    slug: string,
    actorId: number
  ): Promise<{
    vehicleId: number;
    slug: string;
    voted: boolean;
    votesCount: number;
  }>;
  addToGarage(
    userId: number,
    vehicleId: number,
    nickname?: string | null
  ): Promise<GarageEntryRecord>;
  removeFromGarage(userId: number, vehicleId: number): Promise<void>;
}

export interface IEasterEggService {
  getEasterEggsConfigMeta(): EasterEggsMetaSnapshot;
  listGuides(
    query: EasterEggListQuery
  ): Promise<PaginatedResult<EasterEggGuideSummaryRecord>>;
  getGuideBySlug(slug: string): Promise<EasterEggGuideDetailRecord>;
  getGuideByPinSlug(pinSlug: string): Promise<EasterEggGuideDetailRecord>;
  submitGuide(input: {
    pinSlug: string;
    categoryCode: string;
    difficulty: string;
    titlePt: string;
    titleEn?: string | null;
    summaryPt: string;
    summaryEn?: string | null;
    triggerTimeWindow?: string | null;
    triggerWeather?: string | null;
    chapterRequirementPt?: string | null;
    chapterRequirementEn?: string | null;
    rewardDescriptionPt?: string | null;
    rewardDescriptionEn?: string | null;
    coverImageUrl?: string | null;
    imageUrls?: string[];
    videoUrl?: string | null;
    spoilerWarning?: boolean;
    steps: Array<{
      titlePt: string;
      titleEn?: string | null;
      instructionPt: string;
      instructionEn?: string | null;
      actionVerb?: string;
      requiredItemPt?: string | null;
      requiredItemEn?: string | null;
      pinSlug?: string | null;
    }>;
    actor: AuthenticatedUser;
  }): Promise<EasterEggGuideDetailRecord>;
  listGuidesForModeration(
    status?: "pending" | "approved" | "rejected"
  ): Promise<EasterEggGuideSummaryRecord[]>;
  reviewGuide(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<EasterEggGuideSummaryRecord>;
  listUserProgress(userId: number): Promise<UserEasterEggStepProgressRecord[]>;
  listUserLikedGuides(userId: number): Promise<EasterEggGuideSummaryRecord[]>;
  toggleVote(
    slug: string,
    actorId: number
  ): Promise<{
    guideId: number;
    slug: string;
    voted: boolean;
    votesCount: number;
  }>;
  markStepCompleted(
    userId: number,
    guideId: number,
    stepId: number
  ): Promise<{
    progress: UserEasterEggStepProgressRecord;
    summary: GuideCompletionSummary;
  }>;
  unmarkStepCompleted(
    userId: number,
    guideId: number,
    stepId: number
  ): Promise<{
    guideId: number;
    stepId: number;
    summary: GuideCompletionSummary;
  }>;
  submitStep(input: {
    guideId: number;
    titlePt: string;
    titleEn?: string | null;
    instructionPt: string;
    instructionEn?: string | null;
    actionVerb?: string;
    requiredItemPt?: string | null;
    requiredItemEn?: string | null;
    pinSlug?: string | null;
    actor: AuthenticatedUser;
  }): Promise<EasterEggStepRecord>;
  updateAdminGuide(
    id: number,
    input: {
      categoryCode?: string;
      difficulty?: string;
      titlePt?: string;
      titleEn?: string | null;
      summaryPt?: string;
      summaryEn?: string | null;
      triggerTimeWindow?: string | null;
      triggerWeather?: string | null;
      chapterRequirementPt?: string | null;
      chapterRequirementEn?: string | null;
      rewardDescriptionPt?: string | null;
      rewardDescriptionEn?: string | null;
      coverImageUrl?: string | null;
      imageUrls?: string[];
      videoUrl?: string | null;
      spoilerWarning?: boolean;
      verified?: boolean;
      status?: "pending" | "approved" | "rejected";
      steps?: Array<{
        titlePt: string;
        titleEn?: string | null;
        instructionPt: string;
        instructionEn?: string | null;
        actionVerb?: string;
        requiredItemPt?: string | null;
        requiredItemEn?: string | null;
        pinSlug?: string | null;
      }>;
    }
  ): Promise<EasterEggGuideDetailRecord>;
  deleteAdminGuide(id: number): Promise<void>;
}

export interface IPersonalNoteService {
  listNotes(
    userId: number,
    targetType?: "pin" | "outfit" | "vehicle" | "easter_egg" | "cheat"
  ): Promise<
    Array<{
      id: number;
      userId: number;
      targetType: "pin" | "outfit" | "vehicle" | "easter_egg" | "cheat";
      targetSlug: string;
      targetTitle: string | null;
      content: string;
      createdAt: number;
      updatedAt: number;
    }>
  >;
  upsertNote(input: {
    userId: number;
    targetType: "pin" | "outfit" | "vehicle" | "easter_egg" | "cheat";
    targetSlug: string;
    targetTitle?: string | null;
    content: string;
  }): Promise<{
    id: number;
    userId: number;
    targetType: "pin" | "outfit" | "vehicle" | "easter_egg" | "cheat";
    targetSlug: string;
    targetTitle: string | null;
    content: string;
    createdAt: number;
    updatedAt: number;
  }>;
  deleteNote(
    userId: number,
    targetType: "pin" | "outfit" | "vehicle" | "easter_egg" | "cheat",
    targetSlug: string
  ): Promise<void>;
}

export interface ProgressEntryInputDto {
  domainType:
    | "track"
    | "collectible_set"
    | "vehicle_collection"
    | "wildlife"
    | "trophy"
    | "challenge"
    | "story_mission"
    | "ending";
  itemSlug: string;
  completedCount: number;
  completed: boolean;
  metadata?: Record<string, unknown>;
}

export interface UserProgressBundleDto {
  activeSaveSlot: {
    id: number;
    name: string;
    isDefault: boolean;
    shareSlug: string;
    isPublic: boolean;
    createdAt: number;
    updatedAt: number;
  };
  saveSlots: Array<{
    id: number;
    name: string;
    isDefault: boolean;
    shareSlug: string;
    isPublic: boolean;
    createdAt: number;
    updatedAt: number;
  }>;
  entries: Array<{
    domainType:
      | "track"
      | "collectible_set"
      | "vehicle_collection"
      | "wildlife"
      | "trophy"
      | "challenge"
      | "story_mission"
      | "ending";
    itemSlug: string;
    completedCount: number;
    completed: boolean;
    metadata: Record<string, unknown>;
    updatedAt: number;
  }>;
  checklistCount: number;
  garageVehicleIds: number[];
}

export interface IProgressService {
  getCatalog(): Promise<ProgressConfig>;
  listSaveSlots(userId: number): Promise<UserProgressBundleDto["saveSlots"]>;
  createSaveSlot(
    userId: number,
    input: { name: string; isPublic?: boolean }
  ): Promise<UserProgressBundleDto["activeSaveSlot"]>;
  updateSaveSlot(
    userId: number,
    slotId: number,
    input: { name?: string; isDefault?: boolean; isPublic?: boolean }
  ): Promise<UserProgressBundleDto["activeSaveSlot"]>;
  deleteSaveSlot(userId: number, slotId: number): Promise<void>;
  getUserProgress(userId: number, saveSlotId?: number): Promise<UserProgressBundleDto>;
  upsertEntry(
    userId: number,
    saveSlotId: number | undefined,
    entry: ProgressEntryInputDto
  ): Promise<UserProgressBundleDto>;
  syncProgress(
    userId: number,
    saveSlotId: number | undefined,
    entries: ProgressEntryInputDto[]
  ): Promise<UserProgressBundleDto>;
  getSharedProgress(shareSlug: string): Promise<{
    ownerUsername: string;
    ownerDisplayName: string | null;
    saveSlot: UserProgressBundleDto["activeSaveSlot"];
    entries: UserProgressBundleDto["entries"];
  }>;
}

export type ContactDepartment = "support" | "commercial" | "privacy" | "dmca";

export type MailCategory =
  | "email_verification"
  | "welcome"
  | "password_reset"
  | "account_recovery"
  | "verification_invite"
  | "contact_form"
  | "automated_campaign"
  | "system_other";

export interface SendMailAuditMeta {
  category: MailCategory;
  userId?: number | null;
  department?: ContactDepartment | null;
  language?: string | null;
}

export interface SendMailInput {
  to: string;
  from?: string;
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
  audit?: SendMailAuditMeta;
}

export interface SendMailResult {
  delivered: boolean;
  provider: "smtp" | "resend" | "noop";
  messageId?: string;
}

export interface IMailService {
  isConfigured(): boolean;
  send(input: SendMailInput): Promise<SendMailResult>;
  close?(): Promise<void>;
}

export interface StalwartSyncResult {
  configured: boolean;
  accountsSynced: number;
  messagesSynced: number;
  errors: string[];
}

export interface IStalwartMetricsSyncService {
  isConfigured(): boolean;
  syncNow(): Promise<StalwartSyncResult>;
}

export interface RenderedEmailTemplate {
  subject: string;
  text: string;
  html: string;
}

export interface IEmailTemplateRenderer {
  renderEmailVerification(input: {
    lang?: string;
    username: string;
    displayName?: string | null;
    code: string;
    expiresInMinutes: number;
  }): RenderedEmailTemplate;
  renderWelcome(input: {
    lang?: string;
    username: string;
    displayName?: string | null;
  }): RenderedEmailTemplate;
  renderPasswordReset(input: {
    lang?: string;
    username: string;
    displayName?: string | null;
    code: string;
    expiresInMinutes: number;
  }): RenderedEmailTemplate;
  renderAccountRecovery(input: {
    lang?: string;
    username: string;
    displayName?: string | null;
    code: string;
    expiresInMinutes: number;
  }): RenderedEmailTemplate;
  renderExistingAccountVerificationInvite(input: {
    lang?: string;
    username: string;
    displayName?: string | null;
    verifyUrl: string;
  }): RenderedEmailTemplate;
}

export interface ContactMessageInput {
  name: string;
  email: string;
  department: ContactDepartment;
  subject: string;
  message: string;
  honeypot?: string;
  ip?: string;
}

export interface ContactMessageResult {
  accepted: boolean;
  department: ContactDepartment;
  recipient: string;
  messageId?: string;
}

export interface IContactService {
  submitContactMessage(
    input: ContactMessageInput
  ): Promise<ContactMessageResult>;
}

export interface AutomatedEmailTemplateDto {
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

export interface AutomatedEmailTemplateVariableDto {
  token: string;
  label: string;
  example: string;
}

export interface AutomatedEmailListResultDto {
  templates: AutomatedEmailTemplateDto[];
  totalRecipients: number;
  totalPublishedPins: number;
  testRecipient: string;
  mailConfigured: boolean;
  variables: AutomatedEmailTemplateVariableDto[];
}

export interface AutomatedEmailTestResultDto {
  sent: boolean;
  slug: string;
  to: string;
  subject: string;
  messageId?: string;
  sentAt: number;
}

export interface AutomatedEmailBroadcastResultDto {
  slug: string;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  sentAt: number;
  failures: Array<{ username: string; error: string }>;
}

export interface IAutomatedEmailService {
  listTemplates(): Promise<AutomatedEmailListResultDto>;
  updateTemplate(
    slug: string,
    input: {
      name?: string;
      description?: string;
      subject: string;
      htmlBody: string;
      enabled?: boolean;
    },
    actorUserId: number
  ): Promise<AutomatedEmailTemplateDto>;
  resetTemplate(slug: string, actorUserId: number): Promise<AutomatedEmailTemplateDto>;
  sendTestEmail(
    slug: string,
    actor: { id: number; username: string; displayName: string | null },
    draft?: { subject?: string; htmlBody?: string }
  ): Promise<AutomatedEmailTestResultDto>;
  sendBroadcast(slug: string): Promise<AutomatedEmailBroadcastResultDto>;
}
