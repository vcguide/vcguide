"use client";

import { BadgeCheck, Car, Plus, Trash2, X } from "lucide-react";
import React, { useEffect, useState } from "react";
import { MapPinSelect } from "@/components/common/MapPinSelect";
import { SocialMediaGalleryField } from "@/components/common/SocialMediaGalleryField";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { vehicleApi } from "@/services/api/clients";
import { ErrorMapper } from "@/services/errors/ErrorMapper";
import type { VehicleDto, VehiclesMetaDto } from "@/types/catalog";

interface VehicleSubmitModalProps {
  open: boolean;
  meta: VehiclesMetaDto;
  token: string;
  isStaffAutoApprove?: boolean;
  onClose: () => void;
  onCreated: (vehicle: VehicleDto) => void;
  onNotify?: (kind: "success" | "info" | "error", text: string) => void;
}

interface SpawnDraft {
  pinSlug: string;
  spawnType: "fixed" | "random_traffic" | "dealership" | "mission" | "mod_shop";
  conditionPt: string;
}

const SPAWN_TYPES: Array<SpawnDraft["spawnType"]> = [
  "fixed",
  "dealership",
  "random_traffic",
  "mission",
  "mod_shop",
];

export function VehicleSubmitModal({
  open,
  meta,
  token,
  isStaffAutoApprove = false,
  onClose,
  onCreated,
  onNotify,
}: VehicleSubmitModalProps) {
  const { language, t } = useTranslation();

  const [manufacturer, setManufacturer] = useState("");
  const [modelName, setModelName] = useState("");
  const [vehicleClass, setVehicleClass] = useState<string>(
    meta.classes[0]?.code ?? "sports"
  );
  const [acquisitionMethod, setAcquisitionMethod] = useState<string>(
    meta.acquisitionMethods[0]?.code ?? "street_steal"
  );
  const [priceUsd, setPriceUsd] = useState("");
  const [topSpeedMph, setTopSpeedMph] = useState("");
  const [accelerationScore, setAccelerationScore] = useState("");
  const [handlingScore, setHandlingScore] = useState("");
  const [keyClonerRequired, setKeyClonerRequired] = useState(false);
  const [wainkCompatible, setWainkCompatible] = useState(false);
  const [recommendedModShopPinSlug, setRecommendedModShopPinSlug] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [descriptionPt, setDescriptionPt] = useState("");
  const [locations, setLocations] = useState<SpawnDraft[]>([
    { pinSlug: "", spawnType: "fixed", conditionPt: "" },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const validLocations = locations.filter((l) => l.pinSlug.trim().length > 0);
  const canSubmit =
    !isSubmitting &&
    manufacturer.trim().length >= 2 &&
    modelName.trim().length >= 2 &&
    descriptionPt.trim().length >= 10 &&
    validLocations.length >= 1;

  const updateLocation = (index: number, patch: Partial<SpawnDraft>) => {
    setLocations((prev) =>
      prev.map((loc, idx) => (idx === index ? { ...loc, ...patch } : loc))
    );
  };

  const addLocationRow = () => {
    if (locations.length >= 5) return;
    setLocations((prev) => [
      ...prev,
      { pinSlug: "", spawnType: "fixed", conditionPt: "" },
    ]);
  };

  const removeLocationRow = (index: number) => {
    if (locations.length <= 1) return;
    setLocations((prev) => prev.filter((_, idx) => idx !== index));
  };

  const toNullableInt = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    return Number.isFinite(num) ? Math.round(num) : null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setIsSubmitting(true);
    try {
      const created = await vehicleApi.submitVehicle(
        {
          manufacturer: manufacturer.trim(),
          modelName: modelName.trim(),
          vehicleClass,
          acquisitionMethod,
          priceUsd: toNullableInt(priceUsd),
          topSpeedMph: toNullableInt(topSpeedMph),
          accelerationScore: toNullableInt(accelerationScore),
          handlingScore: toNullableInt(handlingScore),
          keyClonerRequired,
          wainkCompatible,
          recommendedModShopPinSlug: recommendedModShopPinSlug.trim() || null,
          imageUrl: imageUrls[0] ?? null,
          imageUrls,
          videoUrl: videoUrl.trim() || null,
          descriptionPt: descriptionPt.trim(),
          locations: validLocations.map((loc) => ({
            pinSlug: loc.pinSlug,
            spawnType: loc.spawnType,
            conditionPt: loc.conditionPt.trim() || null,
          })),
        },
        token
      );

      telemetry.track({
        eventType: "vehicle_submitted",
        metadata: {
          vehicleClass,
          status: created.status,
          locationsCount: created.locations.length,
        },
      });

      setManufacturer("");
      setModelName("");
      setPriceUsd("");
      setTopSpeedMph("");
      setAccelerationScore("");
      setHandlingScore("");
      setKeyClonerRequired(false);
      setWainkCompatible(false);
      setRecommendedModShopPinSlug("");
      setImageUrls([]);
      setVideoUrl("");
      setDescriptionPt("");
      setLocations([{ pinSlug: "", spawnType: "fixed", conditionPt: "" }]);

      onCreated(created);
      onClose();
      onNotify?.(
        created.status === "approved" ? "success" : "info",
        created.status === "approved"
          ? t(
              "ui.social.posted_instant_notice",
              "Publicado imediatamente no catálogo de Leonida!"
            )
          : t(
              "ui.social.pending_review_notice",
              "Enviado! Seu post foi para a fila de moderação."
            )
      );
    } catch (err) {
      onNotify?.("error", ErrorMapper.normalize(err, t).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(
        "ui.vehicles.submit_modal_title",
        "Cadastrar Veículo da Comunidade"
      )}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-amber-400/35 bg-[#141026] text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/15 bg-gradient-to-r from-[#281644] to-[#141026] px-5 py-3.5">
          <h2 className="font-gta flex items-center gap-2 text-base font-extrabold tracking-wider text-white uppercase">
            <Car className="size-4 text-amber-400" />
            {t(
              "ui.vehicles.submit_modal_title",
              "Cadastrar Veículo da Comunidade"
            )}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="cursor-pointer rounded-full border border-white/15 bg-white/5 p-1.5 text-white/70 hover:bg-white/15 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="vice-scroll flex flex-1 flex-col gap-4 overflow-y-auto p-5"
        >
          {isStaffAutoApprove && (
            <div className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-200">
              <BadgeCheck className="size-3.5 text-emerald-400" />
              {t(
                "ui.social.staff_instant_badge",
                "Equipe: publicação imediata sem fila"
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
                {t("ui.vehicles.manufacturer_label", "Fabricante")}
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                placeholder="Ex: Grotti, Pegassi, Bravado..."
                className="h-9 w-full rounded border border-white/15 bg-black/40 px-3 text-xs text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
                {t("ui.vehicles.model_label", "Modelo")}
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={160}
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="Ex: Cheetah Classic Leonida"
                className="h-9 w-full rounded border border-white/15 bg-black/40 px-3 text-xs text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
                Classe
              </label>
              <select
                value={vehicleClass}
                onChange={(e) => setVehicleClass(e.target.value)}
                className="h-9 w-full rounded border border-white/15 bg-black/50 px-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
              >
                {meta.classes.map((cls) => (
                  <option key={cls.code} value={cls.code}>
                    {language === "en-US" ? cls.labelEn : cls.labelPt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
                Método de Obtenção
              </label>
              <select
                value={acquisitionMethod}
                onChange={(e) => setAcquisitionMethod(e.target.value)}
                className="h-9 w-full rounded border border-white/15 bg-black/50 px-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
              >
                {meta.acquisitionMethods.map((m) => (
                  <option key={m.code} value={m.code}>
                    {language === "en-US" ? m.labelEn : m.labelPt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
                {t("ui.vehicles.price_label", "Valor ($ USD)")}
              </label>
              <input
                type="number"
                min={0}
                value={priceUsd}
                onChange={(e) => setPriceUsd(e.target.value)}
                placeholder="450000"
                className="h-9 w-full rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
                {t("ui.vehicles.speed_label", "Vel. Máxima (MPH)")}
              </label>
              <input
                type="number"
                min={10}
                max={400}
                value={topSpeedMph}
                onChange={(e) => setTopSpeedMph(e.target.value)}
                placeholder="195"
                className="h-9 w-full rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
                {t("ui.vehicles.accel_label", "Aceleração")} (1-100)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={accelerationScore}
                onChange={(e) => setAccelerationScore(e.target.value)}
                placeholder="88"
                className="h-9 w-full rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
                {t("ui.vehicles.handling_label", "Dirigibilidade")} (1-100)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={handlingScore}
                onChange={(e) => setHandlingScore(e.target.value)}
                placeholder="84"
                className="h-9 w-full rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-white/85">
              <input
                type="checkbox"
                checked={wainkCompatible}
                onChange={(e) => setWainkCompatible(e.target.checked)}
                className="size-4 accent-sky-400"
              />
              {t("ui.vehicles.waink_compatible", "Compatível WAiNK")}
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-white/85">
              <input
                type="checkbox"
                checked={keyClonerRequired}
                onChange={(e) => setKeyClonerRequired(e.target.checked)}
                className="size-4 accent-amber-400"
              />
              {t("ui.vehicles.key_cloner_required", "Exige Key Cloner")}
            </label>
          </div>

          <MapPinSelect
            value={recommendedModShopPinSlug}
            onChange={setRecommendedModShopPinSlug}
            allowEmpty
            emptyLabel="Nenhuma / Opcional"
            preferredCategories={["mod-shops", "pay-n-spray", "garages", "car-washes"]}
            label={t("ui.vehicles.mod_shop_label", "Oficina recomendada")}
            placeholder="Filtrar oficina ou garagem..."
          />

          <div className="rounded-lg border border-amber-400/25 bg-amber-500/5 p-3">
            <div className="mb-2 text-[11px] font-bold tracking-wider text-amber-200 uppercase">
              {t(
                "ui.vehicles.photo_callout",
                "Fotos do Veículo (recomendado para destacar no Showroom)"
              )}
            </div>
            <SocialMediaGalleryField
              imageUrls={imageUrls}
              onChangeImages={setImageUrls}
              videoUrl={videoUrl}
              onChangeVideoUrl={setVideoUrl}
              disabled={isSubmitting}
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-white/70 uppercase">
              {t(
                "ui.vehicles.description_label",
                "Detalhes e comportamento do veículo"
              )}
            </label>
            <textarea
              required
              minLength={10}
              maxLength={800}
              rows={2}
              value={descriptionPt}
              onChange={(e) => setDescriptionPt(e.target.value)}
              placeholder="Descreva onde aparece, como obter sem polícia, modificações recomendadas..."
              className="w-full rounded border border-white/15 bg-black/40 p-2.5 text-xs text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {/* Spawn Locations */}
          <div className="space-y-3 rounded-lg border border-white/10 bg-black/30 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                {t("ui.vehicles.spawn_pin_label", "Local / Pino no Mapa")} (
                {locations.length}/5)
              </span>
              {locations.length < 5 && (
                <button
                  type="button"
                  onClick={addLocationRow}
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-white/80 hover:bg-white/15"
                >
                  <Plus className="size-3" />
                  Adicionar local
                </button>
              )}
            </div>

            {locations.map((loc, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded border border-white/10 bg-black/25 p-2.5"
              >
                <div className="grid gap-2 sm:grid-cols-[1fr_150px_auto]">
                  <MapPinSelect
                    value={loc.pinSlug}
                    onChange={(slug) => updateLocation(idx, { pinSlug: slug })}
                    preferredCategories={[
                      "car-dealership",
                      "car-rental",
                      "helipad",
                      "boat-dock",
                      "vehicle-spawn",
                    ]}
                    required
                    placeholder="Selecione o pino no mapa..."
                  />
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-white/60 uppercase">
                      {t("ui.vehicles.spawn_type_label", "Tipo de Spawn")}
                    </label>
                    <select
                      value={loc.spawnType}
                      onChange={(e) =>
                        updateLocation(idx, {
                          spawnType: e.target.value as SpawnDraft["spawnType"],
                        })
                      }
                      className="mt-0.5 h-9 w-full rounded border border-white/15 bg-black/50 px-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                    >
                      {SPAWN_TYPES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  {locations.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLocationRow(idx)}
                      className="self-end p-2 text-rose-300 hover:text-white"
                      aria-label="Remover local"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  maxLength={240}
                  value={loc.conditionPt}
                  onChange={(e) =>
                    updateLocation(idx, { conditionPt: e.target.value })
                  }
                  placeholder={t(
                    "ui.vehicles.spawn_condition_label",
                    "Como encontrar / Condição (ex: estacionado atrás do galpão à noite)"
                  )}
                  className="h-8 w-full rounded border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-white/15 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded border border-white/15 px-3.5 py-2 text-xs font-semibold text-white/75 hover:bg-white/10"
            >
              {t("ui.pin.photo_cancel_btn", "Cancelar")}
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="font-gta cursor-pointer rounded bg-amber-500 px-4 py-2 text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow hover:bg-amber-400 disabled:opacity-45"
            >
              {isSubmitting
                ? t("ui.common.saving", "Salvando...")
                : t("ui.vehicles.submit_btn", "Enviar Veículo")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
