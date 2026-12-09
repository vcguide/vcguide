import type {
  EasterEggsMetaSnapshotDto,
  FashionMetaSnapshotDto,
  PaginationMetaDto,
  VehiclesMetaSnapshotDto,
} from "./config";

export type FashionCharacterCode = "lucia" | "jason" | "unisex";

export type FashionSlotCode =
  | "head"
  | "eyewear"
  | "top"
  | "outerwear"
  | "bottom"
  | "footwear"
  | "accessory"
  | "hair"
  | "tattoo";

export interface StoreItemDto {
  id: number;
  slug: string;
  storePinId: number;
  storePinSlug: string;
  storePinTitlePt: string;
  characterCode: FashionCharacterCode;
  slotCode: FashionSlotCode | string;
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

export interface OutfitItemDetailDto {
  id: number;
  storeItemId: number;
  itemSlug: string;
  slotCode: FashionSlotCode | string;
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

export interface ShoppingStoreStopDto {
  order: number;
  storePinId: number;
  storePinSlug: string;
  storePinTitlePt: string;
  itemsCount: number;
  subtotalUsd: number;
}

export interface OutfitSummaryDto {
  id: number;
  slug: string;
  authorUserId: number | null;
  authorUsername: string | null;
  characterCode: FashionCharacterCode;
  titlePt: string;
  titleEn: string | null;
  descriptionPt: string | null;
  descriptionEn: string | null;
  styleTag: string;
  totalPriceUsd: number;
  coverImageUrl: string | null;
  imageUrls?: string[];
  videoUrl?: string | null;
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

export interface OutfitDetailDto extends OutfitSummaryDto {
  items: OutfitItemDetailDto[];
  shoppingStops: ShoppingStoreStopDto[];
}

export interface FashionStoreLocationDto {
  slug: string;
  titlePt: string;
  titleEn: string | null;
  categorySlug: "clothing" | "footwear" | "salons" | "tattoos";
  regionSlug: string | null;
  regionNamePt: string | null;
  x: number;
  y: number;
  descriptionPt: string | null;
  gamePhotoUrl: string | null;
}

export interface CreateOutfitCustomItemPayload {
  storePinSlug: string;
  slotCode: FashionSlotCode;
  namePt: string;
  nameEn?: string | null;
  brandName?: string | null;
  priceUsd: number;
  colorNamePt?: string | null;
  notesPt?: string | null;
  notesEn?: string | null;
}

export interface CreateOutfitPayload {
  characterCode: FashionCharacterCode;
  titlePt: string;
  titleEn?: string | null;
  descriptionPt?: string | null;
  descriptionEn?: string | null;
  styleTag?: string;
  coverImageUrl?: string | null;
  imageUrls?: string[];
  videoUrl?: string | null;
  items: Array<{
    storeItemId: number;
    notesPt?: string | null;
    notesEn?: string | null;
  }>;
  customItems?: CreateOutfitCustomItemPayload[];
}

export interface SubmitStoreItemPayload {
  storePinSlug: string;
  characterCode: FashionCharacterCode;
  slotCode: FashionSlotCode;
  namePt: string;
  nameEn?: string | null;
  brandName?: string | null;
  priceUsd: number;
  colorNamePt?: string | null;
  colorNameEn?: string | null;
  imageUrl?: string | null;
  unlockRequirementPt?: string | null;
  unlockRequirementEn?: string | null;
}

export interface VehicleLocationDto {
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

export interface VehicleMapLocationDto {
  slug: string;
  titlePt: string;
  titleEn: string | null;
  categorySlug:
    | "unique-vehicles"
    | "supercars"
    | "mod-shops"
    | "pay-n-spray"
    | "garages"
    | "vehicle-rentals"
    | "car-washes";
  regionSlug: string | null;
  regionNamePt: string | null;
  x: number;
  y: number;
  descriptionPt: string | null;
  gamePhotoUrl: string | null;
}

export interface VehicleDto {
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
  imageUrls?: string[];
  videoUrl?: string | null;
  descriptionPt: string;
  descriptionEn: string | null;
  votesCount?: number;
  authorUserId: number | null;
  authorUsername: string | null;
  verified: boolean;
  status: string;
  locations: VehicleLocationDto[];
  createdAt: number;
  updatedAt: number;
}

export interface SubmitVehiclePayload {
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
}

export interface GarageEntryDto {
  vehicleId: number;
  nickname: string | null;
  ownedAt: number;
}

export interface EasterEggStepDto {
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

export interface EasterEggGuideSummaryDto {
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
  imageUrls?: string[];
  videoUrl?: string | null;
  votesCount?: number;
  authorUserId: number | null;
  authorUsername: string | null;
  spoilerWarning: boolean;
  verified: boolean;
  status: string;
  stepsCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface EasterEggGuideDetailDto extends EasterEggGuideSummaryDto {
  steps: EasterEggStepDto[];
}

export interface UserEasterEggStepProgressDto {
  guideId: number;
  stepId: number;
  completedAt: number;
}

export interface GuideCompletionSummaryDto {
  completedCount: number;
  totalSteps: number;
  completionPercent: number;
  isComplete: boolean;
}

export interface SubmitEasterEggStepPayload {
  titlePt: string;
  titleEn?: string | null;
  instructionPt: string;
  instructionEn?: string | null;
  actionVerb?: string;
  requiredItemPt?: string | null;
  requiredItemEn?: string | null;
  pinSlug?: string | null;
}

export interface SubmitEasterEggGuidePayload {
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
  steps: SubmitEasterEggStepPayload[];
}

export type FashionMetaDto = FashionMetaSnapshotDto;
export type VehiclesMetaDto = VehiclesMetaSnapshotDto;
export type EasterEggsMetaDto = EasterEggsMetaSnapshotDto;

export interface PaginatedCatalogEnvelope<K extends string, T> {
  totalCount: number;
  pagination: PaginationMetaDto;
  itemsKey?: K;
  data?: T[];
}
