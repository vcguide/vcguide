"use client";

import { X } from "lucide-react";
import React from "react";
import { useTranslation } from "@/context/TranslationContext";
import type { CategoryConfigItemDto, RegionConfigItemDto } from "@/types/config";

interface NewMarkerDrawerProps {
  coords: { x: number; y: number };
  tab: "personal" | "public";
  titleInput: string;
  bodyInput: string;
  categorySlug: string;
  regionSlug: string;
  categories: CategoryConfigItemDto[];
  regions: RegionConfigItemDto[];
  isAdminDirect: boolean;
  isSubmitting: boolean;
  onChangeCoords: (coords: { x: number; y: number }) => void;
  onChangeTab: (tab: "personal" | "public") => void;
  onChangeTitle: (value: string) => void;
  onChangeBody: (value: string) => void;
  onChangeCategory: (slug: string) => void;
  onChangeRegion: (slug: string) => void;
  onSavePersonal: (e: React.FormEvent) => void;
  onSubmitPublic: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function NewMarkerDrawer({
  coords,
  tab,
  titleInput,
  bodyInput,
  categorySlug,
  regionSlug,
  categories,
  regions,
  isAdminDirect,
  isSubmitting,
  onChangeCoords,
  onChangeTab,
  onChangeTitle,
  onChangeBody,
  onChangeCategory,
  onChangeRegion,
  onSavePersonal,
  onSubmitPublic,
  onClose,
}: NewMarkerDrawerProps) {
  const { language, t } = useTranslation();

  return (
    <aside
      role="dialog"
      aria-label={t("ui.marker.title", "Novo Marcador")}
      className="fixed right-3 bottom-3 z-40 max-h-[85dvh] w-[calc(100vw-1.5rem)] max-w-[368px] overflow-y-auto rounded-lg border border-sky-400/40 bg-[#141026]/96 text-white shadow-2xl backdrop-blur-xl md:top-16 md:bottom-auto"
    >
      <div className="w-full overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/15 bg-gradient-to-br from-[#1b1533] via-[#31235c] to-[#4d358c] px-4 py-3">
          <div>
            <h2 className="font-gta text-lg font-extrabold tracking-wider text-white uppercase">
              {t("ui.marker.title", "Novo Marcador")}
            </h2>
            <p className="font-mono text-[11px] text-sky-300">
              X: {Math.round(coords.x)} • Y: {Math.round(coords.y)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("ui.pin.photo_cancel_btn", "Fechar")}
            className="cursor-pointer rounded border border-white/20 bg-black/25 p-1.5 text-white/85 transition hover:bg-white hover:text-[#141026]"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-4">
          <div className="mb-3 rounded border border-sky-400/30 bg-sky-400/10 px-3 py-2 text-[11px] text-sky-200">
            {t(
              "ui.marker.drag_hint",
              "Arraste o pino azul no mapa ou clique no local exato para posicionar."
            )}
          </div>

          <div className="mb-3 grid grid-cols-2 rounded border border-white/15 bg-black/30 p-0.5">
            <button
              type="button"
              onClick={() => onChangeTab("personal")}
              className={`font-gta cursor-pointer rounded-sm py-2 text-xs font-bold tracking-wider uppercase transition ${
                tab === "personal"
                  ? "bg-white text-[#141026]"
                  : "text-white/65 hover:text-white"
              }`}
            >
              {t("ui.marker.tab_personal", "Marcador Pessoal")}
            </button>
            <button
              type="button"
              onClick={() => onChangeTab("public")}
              className={`font-gta cursor-pointer rounded-sm py-2 text-xs font-bold tracking-wider uppercase transition ${
                tab === "public"
                  ? "bg-white text-[#141026]"
                  : "text-white/65 hover:text-white"
              }`}
            >
              {isAdminDirect
                ? t("ui.marker.tab_publish", "Publicar Pino")
                : t("ui.marker.tab_suggest", "Sugerir Novo Pino")}
            </button>
          </div>

          <form
            onSubmit={(e) => {
              if (tab === "personal") {
                onSavePersonal(e);
              } else {
                onSubmitPublic(e);
              }
            }}
            className="flex flex-col gap-3"
          >
            <div>
              <label
                htmlFor="new-marker-title"
                className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
              >
                {t("ui.marker.name_label", "Nome do local")}
              </label>
              <input
                id="new-marker-title"
                type="text"
                required
                minLength={3}
                autoFocus
                value={titleInput}
                onChange={(e) => onChangeTitle(e.target.value)}
                placeholder={
                  tab === "personal"
                    ? "Ex.: Carro raro / Voltar depois"
                    : "Ex.: Bar Ocean View"
                }
                className="h-9 w-full rounded border border-white/20 bg-black/35 px-3 text-xs text-white placeholder:text-white/35 focus:border-white focus:outline-none"
              />
            </div>

            {tab === "public" && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="new-marker-category"
                    className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                  >
                    {t("ui.marker.category_label", "Categoria")}
                  </label>
                  <select
                    id="new-marker-category"
                    value={categorySlug}
                    onChange={(e) => onChangeCategory(e.target.value)}
                    className="h-9 w-full rounded border border-white/20 bg-[#1b1533] px-2.5 text-xs text-white focus:border-white focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.slug} value={cat.slug}>
                        {language === "en-US" ? cat.nameEn : cat.namePt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="new-marker-region"
                    className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                  >
                    {t("ui.marker.region_label", "Região")}
                  </label>
                  <select
                    id="new-marker-region"
                    value={regionSlug}
                    onChange={(e) => onChangeRegion(e.target.value)}
                    className="h-9 w-full rounded border border-white/20 bg-[#1b1533] px-2.5 text-xs text-white focus:border-white focus:outline-none"
                  >
                    {regions.map((reg) => (
                      <option key={reg.slug} value={reg.slug}>
                        {language === "en-US" ? reg.nameEn : reg.namePt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="new-marker-coord-x"
                  className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                >
                  X
                </label>
                <input
                  id="new-marker-coord-x"
                  type="number"
                  value={Math.round(coords.x)}
                  onChange={(e) =>
                    onChangeCoords({
                      ...coords,
                      x: Number(e.target.value) || 0,
                    })
                  }
                  className="h-8 w-full rounded border border-white/20 bg-black/35 px-2.5 font-mono text-xs text-white focus:border-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="new-marker-coord-y"
                  className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
                >
                  Y
                </label>
                <input
                  id="new-marker-coord-y"
                  type="number"
                  value={Math.round(coords.y)}
                  onChange={(e) =>
                    onChangeCoords({
                      ...coords,
                      y: Number(e.target.value) || 0,
                    })
                  }
                  className="h-8 w-full rounded border border-white/20 bg-black/35 px-2.5 font-mono text-xs text-white focus:border-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="new-marker-description"
                className="font-gta mb-1 block text-xs font-bold tracking-wider text-white/75 uppercase"
              >
                {t("ui.marker.desc_label", "Descrição (opcional)")}
              </label>
              <textarea
                id="new-marker-description"
                rows={3}
                value={bodyInput}
                onChange={(e) => onChangeBody(e.target.value)}
                placeholder={
                  tab === "personal"
                    ? t(
                        "ui.marker.personal_desc_placeholder",
                        "Anotação visível só para você..."
                      )
                    : t(
                        "ui.marker.public_desc_placeholder",
                        "Como achar, detalhes do local..."
                      )
                }
                className="w-full rounded border border-white/20 bg-black/35 p-2.5 text-xs text-white placeholder:text-white/35 focus:border-white focus:outline-none"
              />
            </div>

            <p className="text-[11px] text-white/55">
              {tab === "personal"
                ? t(
                    "ui.marker.personal_saved_notice",
                    "Salvo apenas no seu navegador."
                  )
                : isAdminDirect
                  ? t(
                      "ui.marker.admin_direct_notice",
                      "Modo Administrador: entra direto no mapa agora, sem moderação e sem @usuário."
                    )
                  : t(
                      "ui.marker.moderation_notice",
                      "O pino será enviado para a fila de moderação antes de aparecer para todos."
                    )}
            </p>

            <button
              type="submit"
              disabled={isSubmitting}
              className="font-gta h-10 cursor-pointer rounded bg-white text-sm font-extrabold tracking-wider text-[#141026] uppercase shadow transition hover:bg-sky-200 disabled:opacity-60"
            >
              {isSubmitting
                ? "..."
                : tab === "personal"
                  ? t("ui.marker.save_personal", "Salvar Marcador Pessoal")
                  : isAdminDirect
                    ? t("ui.marker.publish_btn", "Publicar no Mapa")
                    : t("ui.marker.submit_btn", "Enviar para Análise")}
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
