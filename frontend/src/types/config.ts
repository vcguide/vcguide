export interface HighlightConfigItem {
  iconKey: string;
  title: string;
  description: string;
}

export interface AdSlotConfigDto {
  enabled: boolean;
  provider: "adsense" | "affiliate";
  adsenseSlotId: string;
  format: "horizontal" | "rectangle" | "fluid";
  minHeightPx: number;
}

export interface AffiliateBannerConfigDto {
  id: string;
  badgePt: string;
  badgeEn?: string;
  titlePt: string;
  titleEn?: string;
  subtitlePt: string;
  subtitleEn?: string;
  ctaPt: string;
  ctaEn?: string;
  href: string;
  accentHex?: string;
  active: boolean;
}

export interface TemporaryAnnouncementConfigDto {
  id: string;
  enabled: boolean;
  startsAt: string;
  expiresAt: string;
}

export interface AppConfigDto {
  version: string;
  brand: {
    name: string;
    shortName: string;
    tagline: string;
    badgeLabel: string;
    heroTitlePrefix: string;
    heroTitleHighlight: string;
    heroDescription: string;
  };
  locale: string;
  seo: {
    titleTemplate: string;
    defaultTitle: string;
    description: string;
    googleSiteVerification?: string;
    bingSiteVerification?: string;
    keywords: string[];
  };
  operationalUrls?: {
    canonicalUrl: string;
    grafanaUrl: string;
  };
  contact?: {
    supportEmail: string;
    commercialEmail: string;
    privacyEmail: string;
    dmcaEmail: string;
  };
  monetization?: {
    adsenseEnabled: boolean;
    adsenseClientId: string;
    consentModeDefaultDenied: boolean;
    adsTxtConfigured: boolean;
    fallbackEnabled?: boolean;
    slots?: Record<string, AdSlotConfigDto>;
    affiliates?: AffiliateBannerConfigDto[];
  };
  features: {
    enableCloudSync: boolean;
    enableVideoGuides: boolean;
    enableCommunitySubmissions: boolean;
    enableRoutes: boolean;
    enableCheats: boolean;
  };
  landing: {
    primaryCtaLabel: string;
    secondaryCtaLabel: string;
    highlights: HighlightConfigItem[];
  };
  social?: {
    discordInviteUrl: string;
    youtubeUrl: string;
    instagramUrl: string;
    xUrl?: string;
    xHandle?: string;
  };
  announcement?: TemporaryAnnouncementConfigDto;
}

export interface AssetIconEntryDto {
  path: string;
  colorHex: string;
  labelPt: string;
}

export interface AssetsConfigDto {
  version: string;
  sprites: {
    baseUrl: string;
    pixelRatio: number;
    atlas1xJson?: string;
    atlas1xImage?: string;
    atlasJson: string;
    atlasImage: string;
  };
  branding: {
    logoLight: string;
    logoDark: string;
    ogFallbackImage: string;
    favicon: string;
  };
  placeholders: {
    videoThumbnail: string;
    pinScreenshot: string;
  };
  icons: Record<string, AssetIconEntryDto>;
}

export interface ThemeConfigDto {
  version: string;
  name: string;
  gradients: {
    sidebarHeader: string;
    primaryCta: string;
    oceanWater: string;
  };
  tokens: {
    backgroundDark: string;
    surfaceDark: string;
    textPrimaryDark: string;
    textMutedDark: string;
    accentPrimary: string;
    accentSecondary: string;
  };
  semantics: {
    editActionColor: string;
    deleteActionColor: string;
    verifiedBadgeColor: string;
    videoBadgeColor: string;
    foundPinOpacity: number;
  };
}

export interface MapTileLayerDto {
  id: string;
  labelPt: string;
  tileUrlTemplate: string;
  tileSize: number;
  minZoom: number;
  maxZoom: number;
  attribution: string;
  default: boolean;
  enabled: boolean;
}

export interface MapConfigDto {
  version: string;
  projection: "planar";
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  planarExtent: {
    minLon: number;
    maxLon: number;
    minLat: number;
    maxLat: number;
  };
  initialView: {
    centerX: number;
    centerY: number;
    zoom: number;
    minZoom: number;
    maxZoom: number;
  };
  clustering: {
    enabled: boolean;
    maxClusterZoom: number;
    radiusPx: number;
  };
  tileLayers: MapTileLayerDto[];
}

export interface RegionConfigItemDto {
  slug: string;
  namePt: string;
  nameEn: string;
  descriptionPt: string;
  centerX: number;
  centerY: number;
  defaultZoom: number;
  sortOrder: number;
}

export interface RegionsConfigDto {
  version: string;
  regions: RegionConfigItemDto[];
}

export interface CategoryOpeningHoursDto {
  labelPt: string;
  labelEn: string;
  badgeType: "24h" | "day" | "night" | "commercial";
}

export interface CategoryConfigItemDto {
  slug: string;
  groupKey: string;
  groupLabelPt: string;
  groupLabelEn?: string;
  namePt: string;
  nameEn: string;
  iconKey: string;
  colorHex: string;
  defaultVisible: boolean;
  isTrackable?: boolean;
  sortOrder: number;
  openingHours?: CategoryOpeningHoursDto;
}

export interface CategoriesConfigDto {
  version: string;
  categories: CategoryConfigItemDto[];
}

export interface VideoProviderItemDto {
  id: string;
  labelPt: string;
  allowedHosts: string[];
  aspectRatio: string;
  embedUrlTemplate: string;
  thumbnailUrlTemplate: string | null;
  supportsTimestamp: boolean;
}

export interface VideoProvidersConfigDto {
  version: string;
  providers: VideoProviderItemDto[];
  creatorAttribution: {
    required: boolean;
    minVotesToFeature: number;
  };
}

export interface PinSeedVideoDto {
  provider: string;
  videoId: string;
  originalUrl: string;
  startSeconds: number;
  titlePt: string;
  creatorName: string;
  creatorChannelUrl?: string;
}

export interface PinSeedItemDto {
  slug: string;
  titlePt: string;
  titleEn?: string;
  descriptionPt: string;
  howToReachPt?: string;
  floridaRefPt?: string;
  categorySlug: string;
  regionSlug: string;
  neighborhoodSlug?: string | null;
  x: number;
  y: number;
  elevationHint: string;
  verified: boolean;
  isTrackable?: boolean;
  isMissable?: boolean;
  chapterTag?: string | null;
  sourceExternalId?: string | null;
  screenshotUrl?: string | null;
  gamePhotoUrl?: string | null;
  realPhotoUrl?: string | null;
  videos?: PinSeedVideoDto[];
}

export interface PinsSeedConfigDto {
  version: string;
  pins: PinSeedItemDto[];
}

export interface PinFeaturePropertiesDto {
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
  neighborhoodSlug?: string | null;
  neighborhoodNamePt?: string | null;
  x: number;
  y: number;
  elevationHint: string;
  verified: boolean;
  isTrackable?: boolean;
  isMissable?: boolean;
  hasVideo: boolean;
  videoCount: number;
}

export interface PinFeatureDto {
  type: "Feature";
  id: number;
  geometry: {
    type: "Point";
    coordinates: [number, number];
  };
  properties: PinFeaturePropertiesDto;
}

export interface PinFeatureCollectionDto {
  type: "FeatureCollection";
  totalCount: number;
  features: PinFeatureDto[];
}

export interface PinTipDto {
  id: number;
  pinId: number;
  content: string;
  votesCount: number;
  authorUsername: string | null;
  createdAt: number;
}

export interface PinVideoDto {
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

export interface PinDetailDto extends PinFeaturePropertiesDto {
  howToReachPt: string | null;
  floridaRefPt: string | null;
  screenshotUrl: string | null;
  gamePhotoUrl?: string | null;
  realPhotoUrl?: string | null;
  gamePhotoAuthorUsername?: string | null;
  realPhotoAuthorUsername?: string | null;
  coordinates: [number, number];
  createdAt: number;
  updatedAt: number;
  videos: PinVideoDto[];
}

export interface AuthRoleDto {
  id?: number;
  code: string;
  namePt: string;
  prefix: string;
  colorHex: string;
  weight?: number;
  permissions?: string[];
}

export interface PaginationMetaDto {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
}

export interface UserPreferencesDto {
  userId: number;
  fastLogin: boolean;
  hideFoundPins: boolean;
  defaultMapLayer: string;
  updatedAt: number;
}

export interface UserSessionDto {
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

export interface AuthUserDto {
  id: number;
  username: string;
  displayName: string | null;
  email: string;
  plan: string;
  status: string;
  avatarUrl?: string | null;
  roleId?: number;
  role?: AuthRoleDto | null;
  preferredLanguage: string;
  displayNameUpdatedAt?: number | null;
  usernameUpdatedAt?: number | null;
  emailUpdatedAt?: number | null;
  emailVerified?: boolean;
  emailVerifiedAt?: number | null;
  lastLogin: number | null;
}

export type PersonalNoteTargetType =
  | "pin"
  | "outfit"
  | "vehicle"
  | "easter_egg"
  | "cheat";

export interface PersonalNoteDto {
  id: number;
  userId: number;
  targetType: PersonalNoteTargetType;
  targetSlug: string;
  targetTitle: string | null;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface LoginResponseDto {
  token?: string;
  expiresAt?: number;
  session?: { expiresAt: number };
  user: AuthUserDto;
  role?: AuthRoleDto | null;
  permissions?: string[];
}

export interface RegisterResponseDto {
  user: AuthUserDto;
  requiresVerification: boolean;
  verificationExpiresInSeconds: number;
  resendCooldownSeconds: number;
}

export interface VerificationCodeDispatchDto {
  sent: boolean;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
}

export interface ResetPasswordResponseDto {
  reset: boolean;
  revokedSessionsCount: number;
}

export interface ChecklistPayloadDto {
  pinIds: number[];
  updatedAt: number;
}

export interface ChecklistSyncResponseDto {
  pinIds: number[];
  mode: "merge" | "replace_cloud" | "cloud_only";
  addedCount: number;
  totalCount: number;
  syncedAt: number;
}

export interface ApiEnvelopeDto<T> {
  ok: true;
  code: string;
  messageKey: string;
  message: string;
  data: T;
  timestamp: number;
}

export interface FashionCharacterMetaDto {
  code: "lucia" | "jason" | "unisex";
  labelPt: string;
  labelEn: string;
  colorHex: string;
}

export interface FashionSlotMetaDto {
  code:
    | "head"
    | "eyewear"
    | "top"
    | "outerwear"
    | "bottom"
    | "footwear"
    | "accessory"
    | "hair"
    | "tattoo";
  labelPt: string;
  labelEn: string;
  sortOrder: number;
}

export interface FashionStoreMetaDto {
  id: string;
  pinSlug: string;
  namePt: string;
  nameEn: string;
  storeType: "clothing" | "footwear" | "salons" | "tattoos";
  brandTag: string;
  priceTier: number;
  specialtyPt: string;
  specialtyEn: string;
}

export interface FashionMetaSnapshotDto {
  version: string;
  characters: FashionCharacterMetaDto[];
  slots: FashionSlotMetaDto[];
  stores: FashionStoreMetaDto[];
}

export interface VehicleClassMetaDto {
  code:
    | "super"
    | "sports"
    | "muscle"
    | "suv"
    | "motorcycle"
    | "boat"
    | "aircraft"
    | "offroad"
    | "compact";
  labelPt: string;
  labelEn: string;
  colorHex: string;
}

export interface VehicleAcquisitionMethodMetaDto {
  code: "street_steal" | "dealership" | "secret_spawn" | "mission_reward" | "rental";
  labelPt: string;
  labelEn: string;
}

export interface VehicleBuildMetaDto {
  slug: string;
  vehicleSlug: string;
  titlePt: string;
  titleEn?: string | null;
  purposeTag: string;
  totalUpgradeUsd: number;
  authorName: string;
  modShopPinSlug: string;
  partsPt: string[];
  notesPt: string;
}

export interface VehicleBestForMetaDto {
  code: string;
  titlePt: string;
  titleEn?: string | null;
  descriptionPt: string;
  winnerVehicleSlug: string;
  runnerUpSlugs: string[];
  reasonPt: string;
}

export interface VehiclesMetaSnapshotDto {
  version: string;
  classes: VehicleClassMetaDto[];
  acquisitionMethods: VehicleAcquisitionMethodMetaDto[];
  builds?: VehicleBuildMetaDto[];
  bestCarFor?: VehicleBestForMetaDto[];
}

export interface EasterEggCategoryMetaDto {
  code: "myth" | "reference" | "ufo" | "secret_event" | "underwater";
  labelPt: string;
  labelEn: string;
  colorHex: string;
}

export interface EasterEggDifficultyMetaDto {
  code: "easy" | "medium" | "hard" | "secret";
  labelPt: string;
  labelEn: string;
  colorHex: string;
}

export interface EasterEggsMetaSnapshotDto {
  version: string;
  categories: EasterEggCategoryMetaDto[];
  difficulties: EasterEggDifficultyMetaDto[];
}

export interface PublicConfigSnapshotDto {
  app: AppConfigDto;
  theme: ThemeConfigDto;
  map: MapConfigDto;
  regions: RegionsConfigDto;
  categories: CategoriesConfigDto;
  videoProviders: VideoProvidersConfigDto;
  fashionMeta?: FashionMetaSnapshotDto;
  vehiclesMeta?: VehiclesMetaSnapshotDto;
  easterEggsMeta?: EasterEggsMetaSnapshotDto;
}

export interface InvalidParamDto {
  name: string;
  reason: string;
}

export interface ProblemDetailsDto {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: string;
  messageKey?: string;
  instance: string;
  incidentId: string;
  timestamp: number;
  invalidParams?: InvalidParamDto[];
  context?: Record<string, unknown>;
  errors?: unknown;
}

export interface OptimizedRouteStopDto {
  order: number;
  id: number;
  slug: string;
  titlePt: string;
  categorySlug: string;
  categoryNamePt: string;
  regionNamePt?: string | null;
  x: number;
  y: number;
  coordinates: [number, number];
}

export interface RouteNearbySuggestionDto {
  id: number;
  slug: string;
  titlePt: string;
  categorySlug: string;
  categoryNamePt: string;
  regionNamePt?: string | null;
  x: number;
  y: number;
  coordinates: [number, number];
  distanceToRoute: number;
}

export interface OptimizedRouteResponseDto {
  totalDistance: number;
  estimatedDriveSeconds?: number;
  usedDirectFallback?: boolean;
  stopsCount: number;
  stops: OptimizedRouteStopDto[];
  lineCoordinates: Array<[number, number]>;
  nearbySuggestions?: RouteNearbySuggestionDto[];
}

export interface CheatCodeDto {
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
}

export interface CheatsSeedConfigDto {
  version: string;
  cheats: Array<Omit<CheatCodeDto, "id">>;
}

export interface PinSubmissionDto {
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

export interface PublicUserProfileDto {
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

export interface NeighborhoodConfigItemDto {
  slug: string;
  regionSlug: string;
  countyCode: string;
  countyNamePt: string;
  namePt: string;
  nameEn: string;
  isCounty?: boolean;
  tier?: "county" | "city" | "district";
  parentCitySlug?: string | null;
  parentCityNamePt?: string | null;
  rings: Array<Array<[number, number]>>;
  bbox: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  centerX: number;
  centerY: number;
  areaScore: number;
  sortOrder: number;
}

export interface NeighborhoodsConfigDto {
  version: string;
  neighborhoods: NeighborhoodConfigItemDto[];
}

export interface NeighborhoodGeoJsonFeaturePropertiesDto {
  id: number;
  slug: string;
  regionSlug: string;
  countyCode: string;
  countyNamePt: string;
  namePt: string;
  nameEn: string;
  isCounty: boolean;
  tier?: "county" | "city" | "district";
  parentCitySlug?: string | null;
  parentCityNamePt?: string | null;
  centerCoordinates: [number, number];
  areaScore: number;
  totalPins: number;
  trackablePins: number;
}

export interface NeighborhoodGeoJsonFeatureDto {
  type: "Feature";
  id: number;
  geometry: {
    type: "MultiPolygon";
    coordinates: Array<Array<Array<[number, number]>>>;
  };
  properties: NeighborhoodGeoJsonFeaturePropertiesDto;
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

export type ProgressDomainType =
  | "track"
  | "collectible_set"
  | "vehicle_collection"
  | "wildlife"
  | "trophy"
  | "challenge"
  | "story_mission"
  | "ending";

export interface ProgressTrackItemDto {
  slug: string;
  section: "main_100" | "extra" | "missable";
  titlePt: string;
  titleEn?: string;
  descriptionPt: string;
  chapterNumber?: number | null;
  isMissable?: boolean;
  isTimed?: boolean;
  spoilerWarning?: boolean;
  estimatedHours?: number;
  targetCount: number;
  linkedCategorySlug?: string | null;
  linkedPinSlug?: string | null;
  sortOrder?: number;
}

export interface CollectibleSetItemDto {
  slug: string;
  titlePt: string;
  titleEn?: string;
  categorySlug: string;
  totalItems: number;
  requiredFor100: number;
  isMissable?: boolean;
  rewardPt: string;
  sortOrder?: number;
}

export interface VehicleCollectionItemDto {
  slug: string;
  groupCode: "classes" | "standout";
  titlePt: string;
  titleEn?: string;
  descriptionPt: string;
  vehicleClass: string;
  targetCount: number;
  rewardPt: string;
  linkedCategorySlug?: string | null;
  sortOrder?: number;
}

export interface WildlifeSpeciesItemDto {
  slug: string;
  taxonGroup:
    | "mammal"
    | "bird"
    | "reptile"
    | "fish"
    | "marine"
    | "amphibian"
    | "domestic";
  namePt: string;
  nameEn?: string;
  habitatPt: string;
  regionSlugs: string[];
  activeTime: string;
  huntable?: boolean;
  fishable?: boolean;
  requiredFor100?: boolean;
  linkedCategorySlug?: string | null;
}

export interface TrophyItemDto {
  slug: string;
  tier: "platinum" | "gold" | "silver" | "bronze";
  titlePt: string;
  titleEn?: string;
  descriptionPt: string;
  guidePt: string;
  iconUrl?: string | null;
  psnPoints?: number;
  xboxGamerscore?: number;
  isHidden?: boolean;
  isMissable?: boolean;
  chapterTag?: string | null;
  linkedCategorySlug?: string | null;
  linkedPinSlug?: string | null;
  sortOrder?: number;
}

export interface ChallengeItemDto {
  slug: string;
  categoryCode: string;
  categoryNamePt: string;
  titlePt: string;
  titleEn?: string;
  descriptionPt: string;
  targetCount: number;
  rewardPt: string;
  linkedCategorySlug?: string | null;
  linkedPinSlug?: string | null;
}

export interface StoryMissionItemDto {
  slug: string;
  number: number;
  titlePt: string;
  titleEn?: string;
  protagonist: "jason" | "lucia" | "both" | "any";
  summaryPt: string;
  summaryEn?: string;
  isMissable?: boolean;
  isPointOfNoReturn?: boolean;
  isDecision?: boolean;
  spoilerWarning?: boolean;
  regionSlug?: string;
  pinSlug?: string;
  rewardPt?: string;
}

export interface StoryChapterItemDto {
  slug: string;
  chapterNumber: number;
  anchorId: string;
  legacyAnchorId?: string;
  titlePt: string;
  titleEn?: string;
  subtitlePt: string;
  subtitleEn?: string;
  regionPt: string;
  regionEn?: string;
  estimatedHoursLabel: string;
  totalMissionsCount: number;
  pointOfNoReturnWarningPt?: string;
  summaryPt: string;
  summaryEn?: string;
  spoilerWarning?: boolean;
  missions: StoryMissionItemDto[];
}

export interface StoryEndingFactorItemDto {
  slug: string;
  titlePt: string;
  titleEn?: string;
  requirementPt: string;
  requirementEn?: string;
  tipPt: string;
  spoilerWarning?: boolean;
}

export interface StoryEndingItemDto {
  slug: string;
  pathKey: "bridge" | "penthouse";
  pathLabelPt: string;
  titlePt: string;
  titleEn?: string;
  badgePt: string;
  conditionsPt: string[];
  summaryPt: string;
  trophyImpactPt?: string;
  isRecommended?: boolean;
  spoilerWarning?: boolean;
}

export interface StoryEndingsConfigDto {
  overviewPt: string;
  decisionMissionPt: string;
  rewindNotePt: string;
  factors: StoryEndingFactorItemDto[];
  endings: StoryEndingItemDto[];
}

export interface ProgressCatalogDto {
  version: string;
  summary: {
    totalRequiredFor100: number;
    totalExtras: number;
    totalMissables: number;
    estimatedHours100: number;
    storyHoursLabel: string;
    storyPlusSideHoursLabel: string;
  };
  tracks: ProgressTrackItemDto[];
  collectibleSets: CollectibleSetItemDto[];
  vehicleCollections: VehicleCollectionItemDto[];
  wildlife: WildlifeSpeciesItemDto[];
  trophies: TrophyItemDto[];
  trophyRoadmap?: Array<{
    titlePt: string;
    titleEn?: string;
    hoursLabel: string;
    descriptionPt: string;
  }>;
  challenges: ChallengeItemDto[];
  storyChapters?: StoryChapterItemDto[];
  storyEndings?: StoryEndingsConfigDto;
}

export interface SaveSlotDto {
  id: number;
  name: string;
  isDefault: boolean;
  shareSlug: string;
  isPublic: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ProgressEntryInputDto {
  domainType: ProgressDomainType;
  itemSlug: string;
  completedCount: number;
  completed: boolean;
  metadata?: Record<string, unknown>;
}

export interface ProgressEntryDto {
  domainType: ProgressDomainType;
  itemSlug: string;
  completedCount: number;
  completed: boolean;
  metadata: Record<string, unknown>;
  updatedAt: number;
}

export interface UserProgressBundleDto {
  activeSaveSlot: SaveSlotDto;
  saveSlots: SaveSlotDto[];
  entries: ProgressEntryDto[];
  checklistCount: number;
  garageVehicleIds: number[];
}

export interface SharedProgressDto {
  ownerUsername: string;
  ownerDisplayName: string | null;
  saveSlot: SaveSlotDto;
  entries: ProgressEntryDto[];
}
