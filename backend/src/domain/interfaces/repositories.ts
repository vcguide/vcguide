import type { HealthProbeResult } from "./database.js";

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
  onlineSessionsCount: number;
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

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface IAdminOpsRepository {
  getOverviewCounts(): Promise<AdminOverviewCounts>;
  getDatabaseDiagnostics(): Promise<AdminDatabaseDiagnostics>;
  listErrorLogs(status?: string, limit?: number): Promise<AdminErrorLogItem[]>;
  listErrorLogsPaginated(options?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<AdminErrorLogItem>>;
  resolveErrorLog(id: number): Promise<boolean>;
  updateErrorLogStatus(
    id: number,
    status: "OPEN" | "RESOLVED" | "IGNORED"
  ): Promise<boolean>;
  listUsers(query?: string, limit?: number): Promise<AdminUserItem[]>;
  listUsersPaginated(options?: {
    query?: string;
    status?: string;
    plan?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<AdminUserItem>>;
}

export interface IHealthRepository {
  checkDependencies(): Promise<{
    postgres: HealthProbeResult;
    redis: HealthProbeResult;
  }>;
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
  displayNameUpdatedAt?: number | null;
  usernameUpdatedAt?: number | null;
  emailUpdatedAt?: number | null;
  emailVerifiedAt?: number | null;
  welcomeEmailSentAt?: number | null;
  verificationNudgeSentAt?: number | null;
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

export interface RoleHistoryRecord {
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
  updateRole(
    id: number,
    input: {
      namePt?: string;
      nameEn?: string | null;
      prefix?: string;
      colorHex?: string;
      weight?: number;
      permissions?: string[];
      isDefault?: boolean;
    }
  ): Promise<RoleRecord | null>;
  deleteCustomRole(id: number): Promise<boolean>;
  getUserEffectivePermissions(userId: number): Promise<{
    primaryRole: RoleRecord | null;
    roles: RoleRecord[];
    permissions: string[];
    nearestRoleExpiresAt: number | null;
  }>;
  assignRoleToUser(input: {
    userId: number;
    roleId: number;
    actorUserId: number | null;
    reason?: string | null;
    expiresAt?: number | null;
    makePrimary?: boolean;
  }): Promise<void>;
  revokeRoleFromUser(input: {
    userId: number;
    roleId: number;
    actorUserId: number | null;
    reason?: string | null;
  }): Promise<boolean>;
  listRoleHistory(options?: {
    userId?: number;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<RoleHistoryRecord>>;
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

export interface UserPreferencesRecord {
  userId: number;
  fastLogin: boolean;
  hideFoundPins: boolean;
  defaultMapLayer: string;
  updatedAt: number;
}

export interface AdminUserDetailRecord extends AdminUserItem {
  firstLogin: number | null;
  firstIp: string;
  registeredIp: string;
  ipHistory: IpHistoryEntry[];
  firstPlatform: string;
  lastPlatform: string;
  firstVersion: string;
  lastVersion: string;
  preferredLanguage: string;
  avatarUrl: string | null;
  createdAt: number;
  updatedAt: number;
  roles: Array<{
    roleId: number;
    code: string;
    namePt: string;
    status: string;
    expiresAt: number | null;
  }>;
  stats: {
    activeSessionsCount: number;
    checklistCount: number;
    submissionsCount: number;
  };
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
  pinTips: Array<{
    id: number;
    pinId: number;
    content: string;
    votesCount: number;
    status: string;
    createdAt: number;
  }>;
  videoVotes: Array<{ videoId: number; createdAt: number }>;
  tipVotes: Array<{ tipId: number; createdAt: number }>;
  oauthAccounts: Array<{
    provider: string;
    providerAccountId: string;
    createdAt: number;
  }>;
  roleHistory: Array<{
    roleId: number;
    action: string;
    reason: string | null;
    createdAt: number;
  }>;
  createdOutfits: Array<{
    id: number;
    slug: string;
    titlePt: string;
    characterCode: string;
    status: string;
    createdAt: number;
  }>;
  savedOutfitIds: number[];
  outfitVotes: Array<{ outfitId: number; createdAt: number }>;
  garageVehicleIds: Array<{
    vehicleId: number;
    nickname: string | null;
    ownedAt: number;
  }>;
  easterEggProgress: Array<{
    guideId: number;
    stepId: number;
    completedAt: number;
  }>;
  submittedStoreItems: Array<{
    id: number;
    slug: string;
    namePt: string;
    priceUsd: number;
    status: string;
    createdAt: number;
  }>;
  submittedVehicles: Array<{
    id: number;
    slug: string;
    manufacturer: string;
    modelName: string;
    status: string;
    createdAt: number;
  }>;
  submittedEasterEggGuides: Array<{
    id: number;
    slug: string;
    titlePt: string;
    status: string;
    createdAt: number;
  }>;
  personalNotes?: Array<{
    targetType: string;
    targetSlug: string;
    targetTitle: string | null;
    content: string;
    updatedAt: number;
  }>;
}

export type PersonalNoteTargetType =
  | "pin"
  | "outfit"
  | "vehicle"
  | "easter_egg"
  | "cheat";

export interface PersonalNoteRecord {
  id: number;
  userId: number;
  targetType: PersonalNoteTargetType;
  targetSlug: string;
  targetTitle: string | null;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface IPersonalNoteRepository {
  listByUserId(
    userId: number,
    targetType?: PersonalNoteTargetType
  ): Promise<PersonalNoteRecord[]>;
  upsertNote(input: {
    userId: number;
    targetType: PersonalNoteTargetType;
    targetSlug: string;
    targetTitle?: string | null;
    content: string;
  }): Promise<PersonalNoteRecord>;
  deleteNote(
    userId: number,
    targetType: PersonalNoteTargetType,
    targetSlug: string
  ): Promise<boolean>;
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
  createSessionAndRecordLogin(input: {
    userId: number;
    proxyId: string | null;
    ip: string;
    version: string;
    platform: string;
    userAgent: string | null;
    expiresAt: number;
    loginTime: number;
    fastLogin?: boolean;
  }): Promise<{ session: SessionRecord; user: UserRecord }>;
  getFastLoginPreference(userId: number): Promise<boolean>;
  getUserPreferences(userId: number): Promise<UserPreferencesRecord | null>;
  updatePreferences(input: {
    userId: number;
    preferredLanguage?: string;
    hideFoundPins?: boolean;
    fastLogin?: boolean;
    defaultMapLayer?: string;
    updatedAt: number;
  }): Promise<UserRecord>;
  updateProfile(input: {
    userId: number;
    displayName?: string | null;
    displayNameUpdatedAt?: number | null;
    username?: string;
    usernameUpdatedAt?: number | null;
    email?: string;
    emailUpdatedAt?: number | null;
    emailVerifiedAt?: number | null;
    avatarUrl?: string | null;
    updatedAt: number;
  }): Promise<UserRecord>;
  markEmailVerified(userId: number, verifiedAt: number): Promise<UserRecord>;
  markWelcomeEmailSent(userId: number, sentAt: number): Promise<void>;
  markVerificationNudgeSent(userId: number, sentAt: number): Promise<void>;
  listActiveUsersForEmailCampaign(filter?: {
    onlyUsername?: string;
    onlyUnverified?: boolean;
  }): Promise<UserRecord[]>;
  updatePasswordHash(input: {
    userId: number;
    passwordHash: string;
    updatedAt: number;
  }): Promise<void>;
  exportUserData(userId: number): Promise<UserPersonalDataExport | null>;
  deleteUserById(userId: number): Promise<boolean>;
  getAdminUserDetail(userId: number): Promise<AdminUserDetailRecord | null>;
  updateUserStatus(
    userId: number,
    status: "active" | "pending_verification" | "suspended" | "banned" | "deleted"
  ): Promise<boolean>;
  updateUserPlan(
    userId: number,
    plan: "free" | "vip" | "administration"
  ): Promise<boolean>;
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
  listByUserIdPaginated(
    userId: number,
    options?: { limit?: number; offset?: number }
  ): Promise<PaginatedResult<SessionRecord>>;
  revokeByUuid(sessionUuid: string, logoutTime: number): Promise<boolean>;
  revokeByIdForUser(
    sessionId: number,
    userId: number,
    logoutTime: number
  ): Promise<string | null>;
  listActiveUuidsByUserId(userId: number): Promise<string[]>;
  revokeAllForUser(
    userId: number,
    logoutTime: number,
    excludeSessionUuid?: string
  ): Promise<string[]>;
  rotateSessionUuid(
    sessionUuid: string,
    now: number,
    newExpiresAt: number
  ): Promise<SessionRecord | null>;
  markExpiredSessions(now: number): Promise<number>;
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

export interface AdminPinListFilter {
  status?: string;
  categorySlug?: string;
  regionSlug?: string;
  query?: string;
  limit?: number;
  offset?: number;
}

export interface AdminPinRecord extends PinSummaryRecord {
  howToReachPt?: string | null;
  floridaRefPt?: string | null;
  screenshotUrl?: string | null;
  gamePhotoUrl?: string | null;
  realPhotoUrl?: string | null;
  status: string;
  createdAt: number;
  updatedAt: number;
}

export interface CreateAdminPinInput {
  slug: string;
  titlePt: string;
  titleEn?: string | null;
  descriptionPt?: string | null;
  howToReachPt?: string | null;
  floridaRefPt?: string | null;
  categorySlug: string;
  regionSlug?: string | null;
  x: number;
  y: number;
  elevationHint?: string;
  status?: "published" | "pending" | "archived";
  verified?: boolean;
  screenshotUrl?: string | null;
  gamePhotoUrl?: string | null;
  realPhotoUrl?: string | null;
  createdByUserId?: number | null;
}

export interface UpdateAdminPinInput {
  titlePt?: string;
  titleEn?: string | null;
  descriptionPt?: string | null;
  howToReachPt?: string | null;
  floridaRefPt?: string | null;
  categorySlug?: string;
  regionSlug?: string | null;
  x?: number;
  y?: number;
  elevationHint?: string;
  status?: "published" | "pending" | "archived";
  verified?: boolean;
  screenshotUrl?: string | null;
  gamePhotoUrl?: string | null;
  realPhotoUrl?: string | null;
  updatedByUserId?: number | null;
}

export interface IPinRepository {
  listPublishedPins(): Promise<PinSummaryRecord[]>;
  findPublishedIdBySlug(slug: string): Promise<number | null>;
  findPublishedBySlug(slug: string): Promise<PinDetailRecord | null>;
  findExistingPinIds(pinIds: number[]): Promise<number[]>;
  listCategoryCounts(): Promise<CategoryCountRecord[]>;
  listRegionCounts(): Promise<RegionCountRecord[]>;
  getPinRarityStats(): Promise<{
    totalUsersWithChecklist: number;
    countsByPinId: Record<number, number>;
  }>;
  updatePinMedia(input: UpdatePinMediaInput): Promise<PinDetailRecord | null>;
  listAdminPins(filter?: AdminPinListFilter): Promise<PaginatedResult<AdminPinRecord>>;
  createPin(input: CreateAdminPinInput): Promise<PinDetailRecord>;
  updatePin(id: number, input: UpdateAdminPinInput): Promise<PinDetailRecord | null>;
  archivePin(id: number, updatedByUserId?: number | null): Promise<boolean>;
  deletePinHard(id: number): Promise<boolean>;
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

export interface CreateCheatInput {
  slug: string;
  titlePt: string;
  effectPt: string;
  category: string;
  codePs5?: string | null;
  codeXbox?: string | null;
  codePc?: string | null;
  phoneNumber?: string | null;
  verified?: boolean;
}

export interface UpdateCheatInput {
  titlePt?: string;
  effectPt?: string;
  category?: string;
  codePs5?: string | null;
  codeXbox?: string | null;
  codePc?: string | null;
  phoneNumber?: string | null;
  verified?: boolean;
}

export interface ICheatRepository {
  listAll(): Promise<CheatCodeRecord[]>;
  findBySlug(slug: string): Promise<CheatCodeRecord | null>;
  createCheat(input: CreateCheatInput): Promise<CheatCodeRecord>;
  updateCheat(slug: string, input: UpdateCheatInput): Promise<CheatCodeRecord | null>;
  deleteCheat(slug: string): Promise<boolean>;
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

export type ReviewSubmissionRepoResult =
  | {
      submission: PinSubmissionRecord;
      affectedPinSlug: string | null;
    }
  | { outcome: "already_reviewed" }
  | { outcome: "invalid_payload"; field: string; reason: string }
  | null;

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
  publishDirectPin(input: {
    slug: string;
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
  removeVideoVote(
    videoId: number,
    userId: number
  ): Promise<{
    videoId: number;
    pinSlug: string;
    votesCount: number;
  } | null>;
  deleteVideo(
    videoId: number,
    actorUserId: number,
    isModerator: boolean
  ): Promise<{ pinSlug: string } | null>;
  updateVideo(input: {
    videoId: number;
    actorUserId: number;
    isModerator: boolean;
    titlePt?: string;
    creatorName?: string;
    creatorChannelUrl?: string | null;
    startSeconds?: number;
    provider?: string;
    videoIdParsed?: string;
    originalUrl?: string;
    thumbnailUrl?: string | null;
  }): Promise<{ video: PinVideoRecord; pinSlug: string } | "forbidden" | null>;
  listSubmissions(status?: string): Promise<PinSubmissionRecord[]>;
  findSubmissionById(id: number): Promise<PinSubmissionRecord | null>;
  listSubmissionsPaginated(options?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<PinSubmissionRecord>>;
  listUserSubmissions(userId: number): Promise<PinSubmissionRecord[]>;
  cancelPendingSubmission(submissionId: number, userId: number): Promise<boolean>;
  updateSubmissionAdmin(input: {
    submissionId: number;
    payload?: Record<string, unknown>;
    moderatorNotes?: string | null;
  }): Promise<PinSubmissionRecord | null>;
  deleteSubmissionAdmin(submissionId: number): Promise<boolean>;
  reviewSubmission(input: {
    submissionId: number;
    decision: "approved" | "rejected";
    reviewerUserId: number;
    moderatorNotes?: string | null;
    approvedPinSlug?: string;
  }): Promise<ReviewSubmissionRepoResult>;
  getPublicUserProfile(username: string): Promise<PublicUserProfileRecord | null>;
  listPinTips(pinId: number): Promise<PinTipRecord[]>;
  createPinTip(input: {
    pinId: number;
    userId: number;
    content: string;
    authorUsername?: string | null;
  }): Promise<PinTipRecord>;
  updateTip(
    tipId: number,
    userId: number,
    content: string,
    isModerator?: boolean
  ): Promise<PinTipRecord | null>;
  deleteTip(
    tipId: number,
    actorUserId: number,
    isModerator: boolean
  ): Promise<boolean>;
  incrementTipVotes(
    tipId: number,
    userId?: number
  ): Promise<{
    tipId: number;
    votesCount: number;
  } | null>;
  removeTipVote(
    tipId: number,
    userId: number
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
  userAgentCategory?: string | null;
  botName?: string | null;
  createdAt: number;
}

export interface ITelemetryRepository {
  insertEventsBatch(events: AnalyticsEventInput[]): Promise<number>;
  insertApiRequestLog(log: ApiRequestLogInput): Promise<void>;
  insertApiRequestLogsBatch(logs: ApiRequestLogInput[]): Promise<void>;
  pruneOldLogs(input: {
    analyticsCutoffMs: number;
    apiLogsCutoffMs: number;
  }): Promise<{ deletedAnalytics: number; deletedApiLogs: number }>;
}

export type CharacterCode = "lucia" | "jason" | "unisex";

export interface StoreItemRecord {
  id: number;
  slug: string;
  storePinId: number;
  storePinSlug: string;
  storePinTitlePt: string;
  characterCode: CharacterCode;
  slotCode: string;
  namePt: string;
  nameEn: string | null;
  brandName: string | null;
  priceUsd: number;
  colorNamePt: string | null;
  colorNameEn: string | null;
  imageUrl: string | null;
  unlockRequirementPt: string | null;
  unlockRequirementEn: string | null;
  status: string;
  verified: boolean;
  submittedByUserId: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface OutfitItemDetailRecord {
  id: number;
  storeItemId: number;
  itemSlug: string;
  slotCode: string;
  sortOrder: number;
  namePt: string;
  nameEn: string | null;
  brandName: string | null;
  priceUsd: number;
  colorNamePt: string | null;
  colorNameEn: string | null;
  imageUrl: string | null;
  storePinId: number;
  storePinSlug: string;
  storePinTitlePt: string;
  notesPt: string | null;
  notesEn: string | null;
}

export interface OutfitRecord {
  id: number;
  slug: string;
  authorUserId: number | null;
  authorUsername: string | null;
  characterCode: CharacterCode;
  titlePt: string;
  titleEn: string | null;
  descriptionPt: string | null;
  descriptionEn: string | null;
  styleTag: string;
  totalPriceUsd: number;
  coverImageUrl: string | null;
  imageUrls: string[];
  videoUrl: string | null;
  votesCount: number;
  savesCount: number;
  featured: boolean;
  verified: boolean;
  status: string;
  itemsCount: number;
  storePinSlugs: string[];
  createdAt: number;
  updatedAt: number;
}

export interface OutfitDetailRecord extends OutfitRecord {
  items: OutfitItemDetailRecord[];
}

export interface OutfitListQuery {
  characterCode?: string;
  characterCodes?: CharacterCode[];
  styleTag?: string;
  styleTags?: string[];
  q?: string;
  sort?: "popular" | "recent";
  limit: number;
  offset: number;
}

export interface CreateStoreItemRepoInput {
  slug: string;
  storePinId: number;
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
  status: "pending" | "approved";
  verified: boolean;
  submittedByUserId: number | null;
}

export interface CreateOutfitCustomItemRepoInput {
  slug: string;
  storePinId: number;
  slotCode: string;
  namePt: string;
  nameEn?: string | null;
  brandName?: string | null;
  priceUsd: number;
  colorNamePt?: string | null;
  notesPt?: string | null;
  notesEn?: string | null;
}

export interface CreateOutfitRepoInput {
  slug: string;
  authorUserId: number;
  characterCode: CharacterCode;
  titlePt: string;
  titleEn?: string | null;
  descriptionPt?: string | null;
  descriptionEn?: string | null;
  styleTag: string;
  totalPriceUsd: number;
  coverImageUrl?: string | null;
  imageUrls?: string[];
  videoUrl?: string | null;
  status: "pending" | "approved";
  verified: boolean;
  items: Array<{
    storeItemId: number;
    slotCode: string;
    sortOrder: number;
    notesPt?: string | null;
    notesEn?: string | null;
  }>;
  customItems?: CreateOutfitCustomItemRepoInput[];
}

export interface UpdateOutfitAdminRepoInput {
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

export interface UpdateStoreItemAdminRepoInput {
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

export interface IFashionRepository {
  listStoreItemsByPinId(
    pinId: number,
    filters?: { characterCode?: string; slotCode?: string }
  ): Promise<StoreItemRecord[]>;
  listApprovedStoreItems(filters?: {
    characterCode?: string;
    slotCode?: string;
    q?: string;
  }): Promise<StoreItemRecord[]>;
  findStoreItemsByIds(ids: number[]): Promise<StoreItemRecord[]>;
  createStoreItem(input: CreateStoreItemRepoInput): Promise<StoreItemRecord>;
  updateStoreItem(
    id: number,
    input: UpdateStoreItemAdminRepoInput
  ): Promise<StoreItemRecord | null>;
  deleteStoreItem(id: number): Promise<boolean>;
  listStoreItemsByStatus(
    status: "pending" | "approved" | "rejected"
  ): Promise<StoreItemRecord[]>;
  reviewStoreItem(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<StoreItemRecord | null>;
  listOutfits(query: OutfitListQuery): Promise<PaginatedResult<OutfitRecord>>;
  findOutfitBySlug(slug: string): Promise<OutfitDetailRecord | null>;
  createOutfit(input: CreateOutfitRepoInput): Promise<OutfitDetailRecord>;
  updateOutfit(
    id: number,
    input: UpdateOutfitAdminRepoInput
  ): Promise<OutfitDetailRecord | null>;
  deleteOutfit(id: number): Promise<boolean>;
  listOutfitsByStatus(
    status: "pending" | "approved" | "rejected"
  ): Promise<OutfitRecord[]>;
  reviewOutfit(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<OutfitRecord | null>;
  toggleOutfitVote(
    slug: string,
    userId: number
  ): Promise<{
    outfitId: number;
    slug: string;
    voted: boolean;
    votesCount: number;
  } | null>;
  saveOutfit(
    slug: string,
    userId: number
  ): Promise<{
    outfitId: number;
    slug: string;
    saved: boolean;
    savesCount: number;
  } | null>;
  unsaveOutfit(
    slug: string,
    userId: number
  ): Promise<{
    outfitId: number;
    slug: string;
    saved: boolean;
    savesCount: number;
  } | null>;
  listUserOutfits(userId: number): Promise<{
    created: OutfitRecord[];
    saved: OutfitRecord[];
    liked: OutfitRecord[];
  }>;
}

export interface VehicleLocationRecord {
  id: number;
  pinId: number;
  pinSlug: string;
  pinTitlePt: string;
  regionSlug: string | null;
  x: number;
  y: number;
  spawnType: string;
  conditionPt: string | null;
  conditionEn: string | null;
}

export interface VehicleRecord {
  id: number;
  slug: string;
  manufacturer: string;
  modelName: string;
  vehicleClass: string;
  acquisitionMethod: string;
  priceUsd: number | null;
  topSpeedMph: number | null;
  accelerationScore: number | null;
  handlingScore: number | null;
  keyClonerRequired: boolean;
  wainkCompatible: boolean;
  recommendedModShopPinId: number | null;
  recommendedModShopPinSlug: string | null;
  recommendedModShopTitlePt: string | null;
  imageUrl: string | null;
  imageUrls: string[];
  videoUrl: string | null;
  descriptionPt: string;
  descriptionEn: string | null;
  votesCount: number;
  authorUserId: number | null;
  authorUsername: string | null;
  verified: boolean;
  status: string;
  locations: VehicleLocationRecord[];
  createdAt: number;
  updatedAt: number;
}

export interface VehicleListQuery {
  vehicleClass?: string;
  acquisitionMethod?: string;
  keyClonerRequired?: boolean;
  wainkCompatible?: boolean;
  q?: string;
  limit: number;
  offset: number;
}

export interface GarageEntryRecord {
  vehicleId: number;
  nickname: string | null;
  ownedAt: number;
}

export interface CreateVehicleRepoInput {
  slug: string;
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
  recommendedModShopPinId?: number | null;
  imageUrl?: string | null;
  imageUrls?: string[];
  videoUrl?: string | null;
  descriptionPt: string;
  descriptionEn?: string | null;
  authorUserId: number;
  verified: boolean;
  status: "pending" | "approved";
  locations: Array<{
    pinId: number;
    spawnType: string;
    conditionPt?: string | null;
    conditionEn?: string | null;
  }>;
}

export interface UpdateVehicleAdminRepoInput {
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

export interface IVehicleRepository {
  listVehicles(query: VehicleListQuery): Promise<PaginatedResult<VehicleRecord>>;
  findVehicleBySlug(slug: string): Promise<VehicleRecord | null>;
  listVehiclesByPinId(pinId: number): Promise<VehicleRecord[]>;
  existsVehicleById(vehicleId: number): Promise<boolean>;
  createVehicle(input: CreateVehicleRepoInput): Promise<VehicleRecord>;
  updateVehicle(
    id: number,
    input: UpdateVehicleAdminRepoInput
  ): Promise<VehicleRecord | null>;
  deleteVehicle(id: number): Promise<boolean>;
  listVehiclesByStatus(
    status: "pending" | "approved" | "rejected"
  ): Promise<VehicleRecord[]>;
  reviewVehicle(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<VehicleRecord | null>;
  listUserGarage(userId: number): Promise<GarageEntryRecord[]>;
  listUserGarageVehicles(userId: number): Promise<VehicleRecord[]>;
  listUserLikedVehicles(userId: number): Promise<VehicleRecord[]>;
  toggleVehicleVote(
    slug: string,
    userId: number
  ): Promise<{
    vehicleId: number;
    slug: string;
    voted: boolean;
    votesCount: number;
  } | null>;
  addToGarage(
    userId: number,
    vehicleId: number,
    nickname?: string | null
  ): Promise<GarageEntryRecord>;
  removeFromGarage(userId: number, vehicleId: number): Promise<boolean>;
}

export interface EasterEggStepRecord {
  id: number;
  guideId: number;
  stepOrder: number;
  titlePt: string;
  titleEn: string | null;
  instructionPt: string;
  instructionEn: string | null;
  actionVerb: string;
  requiredItemPt: string | null;
  requiredItemEn: string | null;
  pinId: number | null;
  pinSlug: string | null;
  pinTitlePt: string | null;
  createdAt: number;
}

export interface EasterEggGuideSummaryRecord {
  id: number;
  slug: string;
  pinId: number;
  pinSlug: string;
  pinTitlePt: string;
  categoryCode: string;
  difficulty: string;
  titlePt: string;
  titleEn: string | null;
  summaryPt: string;
  summaryEn: string | null;
  triggerTimeWindow: string | null;
  triggerWeather: string | null;
  chapterRequirementPt: string | null;
  chapterRequirementEn: string | null;
  rewardDescriptionPt: string | null;
  rewardDescriptionEn: string | null;
  coverImageUrl: string | null;
  imageUrls: string[];
  videoUrl: string | null;
  votesCount: number;
  authorUserId: number | null;
  authorUsername: string | null;
  spoilerWarning: boolean;
  verified: boolean;
  status: string;
  stepsCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface EasterEggGuideDetailRecord extends EasterEggGuideSummaryRecord {
  steps: EasterEggStepRecord[];
}

export interface EasterEggListQuery {
  categoryCode?: string;
  difficulty?: string;
  q?: string;
  limit: number;
  offset: number;
}

export interface CreateEasterEggGuideRepoInput {
  slug: string;
  pinId: number;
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
  authorUserId: number;
  spoilerWarning: boolean;
  verified: boolean;
  status: "pending" | "approved";
  steps: Array<{
    titlePt: string;
    titleEn?: string | null;
    instructionPt: string;
    instructionEn?: string | null;
    actionVerb: string;
    requiredItemPt?: string | null;
    requiredItemEn?: string | null;
    pinId?: number | null;
  }>;
}

export interface UpdateEasterEggAdminRepoInput {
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
    actionVerb: string;
    requiredItemPt?: string | null;
    requiredItemEn?: string | null;
    pinId?: number | null;
  }>;
}

export interface CreateEasterEggStepRepoInput {
  guideId: number;
  stepOrder: number;
  titlePt: string;
  titleEn?: string | null;
  instructionPt: string;
  instructionEn?: string | null;
  actionVerb: string;
  requiredItemPt?: string | null;
  requiredItemEn?: string | null;
  pinId?: number | null;
}

export interface UserEasterEggStepProgressRecord {
  guideId: number;
  stepId: number;
  completedAt: number;
}

export interface IEasterEggRepository {
  listGuides(
    query: EasterEggListQuery
  ): Promise<PaginatedResult<EasterEggGuideSummaryRecord>>;
  findGuideBySlug(slug: string): Promise<EasterEggGuideDetailRecord | null>;
  findGuideByPinId(pinId: number): Promise<EasterEggGuideDetailRecord | null>;
  findGuideById(guideId: number): Promise<EasterEggGuideDetailRecord | null>;
  createGuide(
    input: CreateEasterEggGuideRepoInput
  ): Promise<EasterEggGuideDetailRecord>;
  updateGuide(
    id: number,
    input: UpdateEasterEggAdminRepoInput
  ): Promise<EasterEggGuideDetailRecord | null>;
  deleteGuide(id: number): Promise<boolean>;
  listGuidesByStatus(
    status: "pending" | "approved" | "rejected"
  ): Promise<EasterEggGuideSummaryRecord[]>;
  reviewGuide(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<EasterEggGuideSummaryRecord | null>;
  createStep(input: CreateEasterEggStepRepoInput): Promise<EasterEggStepRecord>;
  listUserProgress(userId: number): Promise<UserEasterEggStepProgressRecord[]>;
  listUserLikedGuides(userId: number): Promise<EasterEggGuideSummaryRecord[]>;
  toggleGuideVote(
    slug: string,
    userId: number
  ): Promise<{
    guideId: number;
    slug: string;
    voted: boolean;
    votesCount: number;
  } | null>;
  markStepCompleted(
    userId: number,
    guideId: number,
    stepId: number
  ): Promise<UserEasterEggStepProgressRecord>;
  unmarkStepCompleted(
    userId: number,
    guideId: number,
    stepId: number
  ): Promise<boolean>;
}

export type ProgressDomainType =
  | "track"
  | "collectible_set"
  | "vehicle_collection"
  | "wildlife"
  | "trophy"
  | "challenge"
  | "story_mission"
  | "ending";

export interface SaveSlotRecord {
  id: number;
  userId: number;
  name: string;
  isDefault: boolean;
  shareSlug: string;
  isPublic: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface UserProgressEntryRecord {
  id: number;
  userId: number;
  saveSlotId: number;
  domainType: ProgressDomainType;
  itemSlug: string;
  completedCount: number;
  completed: boolean;
  metadata: Record<string, unknown>;
  updatedAt: number;
}

export interface IProgressRepository {
  ensureDefaultSaveSlot(userId: number): Promise<SaveSlotRecord>;
  listSaveSlots(userId: number): Promise<SaveSlotRecord[]>;
  findSaveSlotById(userId: number, slotId: number): Promise<SaveSlotRecord | null>;
  findSaveSlotByShareSlug(shareSlug: string): Promise<{
    slot: SaveSlotRecord;
    ownerUsername: string;
    ownerDisplayName: string | null;
  } | null>;
  createSaveSlot(input: {
    userId: number;
    name: string;
    shareSlug: string;
    isPublic?: boolean;
  }): Promise<SaveSlotRecord>;
  updateSaveSlot(
    userId: number,
    slotId: number,
    input: { name?: string; isDefault?: boolean; isPublic?: boolean }
  ): Promise<SaveSlotRecord | null>;
  deleteSaveSlot(userId: number, slotId: number): Promise<boolean>;
  listEntries(saveSlotId: number): Promise<UserProgressEntryRecord[]>;
  upsertEntry(input: {
    userId: number;
    saveSlotId: number;
    domainType: ProgressDomainType;
    itemSlug: string;
    completedCount: number;
    completed: boolean;
    metadata?: Record<string, unknown>;
  }): Promise<UserProgressEntryRecord>;
  bulkMergeEntries(
    userId: number,
    saveSlotId: number,
    entries: Array<{
      domainType: ProgressDomainType;
      itemSlug: string;
      completedCount: number;
      completed: boolean;
      metadata?: Record<string, unknown>;
    }>
  ): Promise<UserProgressEntryRecord[]>;
}

export type AuthVerificationPurpose =
  | "email_verification"
  | "password_reset"
  | "account_recovery";

export interface AuthVerificationCodeRecord {
  id: number;
  userId: number;
  purpose: AuthVerificationPurpose;
  codeHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: number;
  consumedAt: number | null;
  createdIp: string | null;
  createdAt: number;
}

export interface IAuthVerificationCodeRepository {
  createAndInvalidatePrevious(input: {
    userId: number;
    purpose: AuthVerificationPurpose;
    codeHash: string;
    maxAttempts: number;
    expiresAt: number;
    createdIp: string | null;
    now: number;
  }): Promise<AuthVerificationCodeRecord>;
  findLatestActive(
    userId: number,
    purpose: AuthVerificationPurpose,
    now: number
  ): Promise<AuthVerificationCodeRecord | null>;
  findLatestByUserAndPurpose(
    userId: number,
    purpose: AuthVerificationPurpose
  ): Promise<AuthVerificationCodeRecord | null>;
  incrementAttempts(id: number): Promise<number>;
  markConsumed(id: number, consumedAt: number): Promise<boolean>;
  invalidateAllForUser(
    userId: number,
    purpose: AuthVerificationPurpose,
    consumedAt: number
  ): Promise<number>;
  deleteExpired(olderThanEpochMs: number): Promise<number>;
}

export type MailLogCategory =
  | "email_verification"
  | "welcome"
  | "password_reset"
  | "account_recovery"
  | "verification_invite"
  | "contact_form"
  | "automated_campaign"
  | "system_other";

export interface MailDeliveryLogInput {
  direction?: "outbound" | "inbound";
  category: MailLogCategory;
  provider: "smtp" | "resend" | "noop";
  status: "delivered" | "failed" | "skipped";
  userId?: number | null;
  fromMailbox?: string | null;
  recipientDomain?: string | null;
  recipientHash?: string | null;
  department?: string | null;
  language?: string | null;
  messageId?: string | null;
  latencyMs: number;
  errorMessage?: string | null;
  createdAt?: number;
}

export interface MailMailboxSnapshotInput {
  stalwartAccountId: string;
  accountEmail: string;
  inboxTotal: number;
  inboxUnread: number;
  sentTotal: number;
  junkTotal: number;
  trashTotal: number;
  draftsTotal: number;
  totalEmails: number;
  lastSyncOk: boolean;
  lastError?: string | null;
  syncedAt: number;
}

export interface MailServerMessageInput {
  stalwartAccountId: string;
  stalwartEmailId: string;
  accountEmail: string;
  direction: "inbound" | "outbound";
  folderRole: "inbox" | "sent" | "junk" | "trash" | "drafts" | "other";
  fromDomain?: string | null;
  toDomain?: string | null;
  isUnread: boolean;
  isJunk: boolean;
  sizeBytes: number;
  receivedAt: number;
  syncedAt: number;
}

export interface IMailObservabilityRepository {
  recordDeliveryLog(input: MailDeliveryLogInput): Promise<void>;
  upsertMailboxSnapshot(input: MailMailboxSnapshotInput): Promise<void>;
  upsertServerMessagesBatch(messages: MailServerMessageInput[]): Promise<number>;
}

export interface AutomatedEmailTemplateRecord {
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

export interface AutomatedEmailRecipientRow {
  userId: number;
  username: string;
  displayName: string | null;
  email: string;
  preferredLanguage: string;
  pinsFound: number;
}

export interface IAutomatedEmailRepository {
  listTemplates(): Promise<AutomatedEmailTemplateRecord[]>;
  findBySlug(slug: string): Promise<AutomatedEmailTemplateRecord | null>;
  updateTemplate(
    slug: string,
    input: {
      name?: string;
      description?: string;
      subject: string;
      htmlBody: string;
      enabled?: boolean;
      updatedByUserId: number;
      updatedAt: number;
    }
  ): Promise<AutomatedEmailTemplateRecord | null>;
  markTestSent(slug: string, sentAt: number): Promise<void>;
  markBroadcastSent(
    slug: string,
    sentAt: number,
    sentCount: number
  ): Promise<void>;
  getPublishedPinsCount(): Promise<number>;
  getUserPinsFound(userId: number): Promise<number>;
  countBroadcastRecipients(): Promise<number>;
  listBroadcastRecipients(): Promise<AutomatedEmailRecipientRow[]>;
}
