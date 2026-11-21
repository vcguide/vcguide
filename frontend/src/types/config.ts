export interface HighlightConfigItem {
  iconKey: string;
  title: string;
  description: string;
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
    keywords: string[];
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
}

export interface AssetsConfigDto {
  version: string;
  sprites: {
    baseUrl: string;
    pixelRatio: number;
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
  icons: Record<
    string,
    {
      path: string;
      colorHex: string;
      labelPt: string;
    }
  >;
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

export interface PublicConfigSnapshotDto {
  app: AppConfigDto;
  theme: ThemeConfigDto;
  map: Record<string, unknown>;
  regions: Record<string, unknown>;
  categories: Record<string, unknown>;
  videoProviders: Record<string, unknown>;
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
  errors?: unknown;
}
