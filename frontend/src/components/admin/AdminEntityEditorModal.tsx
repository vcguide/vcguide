"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Loader2, MapPin, Save, Shield, Trash2, X } from "lucide-react";
import { SocialImageField } from "@/components/common/SocialImageField";
import { SocialMediaGalleryField } from "@/components/common/SocialMediaGalleryField";
import { useTranslation } from "@/context/TranslationContext";
import {
  adminApi,
  easterEggApi,
  fashionApi,
  mapApi,
  vehicleApi,
} from "@/services/api/clients";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import type {
  EasterEggGuideSummaryDto,
  FashionCharacterCode,
  FashionSlotCode,
  OutfitSummaryDto,
  StoreItemDto,
  VehicleDto,
} from "@/types/catalog";
import type { PinSubmissionDto, PinVideoDto } from "@/types/config";

type VehicleClassCode =
  | "super"
  | "sports"
  | "muscle"
  | "suv"
  | "motorcycle"
  | "boat"
  | "aircraft"
  | "offroad"
  | "compact";

type VehicleAcquisitionMethod =
  | "street_steal"
  | "dealership"
  | "secret_spawn"
  | "mission_reward"
  | "rental";

export interface AdminPinEditData {
  id: number;
  slug: string;
  titlePt: string;
  titleEn?: string | null;
  descriptionPt?: string | null;
  howToReachPt?: string | null;
  floridaRefPt?: string | null;
  screenshotUrl?: string | null;
  gamePhotoUrl?: string | null;
  realPhotoUrl?: string | null;
  categorySlug: string;
  regionSlug?: string | null;
  x: number;
  y: number;
  elevationHint?: string;
  verified: boolean;
  status: string;
}

export type AdminEditorTarget =
  | { kind: "pin"; data: AdminPinEditData }
  | { kind: "submission"; data: PinSubmissionDto }
  | { kind: "outfit"; data: OutfitSummaryDto }
  | { kind: "store_item"; data: StoreItemDto }
  | { kind: "vehicle"; data: VehicleDto }
  | { kind: "easter_egg"; data: EasterEggGuideSummaryDto }
  | { kind: "video"; data: PinVideoDto };

interface AdminEntityEditorModalProps {
  target: AdminEditorTarget | null;
  token: string | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
  onDeleted?: () => Promise<void> | void;
  onNotify?: (kind: "ok" | "err", text: string) => void;
}

function mergeInitialImages(
  list?: string[],
  fallback?: string | null
): string[] {
  const out: string[] = [];
  for (const item of [...(list ?? []), fallback ?? ""]) {
    const trimmed = item?.trim();
    if (trimmed && !out.includes(trimmed)) out.push(trimmed);
  }
  return out.slice(0, 5);
}

export function AdminEntityEditorModal(props: AdminEntityEditorModalProps) {
  if (!props.target || !props.token) return null;
  return (
    <AdminEntityEditorDialog
      key={`${props.target.kind}-${props.target.data.id}`}
      target={props.target}
      token={props.token}
      onClose={props.onClose}
      onSaved={props.onSaved}
      onDeleted={props.onDeleted}
      onNotify={props.onNotify}
    />
  );
}

function AdminEntityEditorDialog({
  target,
  token,
  onClose,
  onSaved,
  onDeleted,
  onNotify,
}: {
  target: AdminEditorTarget;
  token: string;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
  onDeleted?: () => Promise<void> | void;
  onNotify?: (kind: "ok" | "err", text: string) => void;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const pinInitial = target.kind === "pin" ? target.data : null;
  const outfitInitial = target.kind === "outfit" ? target.data : null;
  const itemInitial = target.kind === "store_item" ? target.data : null;
  const vehInitial = target.kind === "vehicle" ? target.data : null;
  const eggInitial = target.kind === "easter_egg" ? target.data : null;
  const vidInitial = target.kind === "video" ? target.data : null;
  const subInitial = target.kind === "submission" ? target.data : null;

  // Pin state
  const [pinTitlePt, setPinTitlePt] = useState(pinInitial?.titlePt ?? "");
  const [pinTitleEn, setPinTitleEn] = useState(pinInitial?.titleEn ?? "");
  const [pinDescPt, setPinDescPt] = useState(pinInitial?.descriptionPt ?? "");
  const [pinHowToReachPt, setPinHowToReachPt] = useState(
    pinInitial?.howToReachPt ?? ""
  );
  const [pinFloridaRefPt, setPinFloridaRefPt] = useState(
    pinInitial?.floridaRefPt ?? ""
  );
  const [pinCategorySlug, setPinCategorySlug] = useState(
    pinInitial?.categorySlug ?? ""
  );
  const [pinRegionSlug, setPinRegionSlug] = useState(
    pinInitial?.regionSlug ?? ""
  );
  const [pinX, setPinX] = useState(
    pinInitial ? String(pinInitial.x) : "0"
  );
  const [pinY, setPinY] = useState(
    pinInitial ? String(pinInitial.y) : "0"
  );
  const [pinElevation, setPinElevation] = useState(
    pinInitial?.elevationHint ?? "ground"
  );
  const [pinStatus, setPinStatus] = useState(
    pinInitial?.status ?? "published"
  );
  const [pinVerified, setPinVerified] = useState(
    pinInitial?.verified ?? true
  );
  const [pinGamePhoto, setPinGamePhoto] = useState(
    pinInitial?.gamePhotoUrl ?? ""
  );
  const [pinRealPhoto, setPinRealPhoto] = useState(
    pinInitial?.realPhotoUrl ?? ""
  );
  const [pinScreenshot, setPinScreenshot] = useState(
    pinInitial?.screenshotUrl ?? ""
  );

  // Outfit state
  const [outfitTitlePt, setOutfitTitlePt] = useState(
    outfitInitial?.titlePt ?? ""
  );
  const [outfitDescPt, setOutfitDescPt] = useState(
    outfitInitial?.descriptionPt ?? ""
  );
  const [outfitCharacter, setOutfitCharacter] =
    useState<FashionCharacterCode>(
      outfitInitial?.characterCode ?? "lucia"
    );
  const [outfitStyleTag, setOutfitStyleTag] = useState(
    outfitInitial?.styleTag ?? "streetwear"
  );
  const [outfitTotalPrice, setOutfitTotalPrice] = useState(
    outfitInitial ? String(outfitInitial.totalPriceUsd) : "0"
  );
  const [outfitFeatured, setOutfitFeatured] = useState(
    Boolean(outfitInitial?.featured)
  );
  const [outfitVerified, setOutfitVerified] = useState(
    outfitInitial?.verified ?? false
  );
  const [outfitStatus, setOutfitStatus] = useState<
    "pending" | "approved" | "rejected"
  >(
    (outfitInitial?.status as "pending" | "approved" | "rejected") ?? "approved"
  );

  // Store Item state
  const [itemNamePt, setItemNamePt] = useState(itemInitial?.namePt ?? "");
  const [itemCharacter, setItemCharacter] =
    useState<FashionCharacterCode>(
      itemInitial?.characterCode ?? "lucia"
    );
  const [itemSlot, setItemSlot] = useState<FashionSlotCode>(
    (itemInitial?.slotCode as FashionSlotCode) ?? "top"
  );
  const [itemBrand, setItemBrand] = useState(itemInitial?.brandName ?? "");
  const [itemPrice, setItemPrice] = useState(
    itemInitial ? String(itemInitial.priceUsd) : "0"
  );
  const [itemColorPt, setItemColorPt] = useState(
    itemInitial?.colorNamePt ?? ""
  );
  const [itemUnlockPt, setItemUnlockPt] = useState(
    itemInitial?.unlockRequirementPt ?? ""
  );
  const [itemImageUrl, setItemImageUrl] = useState(
    itemInitial?.imageUrl ?? ""
  );
  const [itemVerified, setItemVerified] = useState(
    itemInitial?.verified ?? false
  );
  const [itemStatus, setItemStatus] = useState<
    "pending" | "approved" | "rejected"
  >(
    (itemInitial?.status as "pending" | "approved" | "rejected") ?? "approved"
  );

  // Vehicle state
  const [vehManufacturer, setVehManufacturer] = useState(
    vehInitial?.manufacturer ?? ""
  );
  const [vehModelName, setVehModelName] = useState(
    vehInitial?.modelName ?? ""
  );
  const [vehClass, setVehClass] = useState<VehicleClassCode>(
    (vehInitial?.vehicleClass as VehicleClassCode) ?? "sports"
  );
  const [vehMethod, setVehMethod] = useState<VehicleAcquisitionMethod>(
    (vehInitial?.acquisitionMethod as VehicleAcquisitionMethod) ?? "street_steal"
  );
  const [vehPrice, setVehPrice] = useState(
    vehInitial && vehInitial.priceUsd !== null ? String(vehInitial.priceUsd) : ""
  );
  const [vehSpeed, setVehSpeed] = useState(
    vehInitial && vehInitial.topSpeedMph !== null
      ? String(vehInitial.topSpeedMph)
      : ""
  );
  const [vehAccel, setVehAccel] = useState(
    vehInitial && vehInitial.accelerationScore !== null
      ? String(vehInitial.accelerationScore)
      : ""
  );
  const [vehHandling, setVehHandling] = useState(
    vehInitial && vehInitial.handlingScore !== null
      ? String(vehInitial.handlingScore)
      : ""
  );
  const [vehKeyCloner, setVehKeyCloner] = useState(
    vehInitial?.keyClonerRequired ?? false
  );
  const [vehWaink, setVehWaink] = useState(
    vehInitial?.wainkCompatible ?? true
  );
  const [vehDescPt, setVehDescPt] = useState(vehInitial?.descriptionPt ?? "");
  const [vehVerified, setVehVerified] = useState(vehInitial?.verified ?? false);
  const [vehStatus, setVehStatus] = useState<
    "pending" | "approved" | "rejected"
  >(
    (vehInitial?.status as "pending" | "approved" | "rejected") ?? "approved"
  );

  // Easter egg state
  const [eggCategory, setEggCategory] = useState<
    "myth" | "reference" | "ufo" | "secret_event" | "underwater"
  >(
    (eggInitial?.categoryCode as
      | "myth"
      | "reference"
      | "ufo"
      | "secret_event"
      | "underwater") ?? "myth"
  );
  const [eggDifficulty, setEggDifficulty] = useState<
    "easy" | "medium" | "hard" | "secret"
  >((eggInitial?.difficulty as "easy" | "medium" | "hard" | "secret") ?? "medium");
  const [eggTitlePt, setEggTitlePt] = useState(eggInitial?.titlePt ?? "");
  const [eggSummaryPt, setEggSummaryPt] = useState(eggInitial?.summaryPt ?? "");
  const [eggTimeWindow, setEggTimeWindow] = useState(
    eggInitial?.triggerTimeWindow ?? ""
  );
  const [eggWeather, setEggWeather] = useState(
    eggInitial?.triggerWeather ?? ""
  );
  const [eggChapterPt, setEggChapterPt] = useState(
    eggInitial?.chapterRequirementPt ?? ""
  );
  const [eggRewardPt, setEggRewardPt] = useState(
    eggInitial?.rewardDescriptionPt ?? ""
  );
  const [eggSpoiler, setEggSpoiler] = useState(
    eggInitial?.spoilerWarning ?? false
  );
  const [eggVerified, setEggVerified] = useState(eggInitial?.verified ?? false);
  const [eggStatus, setEggStatus] = useState<
    "pending" | "approved" | "rejected"
  >(
    (eggInitial?.status as "pending" | "approved" | "rejected") ?? "approved"
  );

  // Shared multi-media state (outfit, vehicle, easter_egg)
  const [galleryImages, setGalleryImages] = useState<string[]>(() => {
    if (outfitInitial) {
      return mergeInitialImages(
        outfitInitial.imageUrls,
        outfitInitial.coverImageUrl
      );
    }
    if (vehInitial) {
      return mergeInitialImages(vehInitial.imageUrls, vehInitial.imageUrl);
    }
    if (eggInitial) {
      return mergeInitialImages(eggInitial.imageUrls, eggInitial.coverImageUrl);
    }
    return [];
  });
  const [videoUrl, setVideoUrl] = useState(
    outfitInitial?.videoUrl ?? vehInitial?.videoUrl ?? eggInitial?.videoUrl ?? ""
  );

  // Video guide state
  const [vidTitlePt, setVidTitlePt] = useState(vidInitial?.titlePt ?? "");
  const [vidUrl, setVidUrl] = useState(vidInitial?.originalUrl ?? "");
  const [vidCreator, setVidCreator] = useState(vidInitial?.creatorName ?? "");
  const [vidChannelUrl, setVidChannelUrl] = useState(
    vidInitial?.creatorChannelUrl ?? ""
  );
  const [vidStartSec, setVidStartSec] = useState(
    vidInitial ? String(vidInitial.startSeconds ?? 0) : "0"
  );

  // Submission state
  const isNewPinSubmission = subInitial?.submissionType === "new_pin";
  const [subShowRawJson, setSubShowRawJson] = useState(false);
  const [subPinTitlePt, setSubPinTitlePt] = useState(
    String(subInitial?.payload?.titlePt ?? "")
  );
  const [subPinCategorySlug, setSubPinCategorySlug] = useState(
    String(subInitial?.payload?.categorySlug ?? "")
  );
  const [subPinRegionSlug, setSubPinRegionSlug] = useState(
    subInitial?.payload?.regionSlug ? String(subInitial.payload.regionSlug) : ""
  );
  const [subPinDescriptionPt, setSubPinDescriptionPt] = useState(
    subInitial?.payload?.descriptionPt
      ? String(subInitial.payload.descriptionPt)
      : ""
  );
  const [subPinX, setSubPinX] = useState(
    subInitial?.payload?.x !== undefined ? String(subInitial.payload.x) : "0"
  );
  const [subPinY, setSubPinY] = useState(
    subInitial?.payload?.y !== undefined ? String(subInitial.payload.y) : "0"
  );
  const [subPayloadJson, setSubPayloadJson] = useState(() =>
    subInitial ? JSON.stringify(subInitial.payload ?? {}, null, 2) : "{}"
  );
  const [subModNotes, setSubModNotes] = useState(
    subInitial?.moderatorNotes ?? ""
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrorText(null);
    try {
      switch (target.kind) {
        case "pin": {
          await adminApi.updateAdminPin(token, target.data.id, {
            titlePt: pinTitlePt.trim(),
            titleEn: pinTitleEn.trim() || null,
            descriptionPt: pinDescPt.trim() || null,
            howToReachPt: pinHowToReachPt.trim() || null,
            floridaRefPt: pinFloridaRefPt.trim() || null,
            categorySlug: pinCategorySlug.trim(),
            regionSlug: pinRegionSlug.trim() || null,
            x: Number(pinX),
            y: Number(pinY),
            elevationHint: pinElevation.trim() || "ground",
            status: pinStatus,
            verified: pinVerified,
            gamePhotoUrl: pinGamePhoto.trim() || null,
            realPhotoUrl: pinRealPhoto.trim() || null,
            screenshotUrl: pinScreenshot.trim() || null,
          });
          break;
        }
        case "outfit": {
          await fashionApi.updateAdminOutfit(
            target.data.id,
            {
              characterCode: outfitCharacter,
              titlePt: outfitTitlePt.trim(),
              descriptionPt: outfitDescPt.trim() || null,
              styleTag: outfitStyleTag.trim() || "streetwear",
              totalPriceUsd: Math.max(0, Number(outfitTotalPrice) || 0),
              coverImageUrl: galleryImages[0] ?? null,
              imageUrls: galleryImages,
              videoUrl: videoUrl.trim() || null,
              featured: outfitFeatured,
              verified: outfitVerified,
              status: outfitStatus,
            },
            token
          );
          break;
        }
        case "store_item": {
          await fashionApi.updateAdminStoreItem(
            target.data.id,
            {
              characterCode: itemCharacter,
              slotCode: itemSlot,
              namePt: itemNamePt.trim(),
              brandName: itemBrand.trim() || null,
              priceUsd: Math.max(0, Number(itemPrice) || 0),
              colorNamePt: itemColorPt.trim() || null,
              unlockRequirementPt: itemUnlockPt.trim() || null,
              imageUrl: itemImageUrl.trim() || null,
              verified: itemVerified,
              status: itemStatus,
            },
            token
          );
          break;
        }
        case "vehicle": {
          await vehicleApi.updateAdminVehicle(
            target.data.id,
            {
              manufacturer: vehManufacturer.trim(),
              modelName: vehModelName.trim(),
              vehicleClass: vehClass,
              acquisitionMethod: vehMethod,
              priceUsd: vehPrice.trim() ? Number(vehPrice) : null,
              topSpeedMph: vehSpeed.trim() ? Number(vehSpeed) : null,
              accelerationScore: vehAccel.trim() ? Number(vehAccel) : null,
              handlingScore: vehHandling.trim() ? Number(vehHandling) : null,
              keyClonerRequired: vehKeyCloner,
              wainkCompatible: vehWaink,
              descriptionPt: vehDescPt.trim(),
              imageUrl: galleryImages[0] ?? null,
              imageUrls: galleryImages,
              videoUrl: videoUrl.trim() || null,
              verified: vehVerified,
              status: vehStatus,
            },
            token
          );
          break;
        }
        case "easter_egg": {
          await easterEggApi.updateAdminGuide(
            target.data.id,
            {
              categoryCode: eggCategory,
              difficulty: eggDifficulty,
              titlePt: eggTitlePt.trim(),
              summaryPt: eggSummaryPt.trim(),
              triggerTimeWindow: eggTimeWindow.trim() || null,
              triggerWeather: eggWeather.trim() || null,
              chapterRequirementPt: eggChapterPt.trim() || null,
              rewardDescriptionPt: eggRewardPt.trim() || null,
              coverImageUrl: galleryImages[0] ?? null,
              imageUrls: galleryImages,
              videoUrl: videoUrl.trim() || null,
              spoilerWarning: eggSpoiler,
              verified: eggVerified,
              status: eggStatus,
            },
            token
          );
          break;
        }
        case "video": {
          await mapApi.updateVideo(
            target.data.id,
            {
              url: vidUrl.trim(),
              titlePt: vidTitlePt.trim(),
              creatorName: vidCreator.trim(),
              creatorChannelUrl: vidChannelUrl.trim() || null,
              startSeconds: Math.max(0, Number(vidStartSec) || 0),
            },
            token
          );
          break;
        }
        case "submission": {
          let parsedPayload: Record<string, unknown>;
          if (isNewPinSubmission && !subShowRawJson) {
            const cleanTitle = subPinTitlePt.trim();
            const cleanCat = subPinCategorySlug.trim();
            const xNum = Number(subPinX);
            const yNum = Number(subPinY);
            if (!cleanTitle || cleanTitle.length < 3) {
              setErrorText("Informe um título válido (mínimo 3 caracteres).");
              setBusy(false);
              return;
            }
            if (!cleanCat) {
              setErrorText("Informe o slug da categoria.");
              setBusy(false);
              return;
            }
            if (
              !Number.isFinite(xNum) ||
              xNum < -16384 ||
              xNum > 16384 ||
              !Number.isFinite(yNum) ||
              yNum < -16384 ||
              yNum > 16384
            ) {
              setErrorText(
                "As coordenadas X e Y devem estar entre -16384 e 16384."
              );
              setBusy(false);
              return;
            }
            parsedPayload = {
              ...(subInitial?.payload ?? {}),
              titlePt: cleanTitle,
              categorySlug: cleanCat,
              regionSlug: subPinRegionSlug.trim() || null,
              descriptionPt: subPinDescriptionPt.trim() || null,
              x: Math.round(xNum),
              y: Math.round(yNum),
            };
          } else {
            try {
              const parsed = JSON.parse(subPayloadJson) as unknown;
              if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
                setErrorText("O JSON de payload precisa ser um objeto válido.");
                setBusy(false);
                return;
              }
              parsedPayload = parsed as Record<string, unknown>;
            } catch {
              setErrorText("JSON de payload inválido. Revise a sintaxe.");
              setBusy(false);
              return;
            }
          }
          await mapApi.updateSubmissionAdmin(
            target.data.id,
            {
              payload: parsedPayload,
              moderatorNotes: subModNotes.trim() || null,
            },
            token
          );
          break;
        }
      }

      onNotify?.(
        "ok",
        t("admin.catalog.updated", "Item atualizado com sucesso pelo admin.")
      );
      await onSaved();
      onClose();
    } catch (error) {
      const msg =
        ErrorMapper.normalize(error, t).message ||
        t("ui.admin.save_error", "Não foi possível salvar as alterações.");
      setErrorText(msg);
      onNotify?.("err", msg);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (busy) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    setErrorText(null);
    try {
      switch (target.kind) {
        case "pin":
          await adminApi.deleteAdminPin(token, target.data.id, true);
          break;
        case "submission":
          await mapApi.deleteSubmissionAdmin(target.data.id, token);
          break;
        case "outfit":
          await fashionApi.deleteAdminOutfit(target.data.id, token);
          break;
        case "store_item":
          await fashionApi.deleteAdminStoreItem(target.data.id, token);
          break;
        case "vehicle":
          await vehicleApi.deleteAdminVehicle(target.data.id, token);
          break;
        case "easter_egg":
          await easterEggApi.deleteAdminGuide(target.data.id, token);
          break;
        case "video":
          await mapApi.deleteVideo(target.data.id, token);
          break;
      }
      onNotify?.(
        "ok",
        t("admin.catalog.deleted", "Item removido permanentemente pelo admin.")
      );
      if (onDeleted) {
        await onDeleted();
      } else {
        await onSaved();
      }
      onClose();
    } catch (error) {
      const msg =
        ErrorMapper.normalize(error, t).message ||
        t("ui.admin.delete_error", "Não foi possível excluir este item.");
      setErrorText(msg);
      onNotify?.("err", msg);
    } finally {
      setBusy(false);
    }
  };

  const headingByKind: Record<AdminEditorTarget["kind"], string> = {
    pin: `Editar Pino #${target.data.id}`,
    submission: `Editar Envio #${target.data.id}`,
    outfit: `Editar Outfit #${target.data.id}`,
    store_item: `Editar Peça #${target.data.id}`,
    vehicle: `Editar Veículo #${target.data.id}`,
    easter_egg: `Editar Easter Egg #${target.data.id}`,
    video: `Editar Vídeo #${target.data.id}`,
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-amber-400/35 bg-[#141026] p-5 text-white shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/15 pb-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-7 items-center justify-center rounded-md border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <Shield className="size-4" />
            </span>
            <h2 className="font-gta text-lg font-extrabold tracking-wider text-white uppercase">
              {headingByKind[target.kind]}
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label={t("ui.common.close", "Fechar")}
            className="cursor-pointer rounded-md p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5 text-xs">
          {/* PIN FIELDS */}
          {target.kind === "pin" && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Título (PT-BR)</span>
                  <input
                    type="text"
                    required
                    value={pinTitlePt}
                    onChange={(e) => setPinTitlePt(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Título (EN)</span>
                  <input
                    type="text"
                    value={pinTitleEn}
                    onChange={(e) => setPinTitleEn(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 text-white"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-bold text-white/70">Descrição / Texto</span>
                <textarea
                  rows={3}
                  value={pinDescPt}
                  onChange={(e) => setPinDescPt(e.target.value)}
                  className="w-full rounded border border-white/15 bg-[#0e0b1a] p-2.5 text-white"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Como Chegar / Dica</span>
                  <textarea
                    rows={2}
                    value={pinHowToReachPt}
                    onChange={(e) => setPinHowToReachPt(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] p-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Ref. Flórida Real</span>
                  <textarea
                    rows={2}
                    value={pinFloridaRefPt}
                    onChange={(e) => setPinFloridaRefPt(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] p-2 text-white"
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Categoria</span>
                  <input
                    type="text"
                    required
                    value={pinCategorySlug}
                    onChange={(e) => setPinCategorySlug(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Região</span>
                  <input
                    type="text"
                    value={pinRegionSlug}
                    onChange={(e) => setPinRegionSlug(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Coord X</span>
                  <input
                    type="number"
                    step="0.1"
                    value={pinX}
                    onChange={(e) => setPinX(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Coord Y</span>
                  <input
                    type="number"
                    step="0.1"
                    value={pinY}
                    onChange={(e) => setPinY(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Elevação</span>
                  <input
                    type="text"
                    value={pinElevation}
                    onChange={(e) => setPinElevation(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Status</span>
                  <select
                    value={pinStatus}
                    onChange={(e) => setPinStatus(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  >
                    <option value="published">published</option>
                    <option value="pending">pending</option>
                    <option value="archived">archived</option>
                  </select>
                </label>
                <label className="flex items-end gap-2 pb-1.5 font-bold text-white/80">
                  <input
                    type="checkbox"
                    checked={pinVerified}
                    onChange={(e) => setPinVerified(e.target.checked)}
                    className="size-4 accent-emerald-400"
                  />
                  Pino verificado
                </label>
              </div>
              <div className="space-y-2.5 border-t border-white/10 pt-2">
                <SocialImageField
                  label="Foto In-Game (gamePhotoUrl)"
                  value={pinGamePhoto}
                  onChange={setPinGamePhoto}
                  disabled={busy}
                />
                <SocialImageField
                  label="Foto Vida Real / Flórida (realPhotoUrl)"
                  value={pinRealPhoto}
                  onChange={setPinRealPhoto}
                  disabled={busy}
                />
                <SocialImageField
                  label="Thumbnail / Screenshot (screenshotUrl)"
                  value={pinScreenshot}
                  onChange={setPinScreenshot}
                  disabled={busy}
                />
              </div>
            </>
          )}

          {/* OUTFIT FIELDS */}
          {target.kind === "outfit" && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Título / Legenda</span>
                  <input
                    type="text"
                    required
                    value={outfitTitlePt}
                    onChange={(e) => setOutfitTitlePt(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Personagem</span>
                  <select
                    value={outfitCharacter}
                    onChange={(e) =>
                      setOutfitCharacter(e.target.value as FashionCharacterCode)
                    }
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 text-white"
                  >
                    <option value="lucia">Lucia</option>
                    <option value="jason">Jason</option>
                    <option value="unisex">Unissex</option>
                  </select>
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Estilo</span>
                  <input
                    type="text"
                    value={outfitStyleTag}
                    onChange={(e) => setOutfitStyleTag(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Valor Total ($)</span>
                  <input
                    type="number"
                    min="0"
                    value={outfitTotalPrice}
                    onChange={(e) => setOutfitTotalPrice(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Status</span>
                  <select
                    value={outfitStatus}
                    onChange={(e) =>
                      setOutfitStatus(
                        e.target.value as "pending" | "approved" | "rejected"
                      )
                    }
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  >
                    <option value="approved">approved</option>
                    <option value="pending">pending</option>
                    <option value="rejected">rejected</option>
                  </select>
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-bold text-white/70">Descrição / Notas</span>
                <textarea
                  rows={2}
                  value={outfitDescPt}
                  onChange={(e) => setOutfitDescPt(e.target.value)}
                  className="w-full rounded border border-white/15 bg-[#0e0b1a] p-2 text-white"
                />
              </label>
              <div className="flex flex-wrap gap-4 py-1">
                <label className="flex items-center gap-2 font-bold text-white/80">
                  <input
                    type="checkbox"
                    checked={outfitVerified}
                    onChange={(e) => setOutfitVerified(e.target.checked)}
                    className="size-4 accent-emerald-400"
                  />
                  Verificado
                </label>
                <label className="flex items-center gap-2 font-bold text-white/80">
                  <input
                    type="checkbox"
                    checked={outfitFeatured}
                    onChange={(e) => setOutfitFeatured(e.target.checked)}
                    className="size-4 accent-amber-400"
                  />
                  Destaque (Featured)
                </label>
              </div>
              <SocialMediaGalleryField
                imageUrls={galleryImages}
                onChangeImages={setGalleryImages}
                videoUrl={videoUrl}
                onChangeVideoUrl={setVideoUrl}
                disabled={busy}
              />
            </>
          )}

          {/* STORE ITEM FIELDS */}
          {target.kind === "store_item" && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Nome da Peça</span>
                  <input
                    type="text"
                    required
                    value={itemNamePt}
                    onChange={(e) => setItemNamePt(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Marca</span>
                  <input
                    type="text"
                    value={itemBrand}
                    onChange={(e) => setItemBrand(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 text-white"
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Personagem</span>
                  <select
                    value={itemCharacter}
                    onChange={(e) =>
                      setItemCharacter(e.target.value as FashionCharacterCode)
                    }
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  >
                    <option value="lucia">Lucia</option>
                    <option value="jason">Jason</option>
                    <option value="unisex">Unissex</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Slot</span>
                  <select
                    value={itemSlot}
                    onChange={(e) =>
                      setItemSlot(e.target.value as FashionSlotCode)
                    }
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  >
                    <option value="head">head</option>
                    <option value="eyewear">eyewear</option>
                    <option value="top">top</option>
                    <option value="outerwear">outerwear</option>
                    <option value="bottom">bottom</option>
                    <option value="footwear">footwear</option>
                    <option value="accessory">accessory</option>
                    <option value="hair">hair</option>
                    <option value="tattoo">tattoo</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Valor ($)</span>
                  <input
                    type="number"
                    min="0"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Status</span>
                  <select
                    value={itemStatus}
                    onChange={(e) =>
                      setItemStatus(
                        e.target.value as "pending" | "approved" | "rejected"
                      )
                    }
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  >
                    <option value="approved">approved</option>
                    <option value="pending">pending</option>
                    <option value="rejected">rejected</option>
                  </select>
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Cor</span>
                  <input
                    type="text"
                    value={itemColorPt}
                    onChange={(e) => setItemColorPt(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Requisito / Desbloqueio</span>
                  <input
                    type="text"
                    value={itemUnlockPt}
                    onChange={(e) => setItemUnlockPt(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 font-bold text-white/80">
                <input
                  type="checkbox"
                  checked={itemVerified}
                  onChange={(e) => setItemVerified(e.target.checked)}
                  className="size-4 accent-emerald-400"
                />
                Peça verificada
              </label>
              <SocialImageField
                label="Imagem da Peça"
                value={itemImageUrl}
                onChange={setItemImageUrl}
                disabled={busy}
              />
            </>
          )}

          {/* VEHICLE FIELDS */}
          {target.kind === "vehicle" && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Fabricante</span>
                  <input
                    type="text"
                    required
                    value={vehManufacturer}
                    onChange={(e) => setVehManufacturer(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Modelo</span>
                  <input
                    type="text"
                    required
                    value={vehModelName}
                    onChange={(e) => setVehModelName(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 text-white"
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Classe</span>
                  <select
                    value={vehClass}
                    onChange={(e) =>
                      setVehClass(e.target.value as VehicleClassCode)
                    }
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  >
                    <option value="super">super</option>
                    <option value="sports">sports</option>
                    <option value="muscle">muscle</option>
                    <option value="suv">suv</option>
                    <option value="motorcycle">motorcycle</option>
                    <option value="boat">boat</option>
                    <option value="aircraft">aircraft</option>
                    <option value="offroad">offroad</option>
                    <option value="compact">compact</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Aquisição</span>
                  <select
                    value={vehMethod}
                    onChange={(e) =>
                      setVehMethod(e.target.value as VehicleAcquisitionMethod)
                    }
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  >
                    <option value="street_steal">street_steal</option>
                    <option value="dealership">dealership</option>
                    <option value="secret_spawn">secret_spawn</option>
                    <option value="mission_reward">mission_reward</option>
                    <option value="rental">rental</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Status</span>
                  <select
                    value={vehStatus}
                    onChange={(e) =>
                      setVehStatus(
                        e.target.value as "pending" | "approved" | "rejected"
                      )
                    }
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  >
                    <option value="approved">approved</option>
                    <option value="pending">pending</option>
                    <option value="rejected">rejected</option>
                  </select>
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Preço ($)</span>
                  <input
                    type="number"
                    min="0"
                    value={vehPrice}
                    onChange={(e) => setVehPrice(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Vel. Máx (MPH)</span>
                  <input
                    type="number"
                    min="10"
                    max="400"
                    value={vehSpeed}
                    onChange={(e) => setVehSpeed(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Acel. (1-100)</span>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={vehAccel}
                    onChange={(e) => setVehAccel(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Dirig. (1-100)</span>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={vehHandling}
                    onChange={(e) => setVehHandling(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-bold text-white/70">Descrição / Como conseguir</span>
                <textarea
                  rows={3}
                  required
                  value={vehDescPt}
                  onChange={(e) => setVehDescPt(e.target.value)}
                  className="w-full rounded border border-white/15 bg-[#0e0b1a] p-2 text-white"
                />
              </label>
              <div className="flex flex-wrap gap-4 py-1">
                <label className="flex items-center gap-2 font-bold text-white/80">
                  <input
                    type="checkbox"
                    checked={vehVerified}
                    onChange={(e) => setVehVerified(e.target.checked)}
                    className="size-4 accent-emerald-400"
                  />
                  Verificado
                </label>
                <label className="flex items-center gap-2 font-bold text-white/80">
                  <input
                    type="checkbox"
                    checked={vehKeyCloner}
                    onChange={(e) => setVehKeyCloner(e.target.checked)}
                    className="size-4 accent-amber-400"
                  />
                  Requer Key Cloner
                </label>
                <label className="flex items-center gap-2 font-bold text-white/80">
                  <input
                    type="checkbox"
                    checked={vehWaink}
                    onChange={(e) => setVehWaink(e.target.checked)}
                    className="size-4 accent-sky-400"
                  />
                  Waink Compatível
                </label>
              </div>
              <SocialMediaGalleryField
                imageUrls={galleryImages}
                onChangeImages={setGalleryImages}
                videoUrl={videoUrl}
                onChangeVideoUrl={setVideoUrl}
                disabled={busy}
              />
            </>
          )}

          {/* EASTER EGG FIELDS */}
          {target.kind === "easter_egg" && (
            <>
              <label className="block space-y-1">
                <span className="font-bold text-white/70">Título do Easter Egg</span>
                <input
                  type="text"
                  required
                  value={eggTitlePt}
                  onChange={(e) => setEggTitlePt(e.target.value)}
                  className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 text-white"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Categoria</span>
                  <select
                    value={eggCategory}
                    onChange={(e) =>
                      setEggCategory(
                        e.target.value as
                          | "myth"
                          | "reference"
                          | "ufo"
                          | "secret_event"
                          | "underwater"
                      )
                    }
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  >
                    <option value="myth">myth</option>
                    <option value="reference">reference</option>
                    <option value="ufo">ufo</option>
                    <option value="secret_event">secret_event</option>
                    <option value="underwater">underwater</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Dificuldade</span>
                  <select
                    value={eggDifficulty}
                    onChange={(e) =>
                      setEggDifficulty(
                        e.target.value as "easy" | "medium" | "hard" | "secret"
                      )
                    }
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  >
                    <option value="easy">easy</option>
                    <option value="medium">medium</option>
                    <option value="hard">hard</option>
                    <option value="secret">secret</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Status</span>
                  <select
                    value={eggStatus}
                    onChange={(e) =>
                      setEggStatus(
                        e.target.value as "pending" | "approved" | "rejected"
                      )
                    }
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2 py-1.5 text-white"
                  >
                    <option value="approved">approved</option>
                    <option value="pending">pending</option>
                    <option value="rejected">rejected</option>
                  </select>
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-bold text-white/70">Resumo / Lore</span>
                <textarea
                  rows={3}
                  required
                  value={eggSummaryPt}
                  onChange={(e) => setEggSummaryPt(e.target.value)}
                  className="w-full rounded border border-white/15 bg-[#0e0b1a] p-2 text-white"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Horário</span>
                  <input
                    type="text"
                    value={eggTimeWindow}
                    onChange={(e) => setEggTimeWindow(e.target.value)}
                    placeholder="Ex: 01:00 - 03:00"
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Clima</span>
                  <input
                    type="text"
                    value={eggWeather}
                    onChange={(e) => setEggWeather(e.target.value)}
                    placeholder="Ex: Tempestade"
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Requisito de História</span>
                  <input
                    type="text"
                    value={eggChapterPt}
                    onChange={(e) => setEggChapterPt(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Recompensa</span>
                  <input
                    type="text"
                    value={eggRewardPt}
                    onChange={(e) => setEggRewardPt(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-4 py-1">
                <label className="flex items-center gap-2 font-bold text-white/80">
                  <input
                    type="checkbox"
                    checked={eggVerified}
                    onChange={(e) => setEggVerified(e.target.checked)}
                    className="size-4 accent-emerald-400"
                  />
                  Verificado
                </label>
                <label className="flex items-center gap-2 font-bold text-white/80">
                  <input
                    type="checkbox"
                    checked={eggSpoiler}
                    onChange={(e) => setEggSpoiler(e.target.checked)}
                    className="size-4 accent-fuchsia-400"
                  />
                  Alerta de Spoiler
                </label>
              </div>
              <SocialMediaGalleryField
                imageUrls={galleryImages}
                onChangeImages={setGalleryImages}
                videoUrl={videoUrl}
                onChangeVideoUrl={setVideoUrl}
                disabled={busy}
              />
            </>
          )}

          {/* VIDEO GUIDE FIELDS */}
          {target.kind === "video" && (
            <>
              <label className="block space-y-1">
                <span className="font-bold text-white/70">Título do Vídeo</span>
                <input
                  type="text"
                  required
                  value={vidTitlePt}
                  onChange={(e) => setVidTitlePt(e.target.value)}
                  className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-white/70">URL do Vídeo</span>
                <input
                  type="url"
                  required
                  value={vidUrl}
                  onChange={(e) => setVidUrl(e.target.value)}
                  className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 text-white"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Criador</span>
                  <input
                    type="text"
                    required
                    value={vidCreator}
                    onChange={(e) => setVidCreator(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Canal URL</span>
                  <input
                    type="url"
                    value={vidChannelUrl}
                    onChange={(e) => setVidChannelUrl(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-white/70">Início (seg)</span>
                  <input
                    type="number"
                    min="0"
                    value={vidStartSec}
                    onChange={(e) => setVidStartSec(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-1.5 text-white"
                  />
                </label>
              </div>
            </>
          )}

          {/* SUBMISSION FIELDS */}
          {target.kind === "submission" && (
            <>
              {isNewPinSubmission && subInitial?.status === "approved" && (
                <div className="rounded border border-emerald-400/35 bg-emerald-500/10 px-3 py-2 text-[11px] font-medium text-emerald-200">
                  Alterações neste envio aprovado atualizam também o pino publicado no mapa.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {(() => {
                  const previewX = Number(subPinX);
                  const previewY = Number(subPinY);
                  const modalMapHref =
                    isNewPinSubmission &&
                    Number.isFinite(previewX) &&
                    Number.isFinite(previewY)
                      ? `/?at=${Math.round(previewX)}_${Math.round(previewY)}_5.5&previewTitle=${encodeURIComponent(subPinTitlePt.trim() || "Novo Local")}&previewCat=${encodeURIComponent(subPinCategorySlug.trim())}`
                      : subInitial?.targetPinSlug
                        ? `/?pin=${encodeURIComponent(subInitial.targetPinSlug)}`
                        : null;
                  return modalMapHref ? (
                    <a
                      href={modalMapHref}
                      target="_blank"
                      rel="noreferrer"
                      className="font-gta inline-flex h-8 items-center gap-1.5 rounded border border-emerald-400/40 bg-emerald-500/15 px-3 text-[11px] font-extrabold tracking-wider text-emerald-200 uppercase hover:bg-emerald-500 hover:text-[#141026]"
                    >
                      <MapPin className="size-3.5" />
                      Ver no Mapa
                      <ExternalLink className="size-3 opacity-80" />
                    </a>
                  ) : (
                    <span />
                  );
                })()}

                {isNewPinSubmission && (
                  <button
                    type="button"
                    onClick={() => setSubShowRawJson((prev) => !prev)}
                    className="cursor-pointer rounded border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/75 hover:bg-white/15 hover:text-white"
                  >
                    {subShowRawJson ? "Formulário guiado" : "Editar JSON bruto"}
                  </button>
                )}
              </div>

              {isNewPinSubmission && !subShowRawJson ? (
                <div className="space-y-3">
                  <label className="block space-y-1">
                    <span className="font-bold text-white/70">Título do Local</span>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={160}
                      value={subPinTitlePt}
                      onChange={(e) => setSubPinTitlePt(e.target.value)}
                      className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 text-white"
                    />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="font-bold text-white/70">Categoria (slug)</span>
                      <input
                        type="text"
                        required
                        value={subPinCategorySlug}
                        onChange={(e) => setSubPinCategorySlug(e.target.value)}
                        className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 font-mono text-xs text-sky-200"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-white/70">Região (slug opcional)</span>
                      <input
                        type="text"
                        value={subPinRegionSlug}
                        onChange={(e) => setSubPinRegionSlug(e.target.value)}
                        placeholder="vice-city"
                        className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 font-mono text-xs text-white"
                      />
                    </label>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="font-bold text-white/70">Coordenada X</span>
                      <input
                        type="number"
                        step="1"
                        min={-16384}
                        max={16384}
                        value={subPinX}
                        onChange={(e) => setSubPinX(e.target.value)}
                        className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 font-mono text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-white/70">Coordenada Y</span>
                      <input
                        type="number"
                        step="1"
                        min={-16384}
                        max={16384}
                        value={subPinY}
                        onChange={(e) => setSubPinY(e.target.value)}
                        className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 font-mono text-white"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="font-bold text-white/70">Descrição</span>
                    <textarea
                      rows={3}
                      value={subPinDescriptionPt}
                      onChange={(e) => setSubPinDescriptionPt(e.target.value)}
                      className="w-full rounded border border-white/15 bg-[#0e0b1a] p-2.5 text-white"
                    />
                  </label>
                </div>
              ) : (
                <label className="block space-y-1">
                  <span className="font-bold text-white/70">
                    Payload do Envio (JSON completo: título, legenda, imagens, vídeo)
                  </span>
                  <textarea
                    rows={10}
                    value={subPayloadJson}
                    onChange={(e) => setSubPayloadJson(e.target.value)}
                    className="w-full rounded border border-white/15 bg-[#0e0b1a] p-2.5 font-mono text-[11px] text-emerald-200"
                  />
                </label>
              )}

              <label className="block space-y-1">
                <span className="font-bold text-white/70">Nota da Moderação</span>
                <input
                  type="text"
                  value={subModNotes}
                  onChange={(e) => setSubModNotes(e.target.value)}
                  className="w-full rounded border border-white/15 bg-[#0e0b1a] px-2.5 py-2 text-white"
                />
              </label>
            </>
          )}

          {errorText && (
            <div className="rounded border border-red-400/40 bg-red-500/15 px-3 py-2 text-xs font-medium text-red-200">
              {errorText}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDelete()}
              className={`font-gta inline-flex cursor-pointer items-center gap-1.5 rounded px-3 py-2 text-xs font-extrabold tracking-wider uppercase transition disabled:opacity-50 ${
                confirmDelete
                  ? "bg-red-600 text-white hover:bg-red-500"
                  : "border border-red-400/40 bg-red-500/15 text-red-200 hover:bg-red-500 hover:text-white"
              }`}
            >
              <Trash2 className="size-3.5" />
              {confirmDelete
                ? t("ui.admin.confirm_delete", "Confirmar exclusão definitiva")
                : t("ui.admin.delete_item", "Excluir")}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="cursor-pointer rounded border border-white/20 bg-white/5 px-3 py-2 text-xs font-semibold text-white/80 hover:bg-white/15"
              >
                {t("ui.common.cancel", "Cancelar")}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="font-gta inline-flex cursor-pointer items-center gap-1.5 rounded bg-white px-4 py-2 text-xs font-extrabold tracking-wider text-[#141026] uppercase hover:bg-emerald-300 disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                {t("ui.common.save_changes", "Salvar alterações")}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
