import { z } from "zod";

export const AdSlotConfigSchema = z.object({
  enabled: z.boolean().default(true),
  provider: z.enum(["adsense", "affiliate"]).default("adsense"),
  adsenseSlotId: z.string().default(""),
  format: z.enum(["horizontal", "rectangle", "fluid"]).default("horizontal"),
  minHeightPx: z.number().int().positive().default(100),
});

export const AffiliateBannerConfigSchema = z.object({
  id: z.string().min(1),
  badgePt: z.string().min(1),
  badgeEn: z.string().optional(),
  titlePt: z.string().min(1),
  titleEn: z.string().optional(),
  subtitlePt: z.string().min(1),
  subtitleEn: z.string().optional(),
  ctaPt: z.string().min(1),
  ctaEn: z.string().optional(),
  href: z.string().min(1),
  accentHex: z.string().default("#ec4899"),
  active: z.boolean().default(true),
});

  const MonetizationSchemaDefault = {
    adsenseEnabled: false,
    adsenseClientId: "",
    consentModeDefaultDenied: true,
    adsTxtConfigured: false,
    fallbackEnabled: true,
    slots: {} as Record<string, z.infer<typeof AdSlotConfigSchema>>,
    affiliates: [] as z.infer<typeof AffiliateBannerConfigSchema>[],
  };

export const AppConfigSchema = z.object({
  version: z.string(),
  brand: z.object({
    name: z.string(),
    shortName: z.string(),
    tagline: z.string(),
    badgeLabel: z.string(),
    heroTitlePrefix: z.string(),
    heroTitleHighlight: z.string(),
    heroDescription: z.string(),
  }),
  locale: z.string(),
  seo: z.object({
    titleTemplate: z.string(),
    defaultTitle: z.string(),
    description: z.string(),
    googleSiteVerification: z.string().optional(),
    bingSiteVerification: z.string().optional(),
    keywords: z.array(z.string()),
  }),
  pagination: z.object({
    defaultPageSize: z.number().int().positive(),
    maxPageSize: z.number().int().positive(),
  }),
  rateLimits: z.object({
    publicWindowSeconds: z.number().int().positive(),
    publicMaxRequests: z.number().int().positive(),
    submissionWindowSeconds: z.number().int().positive(),
    submissionMaxRequests: z.number().int().positive(),
    authLoginIpWindowSeconds: z.number().int().positive().default(900),
    authLoginIpMaxRequests: z.number().int().positive().default(30),
    authLoginAccountWindowSeconds: z.number().int().positive().default(900),
    authLoginAccountMaxRequests: z.number().int().positive().default(10),
    authRegisterWindowSeconds: z.number().int().positive().default(3600),
    authRegisterMaxRequests: z.number().int().positive().default(5),
    passwordChangeWindowSeconds: z.number().int().positive().default(900),
    passwordChangeMaxRequests: z.number().int().positive().default(5),
    dataExportWindowSeconds: z.number().int().positive().default(3600),
    dataExportMaxRequests: z.number().int().positive().default(3),
    accountDeleteWindowSeconds: z.number().int().positive().default(3600),
    accountDeleteMaxRequests: z.number().int().positive().default(3),
    routePlanWindowSeconds: z.number().int().positive().default(60),
    routePlanMaxRequests: z.number().int().positive().default(30),
    telemetryWindowSeconds: z.number().int().positive().default(60),
    telemetryMaxRequests: z.number().int().positive().default(60),
    tipSubmitWindowSeconds: z.number().int().positive().default(3600),
    tipSubmitMaxRequests: z.number().int().positive().default(10),
    voteWindowSeconds: z.number().int().positive().default(60),
    voteMaxRequests: z.number().int().positive().default(3),
  }),
  authVerification: z
    .object({
      codeLength: z.number().int().min(4).max(10).default(6),
      ttlSeconds: z.number().int().min(60).max(3600).default(900),
      maxAttempts: z.number().int().min(1).max(20).default(5),
      resendCooldownSeconds: z.number().int().min(10).max(600).default(60),
      rateLimitWindowSeconds: z.number().int().min(60).max(86400).default(900),
      rateLimitMaxRequests: z.number().int().min(1).max(50).default(5),
    })
    .default({
      codeLength: 6,
      ttlSeconds: 900,
      maxAttempts: 5,
      resendCooldownSeconds: 60,
      rateLimitWindowSeconds: 900,
      rateLimitMaxRequests: 5,
    }),
  telemetry: z
    .object({
      analyticsRetentionDays: z.number().int().positive().default(90),
      apiLogsRetentionDays: z.number().int().positive().default(30),
    })
    .default({ analyticsRetentionDays: 90, apiLogsRetentionDays: 30 }),
  operationalUrls: z
    .object({
      canonicalUrl: z.string().default("https://vcguide.com.br"),
      grafanaUrl: z.string().default("https://grafana.vcguide.com.br"),
    })
    .default({
      canonicalUrl: "https://vcguide.com.br",
      grafanaUrl: "https://grafana.vcguide.com.br",
    }),
  contact: z
    .object({
      supportEmail: z.string().default("contato@vcguide.com.br"),
      commercialEmail: z.string().default("comercial@vcguide.com.br"),
      privacyEmail: z.string().default("privacidade@vcguide.com.br"),
      dmcaEmail: z.string().default("dmca@vcguide.com.br"),
    })
    .default({
      supportEmail: "contato@vcguide.com.br",
      commercialEmail: "comercial@vcguide.com.br",
      privacyEmail: "privacidade@vcguide.com.br",
      dmcaEmail: "dmca@vcguide.com.br",
    }),
  monetization: z
    .object({
      adsenseEnabled: z.boolean().default(false),
      adsenseClientId: z.string().default(""),
      consentModeDefaultDenied: z.boolean().default(true),
      adsTxtConfigured: z.boolean().default(false),
      fallbackEnabled: z.boolean().default(true),
      slots: z.record(z.string(), AdSlotConfigSchema).default({}),
      affiliates: z.array(AffiliateBannerConfigSchema).default([]),
    })
    .default(MonetizationSchemaDefault),
  features: z.object({
    enableCloudSync: z.boolean(),
    enableVideoGuides: z.boolean(),
    enableCommunitySubmissions: z.boolean(),
    enableRoutes: z.boolean(),
    enableCheats: z.boolean(),
  }),
  landing: z.object({
    primaryCtaLabel: z.string(),
    secondaryCtaLabel: z.string(),
    highlights: z.array(
      z.object({
        iconKey: z.string(),
        title: z.string(),
        description: z.string(),
      })
    ),
  }),
  social: z.object({
    discordInviteUrl: z.string(),
    youtubeUrl: z.string(),
    instagramUrl: z.string(),
    xUrl: z.string().default("https://x.com/vcguidemaps"),
    xHandle: z.string().default("@vcguidemaps"),
  }),
  announcement: z
    .object({
      id: z.string().min(1),
      enabled: z.boolean().default(false),
      startsAt: z.string().datetime(),
      expiresAt: z.string().datetime(),
    })
    .optional(),
});

export const MapConfigSchema = z.object({
  version: z.string(),
  projection: z.literal("planar"),
  bounds: z.object({
    minX: z.number(),
    maxX: z.number(),
    minY: z.number(),
    maxY: z.number(),
  }),
  planarExtent: z.object({
    minLon: z.number(),
    maxLon: z.number(),
    minLat: z.number(),
    maxLat: z.number(),
  }),
  initialView: z.object({
    centerX: z.number(),
    centerY: z.number(),
    zoom: z.number(),
    minZoom: z.number(),
    maxZoom: z.number(),
  }),
  clustering: z.object({
    enabled: z.boolean(),
    maxClusterZoom: z.number(),
    radiusPx: z.number(),
  }),
  tileLayers: z.array(
    z.object({
      id: z.string(),
      labelPt: z.string(),
      tileUrlTemplate: z.string(),
      tileSize: z.number().int().positive(),
      minZoom: z.number().int().min(0),
      maxZoom: z.number().int().positive(),
      attribution: z.string(),
      default: z.boolean(),
      enabled: z.boolean(),
    })
  ),
});

export const AssetsConfigSchema = z.object({
  version: z.string(),
  sprites: z.object({
    baseUrl: z.string(),
    pixelRatio: z.number().int().positive(),
    atlas1xJson: z.string().optional(),
    atlas1xImage: z.string().optional(),
    atlasJson: z.string(),
    atlasImage: z.string(),
  }),
  branding: z.object({
    logoLight: z.string(),
    logoDark: z.string(),
    ogFallbackImage: z.string(),
    favicon: z.string(),
  }),
  placeholders: z.object({
    videoThumbnail: z.string(),
    pinScreenshot: z.string(),
  }),
  icons: z.record(
    z.string(),
    z.object({
      path: z.string(),
      colorHex: z.string(),
      labelPt: z.string(),
    })
  ),
});

export const ThemeConfigSchema = z.object({
  version: z.string(),
  name: z.string(),
  gradients: z.object({
    sidebarHeader: z.string(),
    primaryCta: z.string(),
    oceanWater: z.string(),
  }),
  tokens: z.object({
    backgroundDark: z.string(),
    surfaceDark: z.string(),
    textPrimaryDark: z.string(),
    textMutedDark: z.string(),
    accentPrimary: z.string(),
    accentSecondary: z.string(),
  }),
  semantics: z.object({
    editActionColor: z.string(),
    deleteActionColor: z.string(),
    verifiedBadgeColor: z.string(),
    videoBadgeColor: z.string(),
    foundPinOpacity: z.number().min(0).max(1),
  }),
});

export const RegionsConfigSchema = z.object({
  version: z.string(),
  regions: z.array(
    z.object({
      slug: z.string(),
      namePt: z.string(),
      nameEn: z.string(),
      descriptionPt: z.string(),
      centerX: z.number(),
      centerY: z.number(),
      defaultZoom: z.number(),
      sortOrder: z.number().int(),
    })
  ),
});

export const CategoriesConfigSchema = z.object({
  version: z.string(),
  categories: z.array(
    z.object({
      slug: z.string(),
      groupKey: z.string(),
      groupLabelPt: z.string(),
      groupLabelEn: z.string().optional(),
      namePt: z.string(),
      nameEn: z.string(),
      iconKey: z.string(),
      colorHex: z.string(),
      defaultVisible: z.boolean(),
      isTrackable: z.boolean().default(true),
      sortOrder: z.number().int(),
      openingHours: z
        .object({
          labelPt: z.string(),
          labelEn: z.string(),
          badgeType: z.enum(["24h", "day", "night", "commercial"]),
        })
        .optional(),
    })
  ),
});

export const VideoProvidersConfigSchema = z.object({
  version: z.string(),
  providers: z.array(
    z.object({
      id: z.string(),
      labelPt: z.string(),
      allowedHosts: z.array(z.string()),
      aspectRatio: z.string(),
      embedUrlTemplate: z.string(),
      thumbnailUrlTemplate: z.string().nullable(),
      supportsTimestamp: z.boolean(),
    })
  ),
  creatorAttribution: z.object({
    required: z.boolean(),
    minVotesToFeature: z.number().int().min(0),
  }),
});

export const RolesConfigSchema = z.object({
  version: z.string(),
  roles: z.array(
    z.object({
      code: z.string(),
      namePt: z.string(),
      nameEn: z.string(),
      prefix: z.string(),
      colorHex: z.string(),
      weight: z.number().int(),
      permissions: z.array(z.string()),
      isSystem: z.boolean(),
      isDefault: z.boolean(),
    })
  ),
});

export const EnumsConfigSchema = z.object({
  version: z.string(),
  enums: z.record(
    z.string(),
    z.array(
      z.object({
        value: z.string(),
        labelPt: z.string(),
      })
    )
  ),
});

export const PinSeedVideoSchema = z.object({
  provider: z.string(),
  videoId: z.string(),
  originalUrl: z.string(),
  startSeconds: z.number().int().min(0).default(0),
  titlePt: z.string(),
  creatorName: z.string(),
  creatorChannelUrl: z.string().optional(),
});

export const PinSeedItemSchema = z.object({
  slug: z.string(),
  titlePt: z.string(),
  titleEn: z.string().optional(),
  descriptionPt: z.string(),
  howToReachPt: z.string().optional(),
  floridaRefPt: z.string().optional(),
  categorySlug: z.string(),
  regionSlug: z.string(),
  neighborhoodSlug: z.string().nullable().optional(),
  x: z.number(),
  y: z.number(),
  elevationHint: z.string().default("ground"),
  verified: z.boolean().default(false),
  isTrackable: z.boolean().default(true),
  isMissable: z.boolean().default(false),
  chapterTag: z.string().nullable().optional(),
  sourceExternalId: z.string().nullable().optional(),
  screenshotUrl: z.string().nullable().optional(),
  gamePhotoUrl: z.string().nullable().optional(),
  realPhotoUrl: z.string().nullable().optional(),
  videos: z.array(PinSeedVideoSchema).optional(),
});

export const PinsSeedConfigSchema = z.object({
  version: z.string(),
  pins: z.array(PinSeedItemSchema),
});

export const CheatSeedItemSchema = z.object({
  slug: z.string(),
  titlePt: z.string(),
  effectPt: z.string(),
  category: z.string(),
  codePs5: z.string().nullable().optional(),
  codeXbox: z.string().nullable().optional(),
  codePc: z.string().nullable().optional(),
  phoneNumber: z.string().nullable().optional(),
  verified: z.boolean().default(false),
});

export const CheatsSeedConfigSchema = z.object({
  version: z.string(),
  cheats: z.array(CheatSeedItemSchema),
});

export const RoadNodeSchema = z.object({
  id: z.string(),
  x: z.number(),
  y: z.number(),
  label: z.string().optional(),
  region: z.string().optional(),
});

const RoadEdgeTypeEnum = z.enum(["highway", "bridge", "avenue", "street", "dirt"]);

export const RoadEdgeSchema = z
  .object({
    from: z.string(),
    to: z.string(),
    type: RoadEdgeTypeEnum.optional(),
    kind: RoadEdgeTypeEnum.optional(),
    weightFactor: z.number().positive().default(1.0),
  })
  .transform((edge) => ({
    from: edge.from,
    to: edge.to,
    type: edge.type ?? edge.kind ?? "avenue",
    weightFactor: edge.weightFactor,
  }));

export const RoadNetworkConfigSchema = z.object({
  version: z.string(),
  nodes: z.array(RoadNodeSchema),
  edges: z.array(RoadEdgeSchema),
});

export const FashionCharacterCodeEnum = z.enum(["lucia", "jason", "unisex"]);
export const FashionSlotCodeEnum = z.enum([
  "head",
  "eyewear",
  "top",
  "outerwear",
  "bottom",
  "footwear",
  "accessory",
  "hair",
  "tattoo",
]);
export const ModerationStatusEnum = z.enum(["pending", "approved", "rejected"]);

export const FashionCharacterSchema = z.object({
  code: FashionCharacterCodeEnum,
  labelPt: z.string(),
  labelEn: z.string(),
  colorHex: z.string(),
});

export const FashionSlotSchema = z.object({
  code: FashionSlotCodeEnum,
  labelPt: z.string(),
  labelEn: z.string(),
  sortOrder: z.number().int().positive(),
});

export const FashionStoreSchema = z.object({
  id: z.string(),
  pinSlug: z.string(),
  namePt: z.string(),
  nameEn: z.string(),
  storeType: z.enum(["clothing", "footwear", "salons", "tattoos"]),
  brandTag: z.string(),
  priceTier: z.number().int().min(1).max(3),
  specialtyPt: z.string(),
  specialtyEn: z.string(),
});

export const StoreItemSeedSchema = z.object({
  slug: z.string(),
  storePinSlug: z.string(),
  characterCode: FashionCharacterCodeEnum,
  slotCode: FashionSlotCodeEnum,
  namePt: z.string(),
  nameEn: z.string().nullable().optional(),
  brandName: z.string().nullable().optional(),
  priceUsd: z.number().int().nonnegative().default(0),
  colorNamePt: z.string().nullable().optional(),
  colorNameEn: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  unlockRequirementPt: z.string().nullable().optional(),
  unlockRequirementEn: z.string().nullable().optional(),
  verified: z.boolean().default(false),
});

export const OutfitItemSeedSchema = z.object({
  itemSlug: z.string(),
  slotCode: FashionSlotCodeEnum,
  sortOrder: z.number().int().nonnegative().default(0),
  notesPt: z.string().nullable().optional(),
  notesEn: z.string().nullable().optional(),
});

export const OutfitSeedSchema = z.object({
  slug: z.string(),
  characterCode: FashionCharacterCodeEnum,
  titlePt: z.string(),
  titleEn: z.string().nullable().optional(),
  descriptionPt: z.string().nullable().optional(),
  descriptionEn: z.string().nullable().optional(),
  styleTag: z.string().default("streetwear"),
  totalPriceUsd: z.number().int().nonnegative().default(0),
  coverImageUrl: z.string().nullable().optional(),
  featured: z.boolean().default(false),
  verified: z.boolean().default(false),
  status: ModerationStatusEnum.default("approved"),
  items: z.array(OutfitItemSeedSchema).min(1),
});

export const FashionConfigSchema = z.object({
  version: z.string(),
  characters: z.array(FashionCharacterSchema).min(1),
  slots: z.array(FashionSlotSchema).min(1),
  stores: z.array(FashionStoreSchema),
  items: z.array(StoreItemSeedSchema),
  outfits: z.array(OutfitSeedSchema),
});

export const VehicleClassEnum = z.enum([
  "super",
  "sports",
  "muscle",
  "suv",
  "motorcycle",
  "boat",
  "aircraft",
  "offroad",
  "compact",
]);

export const VehicleAcquisitionMethodEnum = z.enum([
  "street_steal",
  "dealership",
  "secret_spawn",
  "mission_reward",
  "rental",
]);

export const VehicleSpawnTypeEnum = z.enum([
  "fixed",
  "random_traffic",
  "dealership",
  "mission",
  "mod_shop",
]);

export const VehicleClassMetaSchema = z.object({
  code: VehicleClassEnum,
  labelPt: z.string(),
  labelEn: z.string(),
  colorHex: z.string(),
});

export const VehicleAcquisitionMethodMetaSchema = z.object({
  code: VehicleAcquisitionMethodEnum,
  labelPt: z.string(),
  labelEn: z.string(),
});

export const VehicleLocationSeedSchema = z.object({
  pinSlug: z.string(),
  spawnType: VehicleSpawnTypeEnum.default("fixed"),
  conditionPt: z.string().nullable().optional(),
  conditionEn: z.string().nullable().optional(),
});

export const VehicleSeedSchema = z.object({
  slug: z.string(),
  manufacturer: z.string(),
  modelName: z.string(),
  vehicleClass: VehicleClassEnum,
  acquisitionMethod: VehicleAcquisitionMethodEnum.default("street_steal"),
  priceUsd: z.number().int().nonnegative().nullable().optional(),
  topSpeedMph: z.number().int().nonnegative().nullable().optional(),
  accelerationScore: z.number().int().min(1).max(100).nullable().optional(),
  handlingScore: z.number().int().min(1).max(100).nullable().optional(),
  keyClonerRequired: z.boolean().default(false),
  wainkCompatible: z.boolean().default(false),
  recommendedModShopPinSlug: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  descriptionPt: z.string(),
  descriptionEn: z.string().nullable().optional(),
  verified: z.boolean().default(false),
  locations: z.array(VehicleLocationSeedSchema),
});

export const VehicleBuildSeedSchema = z.object({
  slug: z.string(),
  vehicleSlug: z.string(),
  titlePt: z.string(),
  titleEn: z.string().nullable().optional(),
  purposeTag: z.string(),
  totalUpgradeUsd: z.number().int().nonnegative().default(0),
  authorName: z.string(),
  modShopPinSlug: z.string(),
  partsPt: z.array(z.string()),
  notesPt: z.string(),
});

export const VehicleBestForSchema = z.object({
  code: z.string(),
  titlePt: z.string(),
  titleEn: z.string().nullable().optional(),
  descriptionPt: z.string(),
  winnerVehicleSlug: z.string(),
  runnerUpSlugs: z.array(z.string()),
  reasonPt: z.string(),
});

export const VehiclesConfigSchema = z.object({
  version: z.string(),
  classes: z.array(VehicleClassMetaSchema).min(1),
  acquisitionMethods: z.array(VehicleAcquisitionMethodMetaSchema).min(1),
  vehicles: z.array(VehicleSeedSchema),
  builds: z.array(VehicleBuildSeedSchema).optional(),
  bestCarFor: z.array(VehicleBestForSchema).optional(),
});

export const EasterEggCategoryEnum = z.enum([
  "myth",
  "reference",
  "ufo",
  "secret_event",
  "underwater",
]);

export const EasterEggDifficultyEnum = z.enum([
  "easy",
  "medium",
  "hard",
  "secret",
]);

export const EasterEggCategoryMetaSchema = z.object({
  code: EasterEggCategoryEnum,
  labelPt: z.string(),
  labelEn: z.string(),
  colorHex: z.string(),
});

export const EasterEggDifficultyMetaSchema = z.object({
  code: EasterEggDifficultyEnum,
  labelPt: z.string(),
  labelEn: z.string(),
  colorHex: z.string(),
});

export const EasterEggStepSeedSchema = z.object({
  stepOrder: z.number().int().positive(),
  titlePt: z.string(),
  titleEn: z.string().nullable().optional(),
  instructionPt: z.string(),
  instructionEn: z.string().nullable().optional(),
  actionVerb: z.string().default("visit"),
  requiredItemPt: z.string().nullable().optional(),
  requiredItemEn: z.string().nullable().optional(),
  pinSlug: z.string().nullable().optional(),
});

export const EasterEggGuideSeedSchema = z.object({
  slug: z.string(),
  pinSlug: z.string(),
  categoryCode: EasterEggCategoryEnum,
  difficulty: EasterEggDifficultyEnum.default("medium"),
  titlePt: z.string(),
  titleEn: z.string().nullable().optional(),
  summaryPt: z.string(),
  summaryEn: z.string().nullable().optional(),
  triggerTimeWindow: z.string().nullable().optional(),
  triggerWeather: z.string().nullable().optional(),
  chapterRequirementPt: z.string().nullable().optional(),
  chapterRequirementEn: z.string().nullable().optional(),
  rewardDescriptionPt: z.string().nullable().optional(),
  rewardDescriptionEn: z.string().nullable().optional(),
  coverImageUrl: z.string().nullable().optional(),
  videoUrl: z.string().nullable().optional(),
  spoilerWarning: z.boolean().default(false),
  verified: z.boolean().default(false),
  status: ModerationStatusEnum.default("approved"),
  steps: z.array(EasterEggStepSeedSchema).min(1),
});

export const EasterEggsConfigSchema = z.object({
  version: z.string(),
  categories: z.array(EasterEggCategoryMetaSchema).min(1),
  difficulties: z.array(EasterEggDifficultyMetaSchema).min(1),
  guides: z.array(EasterEggGuideSeedSchema),
});

export const NeighborhoodItemSchema = z.object({
  slug: z.string(),
  regionSlug: z.string(),
  countyCode: z.string(),
  countyNamePt: z.string(),
  namePt: z.string(),
  nameEn: z.string(),
  isCounty: z.boolean().default(false),
  tier: z.enum(["county", "city", "district"]).optional(),
  parentCitySlug: z.string().nullable().optional(),
  parentCityNamePt: z.string().nullable().optional(),
  rings: z.array(z.array(z.tuple([z.number(), z.number()]))).min(1),
  bbox: z.object({
    minX: z.number(),
    maxX: z.number(),
    minY: z.number(),
    maxY: z.number(),
  }),
  centerX: z.number(),
  centerY: z.number(),
  areaScore: z.number().default(1_000_000),
  sortOrder: z.number().int().default(0),
});

export const NeighborhoodsConfigSchema = z.object({
  version: z.string(),
  neighborhoods: z.array(NeighborhoodItemSchema),
});

export const ProgressTrackItemSchema = z.object({
  slug: z.string(),
  section: z.enum(["main_100", "extra", "missable"]),
  titlePt: z.string(),
  titleEn: z.string().optional(),
  descriptionPt: z.string(),
  chapterNumber: z.number().int().nullable().optional(),
  isMissable: z.boolean().default(false),
  isTimed: z.boolean().default(false),
  spoilerWarning: z.boolean().default(false),
  estimatedHours: z.number().min(0).default(0),
  targetCount: z.number().int().min(1).default(1),
  linkedCategorySlug: z.string().nullable().optional(),
  linkedPinSlug: z.string().nullable().optional(),
  sortOrder: z.number().int().default(0),
});

export const CollectibleSetConfigItemSchema = z.object({
  slug: z.string(),
  titlePt: z.string(),
  titleEn: z.string().optional(),
  categorySlug: z.string(),
  totalItems: z.number().int().min(1),
  requiredFor100: z.number().int().min(0),
  isMissable: z.boolean().default(false),
  rewardPt: z.string(),
  sortOrder: z.number().int().default(0),
});

export const VehicleCollectionConfigItemSchema = z.object({
  slug: z.string(),
  groupCode: z.enum(["classes", "standout"]),
  titlePt: z.string(),
  titleEn: z.string().optional(),
  descriptionPt: z.string(),
  vehicleClass: z.string(),
  targetCount: z.number().int().min(1),
  rewardPt: z.string(),
  linkedCategorySlug: z.string().nullable().optional(),
  sortOrder: z.number().int().default(0),
});

export const WildlifeSpeciesConfigItemSchema = z.object({
  slug: z.string(),
  taxonGroup: z.enum([
    "mammal",
    "bird",
    "reptile",
    "fish",
    "marine",
    "amphibian",
    "domestic",
  ]),
  namePt: z.string(),
  nameEn: z.string().optional(),
  habitatPt: z.string(),
  regionSlugs: z.array(z.string()),
  activeTime: z.string(),
  huntable: z.boolean().default(false),
  fishable: z.boolean().default(false),
  requiredFor100: z.boolean().default(false),
  linkedCategorySlug: z.string().nullable().optional(),
});

export const TrophyConfigItemSchema = z.object({
  slug: z.string(),
  tier: z.enum(["platinum", "gold", "silver", "bronze"]),
  titlePt: z.string(),
  titleEn: z.string().optional(),
  descriptionPt: z.string(),
  guidePt: z.string(),
  iconUrl: z.string().nullable().optional(),
  psnPoints: z.number().int().min(0).default(15),
  xboxGamerscore: z.number().int().min(0).default(15),
  isHidden: z.boolean().default(false),
  isMissable: z.boolean().default(false),
  chapterTag: z.string().nullable().optional(),
  linkedCategorySlug: z.string().nullable().optional(),
  linkedPinSlug: z.string().nullable().optional(),
  sortOrder: z.number().int().default(0),
});

export const ChallengeConfigItemSchema = z.object({
  slug: z.string(),
  categoryCode: z.string(),
  categoryNamePt: z.string(),
  titlePt: z.string(),
  titleEn: z.string().optional(),
  descriptionPt: z.string(),
  targetCount: z.number().int().min(1),
  rewardPt: z.string(),
  linkedCategorySlug: z.string().nullable().optional(),
  linkedPinSlug: z.string().nullable().optional(),
});

export const StoryMissionConfigItemSchema = z.object({
  slug: z.string().min(1),
  number: z.number().int().nonnegative(),
  titlePt: z.string().min(1),
  titleEn: z.string().optional(),
  protagonist: z.enum(["jason", "lucia", "both", "any"]),
  summaryPt: z.string().min(1),
  summaryEn: z.string().optional(),
  isMissable: z.boolean().default(false),
  isPointOfNoReturn: z.boolean().default(false),
  isDecision: z.boolean().default(false),
  spoilerWarning: z.boolean().default(false),
  regionSlug: z.string().optional(),
  pinSlug: z.string().optional(),
  rewardPt: z.string().optional(),
});

export const StoryChapterConfigItemSchema = z.object({
  slug: z.string().min(1),
  chapterNumber: z.number().int().nonnegative(),
  anchorId: z.string().min(1),
  legacyAnchorId: z.string().optional(),
  titlePt: z.string().min(1),
  titleEn: z.string().optional(),
  subtitlePt: z.string().min(1),
  subtitleEn: z.string().optional(),
  regionPt: z.string().min(1),
  regionEn: z.string().optional(),
  estimatedHoursLabel: z.string().min(1),
  totalMissionsCount: z.number().int().positive(),
  pointOfNoReturnWarningPt: z.string().optional(),
  summaryPt: z.string().min(1),
  summaryEn: z.string().optional(),
  spoilerWarning: z.boolean().default(false),
  missions: z.array(StoryMissionConfigItemSchema),
});

export const StoryEndingFactorConfigItemSchema = z.object({
  slug: z.string().min(1),
  titlePt: z.string().min(1),
  titleEn: z.string().optional(),
  requirementPt: z.string().min(1),
  requirementEn: z.string().optional(),
  tipPt: z.string().min(1),
  spoilerWarning: z.boolean().default(false),
});

export const StoryEndingConfigItemSchema = z.object({
  slug: z.string().min(1),
  pathKey: z.enum(["bridge", "penthouse"]),
  pathLabelPt: z.string().min(1),
  titlePt: z.string().min(1),
  titleEn: z.string().optional(),
  badgePt: z.string().min(1),
  conditionsPt: z.array(z.string()),
  summaryPt: z.string().min(1),
  trophyImpactPt: z.string().optional(),
  isRecommended: z.boolean().default(false),
  spoilerWarning: z.boolean().default(true),
});

export const StoryEndingsConfigSchema = z.object({
  overviewPt: z.string().min(1),
  decisionMissionPt: z.string().min(1),
  rewindNotePt: z.string().min(1),
  factors: z.array(StoryEndingFactorConfigItemSchema),
  endings: z.array(StoryEndingConfigItemSchema),
});

export const ProgressConfigSchema = z.object({
  version: z.string(),
  summary: z.object({
    totalRequiredFor100: z.number().int().positive(),
    totalExtras: z.number().int().nonnegative(),
    totalMissables: z.number().int().nonnegative(),
    estimatedHours100: z.number().positive(),
    storyHoursLabel: z.string(),
    storyPlusSideHoursLabel: z.string(),
  }),
  tracks: z.array(ProgressTrackItemSchema),
  collectibleSets: z.array(CollectibleSetConfigItemSchema),
  vehicleCollections: z.array(VehicleCollectionConfigItemSchema),
  wildlife: z.array(WildlifeSpeciesConfigItemSchema),
  trophies: z.array(TrophyConfigItemSchema),
  trophyRoadmap: z
    .array(
      z.object({
        titlePt: z.string(),
        titleEn: z.string().optional(),
        hoursLabel: z.string(),
        descriptionPt: z.string(),
      })
    )
    .optional(),
  challenges: z.array(ChallengeConfigItemSchema),
  storyChapters: z.array(StoryChapterConfigItemSchema).optional(),
  storyEndings: StoryEndingsConfigSchema.optional(),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
export type MapConfig = z.infer<typeof MapConfigSchema>;
export type AssetsConfig = z.infer<typeof AssetsConfigSchema>;
export type ThemeConfig = z.infer<typeof ThemeConfigSchema>;
export type RegionsConfig = z.infer<typeof RegionsConfigSchema>;
export type CategoriesConfig = z.infer<typeof CategoriesConfigSchema>;
export type VideoProvidersConfig = z.infer<typeof VideoProvidersConfigSchema>;
export type RolesConfig = z.infer<typeof RolesConfigSchema>;
export type EnumsConfig = z.infer<typeof EnumsConfigSchema>;
export type PinSeedItem = z.infer<typeof PinSeedItemSchema>;
export type PinsSeedConfig = z.infer<typeof PinsSeedConfigSchema>;
export type CheatSeedItem = z.infer<typeof CheatSeedItemSchema>;
export type CheatsSeedConfig = z.infer<typeof CheatsSeedConfigSchema>;
export type RoadNodeConfig = z.infer<typeof RoadNodeSchema>;
export type RoadEdgeConfig = z.infer<typeof RoadEdgeSchema>;
export type RoadNetworkConfig = z.infer<typeof RoadNetworkConfigSchema>;
export type FashionCharacterMeta = z.infer<typeof FashionCharacterSchema>;
export type FashionSlotMeta = z.infer<typeof FashionSlotSchema>;
export type FashionStoreMeta = z.infer<typeof FashionStoreSchema>;
export type StoreItemSeed = z.infer<typeof StoreItemSeedSchema>;
export type OutfitSeed = z.infer<typeof OutfitSeedSchema>;
export type FashionConfig = z.infer<typeof FashionConfigSchema>;
export type VehicleClassMeta = z.infer<typeof VehicleClassMetaSchema>;
export type VehicleAcquisitionMethodMeta = z.infer<typeof VehicleAcquisitionMethodMetaSchema>;
export type VehicleBuildMeta = z.infer<typeof VehicleBuildSeedSchema>;
export type VehicleBestForMeta = z.infer<typeof VehicleBestForSchema>;
export type VehicleSeed = z.infer<typeof VehicleSeedSchema>;
export type VehiclesConfig = z.infer<typeof VehiclesConfigSchema>;
export type EasterEggCategoryMeta = z.infer<typeof EasterEggCategoryMetaSchema>;
export type EasterEggDifficultyMeta = z.infer<typeof EasterEggDifficultyMetaSchema>;
export type EasterEggGuideSeed = z.infer<typeof EasterEggGuideSeedSchema>;
export type EasterEggsConfig = z.infer<typeof EasterEggsConfigSchema>;
export type NeighborhoodConfigItem = z.infer<typeof NeighborhoodItemSchema>;
export type NeighborhoodsConfig = z.infer<typeof NeighborhoodsConfigSchema>;
export type ProgressTrackConfigItem = z.infer<typeof ProgressTrackItemSchema>;
export type CollectibleSetConfigItem = z.infer<typeof CollectibleSetConfigItemSchema>;
export type VehicleCollectionConfigItem = z.infer<typeof VehicleCollectionConfigItemSchema>;
export type WildlifeSpeciesConfigItem = z.infer<typeof WildlifeSpeciesConfigItemSchema>;
export type TrophyConfigItem = z.infer<typeof TrophyConfigItemSchema>;
export type ChallengeConfigItem = z.infer<typeof ChallengeConfigItemSchema>;
export type StoryMissionConfigItem = z.infer<typeof StoryMissionConfigItemSchema>;
export type StoryChapterConfigItem = z.infer<typeof StoryChapterConfigItemSchema>;
export type StoryEndingFactorConfigItem = z.infer<typeof StoryEndingFactorConfigItemSchema>;
export type StoryEndingConfigItem = z.infer<typeof StoryEndingConfigItemSchema>;
export type StoryEndingsConfig = z.infer<typeof StoryEndingsConfigSchema>;
export type ProgressConfig = z.infer<typeof ProgressConfigSchema>;

export interface FashionMetaSnapshot {
  version: string;
  characters: FashionCharacterMeta[];
  slots: FashionSlotMeta[];
  stores: FashionStoreMeta[];
}

export interface VehiclesMetaSnapshot {
  version: string;
  classes: VehicleClassMeta[];
  acquisitionMethods: VehicleAcquisitionMethodMeta[];
  builds?: VehicleBuildMeta[];
  bestCarFor?: VehicleBestForMeta[];
}

export interface EasterEggsMetaSnapshot {
  version: string;
  categories: EasterEggCategoryMeta[];
  difficulties: EasterEggDifficultyMeta[];
}

export interface PublicConfigSnapshot {
  app: AppConfig;
  map: MapConfig;
  theme: ThemeConfig;
  regions: RegionsConfig;
  categories: CategoriesConfig;
  videoProviders: VideoProvidersConfig;
  fashionMeta: FashionMetaSnapshot;
  vehiclesMeta: VehiclesMetaSnapshot;
  easterEggsMeta: EasterEggsMetaSnapshot;
}
