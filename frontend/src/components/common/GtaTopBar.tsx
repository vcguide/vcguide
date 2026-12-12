"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Award,
  Car,
  Gamepad2,
  Globe,
  MapPin,
  Menu,
  ShieldCheck,
  Shirt,
  Sparkles,
  Trophy,
  UserCircle2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/assets/BrandLogo";
import { AdSlot } from "@/components/monetization/AdSlot";
import { useTranslation } from "@/context/TranslationContext";
import { telemetry } from "@/services/analytics/TelemetryClient";
import { authApi } from "@/services/api/clients";
import { useAuthStore } from "@/store/useAuthStore";

export type GtaTopBarTab =
  | "map"
  | "progress"
  | "outfits"
  | "vehicles"
  | "easter-eggs"
  | "cheats"
  | "about"
  | "profile"
  | "admin";

interface GtaTopBarProps {
  activeTab: GtaTopBarTab;
  /**
   * When true (used on the Map page), the bar stays hidden on desktop until
   * hovering the top edge, and opens cleanly via external mobile drawer trigger.
   */
  autoHide?: boolean;
  /**
   * Hides the mobile sticky header strip when another specialized mobile bar
   * (such as MapSidebar on /) already renders the top search/menu controls.
   */
  hideMobileHeader?: boolean;
  mobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
  onOpenAuthModal?: () => void;
}

export function GtaTopBar({
  activeTab,
  autoHide = false,
  hideMobileHeader = false,
  mobileOpen: controlledMobileOpen,
  onMobileOpenChange,
  onOpenAuthModal,
}: GtaTopBarProps) {
  const { language, availableLanguages, setLanguage, t } = useTranslation();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.role);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setUser = useAuthStore((s) => s.setUser);

  const [hovered, setHovered] = useState(false);
  const [uncontrolledMobileOpen, setUncontrolledMobileOpen] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const mobileOpen =
    controlledMobileOpen !== undefined
      ? controlledMobileOpen
      : uncontrolledMobileOpen;
  const setMobileOpen = (next: boolean) => {
    if (onMobileOpenChange) {
      onMobileOpenChange(next);
    } else {
      setUncontrolledMobileOpen(next);
    }
  };

  const effectiveRole = role ?? user?.role ?? null;
  const effectivePermissions = effectiveRole?.permissions ?? [];
  const isStaff = Boolean(
    isAuthenticated &&
      effectiveRole &&
      (effectivePermissions.includes("*") ||
        effectivePermissions.includes("admin:ops") ||
        effectivePermissions.includes("moderation:review") ||
        (effectivePermissions.length === 0 && (effectiveRole.weight ?? 0) >= 60))
  );
  const profileHref = user ? `/perfil/${encodeURIComponent(user.username)}` : null;

  /* Auto-sync latest role/profile from /v1/me via shared TanStack Query cache */
  const { data: freshUser } = useQuery({
    queryKey: ["me", user?.id],
    queryFn: () => authApi.getMe(),
    enabled: isAuthenticated,
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    if (freshUser) {
      setUser(freshUser);
    }
  }, [freshUser, setUser]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleOpenProfileOrAuth = () => {
    telemetry.trackButtonClick("topbar_auth_trigger", "navigation");
    setMobileOpen(false);
    if (onOpenAuthModal) {
      onOpenAuthModal();
      return;
    }
    router.push("/?auth=login");
  };

  const openHover = () => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setHovered(true);
  };

  const closeHoverDelayed = () => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setHovered(false);
    }, 180);
  };

  const desktopNavItems = (
    <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 sm:gap-x-5">
      <Link
        href="/"
        onClick={() => telemetry.trackButtonClick("nav_map", "topbar_desktop")}
        className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${
          activeTab === "map"
            ? "border-b-2 border-white pb-0.5 font-extrabold text-white"
            : "font-bold text-white/60 hover:text-white"
        }`}
      >
        {t("ui.nav.map_short", "Mapa")}
      </Link>

      <Link
        href="/progresso"
        onClick={() =>
          telemetry.trackButtonClick("nav_progress", "topbar_desktop")
        }
        className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${
          activeTab === "progress"
            ? "border-b-2 border-emerald-400 pb-0.5 font-extrabold text-emerald-300"
            : "font-bold text-white/65 hover:text-emerald-200"
        }`}
      >
        {t("ui.nav.progress", "Progresso")}
      </Link>

      <Link
        href="/outfits"
        onClick={() =>
          telemetry.trackButtonClick("nav_outfits", "topbar_desktop")
        }
        className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${
          activeTab === "outfits"
            ? "border-b-2 border-pink-400 pb-0.5 font-extrabold text-pink-300"
            : "font-bold text-white/65 hover:text-pink-200"
        }`}
      >
        {t("nav.outfits", "Outfits")}
      </Link>

      <Link
        href="/veiculos"
        onClick={() =>
          telemetry.trackButtonClick("nav_vehicles", "topbar_desktop")
        }
        className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${
          activeTab === "vehicles"
            ? "border-b-2 border-amber-400 pb-0.5 font-extrabold text-amber-300"
            : "font-bold text-white/65 hover:text-amber-200"
        }`}
      >
        {t("nav.vehicles", "Veículos")}
      </Link>

      <Link
        href="/easter-eggs"
        onClick={() =>
          telemetry.trackButtonClick("nav_easter_eggs", "topbar_desktop")
        }
        className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${
          activeTab === "easter-eggs"
            ? "border-b-2 border-purple-400 pb-0.5 font-extrabold text-purple-300"
            : "font-bold text-white/65 hover:text-purple-200"
        }`}
      >
        {t("nav.easter_eggs", "Easter Eggs")}
      </Link>

      <Link
        href="/codigos"
        onClick={() =>
          telemetry.trackButtonClick("nav_cheats", "topbar_desktop")
        }
        className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${
          activeTab === "cheats"
            ? "border-b-2 border-white pb-0.5 font-extrabold text-white"
            : "font-bold text-white/60 hover:text-white"
        }`}
      >
        {t("ui.nav.cheats", "Códigos")}
      </Link>

      <Link
        href="/sobre"
        onClick={() => telemetry.trackButtonClick("nav_about", "topbar_desktop")}
        className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${
          activeTab === "about"
            ? "border-b-2 border-sky-300 pb-0.5 font-extrabold text-sky-300"
            : "font-bold text-white/60 hover:text-white"
        }`}
      >
        {t("ui.nav.about", "Sobre")}
      </Link>

      {profileHref ? (
        <Link
          href={profileHref}
          onClick={() =>
            telemetry.trackButtonClick("nav_profile", "topbar_desktop")
          }
          className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${
            activeTab === "profile"
              ? "border-b-2 border-white pb-0.5 font-extrabold text-white"
              : "font-bold text-white/60 hover:text-white"
          }`}
        >
          {t("ui.nav.profile", "Perfil")}
        </Link>
      ) : (
        <button
          type="button"
          onClick={handleOpenProfileOrAuth}
          className={`font-gta cursor-pointer text-xs tracking-wider uppercase transition sm:text-[13px] ${
            activeTab === "profile"
              ? "border-b-2 border-white pb-0.5 font-extrabold text-white"
              : "font-bold text-white/60 hover:text-white"
          }`}
        >
          {t("ui.nav.profile", "Perfil")}
        </button>
      )}

      {isStaff && (
        <Link
          href="/admin"
          onClick={() =>
            telemetry.trackButtonClick("nav_admin", "topbar_desktop")
          }
          className={`font-gta inline-flex items-center gap-1 text-xs tracking-wider uppercase transition sm:text-[13px] ${
            activeTab === "admin"
              ? "border-b-2 border-sky-300 pb-0.5 font-extrabold text-sky-300"
              : "font-bold text-sky-300/75 hover:text-sky-200"
          }`}
        >
          <ShieldCheck className="size-3.5" />
          {t("ui.nav.admin", "Admin")}
        </Link>
      )}
    </nav>
  );

  const desktopBarContent = (
    <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center px-5 py-2.5">
      <Link
        href="/"
        aria-label="VC Guide"
        className="inline-flex items-center justify-self-start transition hover:opacity-90"
      >
        <BrandLogo brandName="VC Guide" variant="dark" className="h-6" />
      </Link>

      <div className="justify-self-center">{desktopNavItems}</div>

      <div className="flex items-center justify-end justify-self-end">
        {user && profileHref ? (
          <Link
            href={profileHref}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/85 transition hover:border-sky-300/60 hover:bg-white/10 hover:text-white"
          >
            <span
              className="size-2 rounded-full"
              style={{
                backgroundColor: effectiveRole?.colorHex ?? "#38bdf8",
              }}
            />
            <span className="max-w-[120px] truncate">@{user.username}</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleOpenProfileOrAuth}
            className="font-gta inline-flex cursor-pointer rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-extrabold tracking-wider text-white uppercase transition hover:bg-white hover:text-[#141026]"
          >
            {t("ui.nav.sign_in", "Entrar")}
          </button>
        )}
      </div>
    </div>
  );

  const mobileLinks: Array<{
    key: string;
    href: string;
    label: string;
    active: boolean;
    accent: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: "map",
      href: "/",
      label: t("ui.nav.map_short", "Mapa Interativo"),
      active: activeTab === "map",
      accent: "text-sky-300",
      icon: MapPin,
    },
    {
      key: "progress",
      href: "/progresso",
      label: t("ui.nav.progress", "Progresso 100%"),
      active: activeTab === "progress",
      accent: "text-emerald-300",
      icon: Trophy,
    },
    {
      key: "story",
      href: "/progresso/historia",
      label: t("ui.progress.tab_story", "História (Capítulos 1–5)"),
      active: false,
      accent: "text-amber-300",
      icon: Award,
    },
    {
      key: "outfits",
      href: "/outfits",
      label: t("nav.outfits", "Outfits & Lojas"),
      active: activeTab === "outfits",
      accent: "text-pink-300",
      icon: Shirt,
    },
    {
      key: "vehicles",
      href: "/veiculos",
      label: t("nav.vehicles", "Veículos & Garagem"),
      active: activeTab === "vehicles",
      accent: "text-amber-300",
      icon: Car,
    },
    {
      key: "easter_eggs",
      href: "/easter-eggs",
      label: t("nav.easter_eggs", "Easter Eggs"),
      active: activeTab === "easter-eggs",
      accent: "text-purple-300",
      icon: Sparkles,
    },
    {
      key: "cheats",
      href: "/codigos",
      label: t("ui.nav.cheats", "Códigos de Trapaça"),
      active: activeTab === "cheats",
      accent: "text-sky-200",
      icon: Gamepad2,
    },
    {
      key: "about",
      href: "/sobre",
      label: t("ui.nav.about", "Sobre & Contato"),
      active: activeTab === "about",
      accent: "text-sky-300",
      icon: Globe,
    },
  ];

  const mobileDrawer = mobileOpen ? (
    <div className="fixed inset-0 z-50 md:hidden">
      <button
        type="button"
        aria-label={t("ui.nav.close_menu", "Fechar menu")}
        onClick={() => setMobileOpen(false)}
        className="fixed inset-0 bg-black/65 backdrop-blur-sm"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t("ui.nav.menu_aria", "Menu de navegação")}
        className="fixed inset-y-0 left-0 flex w-[82vw] max-w-[320px] flex-col border-r border-white/20 bg-[#141026]/98 text-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/15 bg-gradient-to-r from-[#241a47] to-[#141026] px-4 py-3.5">
          <BrandLogo brandName="VC Guide" variant="dark" className="h-6" />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label={t("ui.nav.close_menu", "Fechar menu")}
            className="flex size-10 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/80 hover:bg-white/15 hover:text-white"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Account Strip */}
        <div className="border-b border-white/10 p-3">
          {user && profileHref ? (
            <Link
              href={profileHref}
              onClick={() => {
                telemetry.trackButtonClick("drawer_profile", "mobile_drawer");
                setMobileOpen(false);
              }}
              className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="font-gta flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#6d4dd6] to-[#38bdf8] text-xs font-extrabold text-white">
                  {user.username.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">
                    {user.displayName || user.username}
                  </div>
                  <div className="truncate text-[11px] text-white/60">
                    @{user.username} • {t("ui.nav.profile", "Perfil")}
                  </div>
                </div>
              </div>
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleOpenProfileOrAuth}
              className="font-gta flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold tracking-wider text-[#141026] uppercase shadow-lg"
            >
              <UserCircle2 className="size-4" />
              <span>{t("ui.nav.sign_in", "Entrar ou Criar Conta")}</span>
            </button>
          )}
        </div>

        {/* Generous 48px Touch Nav Links */}
        <nav className="vice-scroll flex-1 space-y-1 overflow-y-auto p-3">
          {mobileLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={() => {
                  telemetry.trackButtonClick(
                    `drawer_nav_${item.key}`,
                    "mobile_drawer"
                  );
                  setMobileOpen(false);
                }}
                className={`font-gta flex min-h-12 items-center gap-3 rounded-xl border px-3.5 text-sm font-extrabold tracking-wider uppercase transition ${
                  item.active
                    ? "border-white/40 bg-white text-[#141026]"
                    : "border-transparent bg-white/[0.03] text-white/85 hover:border-white/15 hover:bg-white/[0.08]"
                }`}
              >
                <Icon
                  className={`size-4.5 shrink-0 ${
                    item.active ? "text-[#141026]" : item.accent
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {isStaff && (
            <Link
              href="/admin"
              onClick={() => {
                telemetry.trackButtonClick("drawer_nav_admin", "mobile_drawer");
                setMobileOpen(false);
              }}
              className={`font-gta flex min-h-12 items-center gap-3 rounded-xl border px-3.5 text-sm font-extrabold tracking-wider uppercase transition ${
                activeTab === "admin"
                  ? "border-sky-300 bg-sky-400 text-[#141026]"
                  : "border-sky-400/25 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20"
              }`}
            >
              <ShieldCheck className="size-4.5 shrink-0" />
              <span>{t("ui.nav.admin", "Admin")}</span>
            </Link>
          )}

          <AdSlot slotKey="mobile_nav_drawer" className="mt-2" />
        </nav>

        {/* Inline Language Switcher inside Drawer */}
        <div className="border-t border-white/15 bg-black/30 p-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-white/55 uppercase">
            <Globe className="size-3" />
            <span>{t("ui.home.language_label", "Idioma")}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {availableLanguages.map((lang) => {
              const active = language === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    telemetry.trackButtonClick(
                      `drawer_lang_${lang}`,
                      "mobile_drawer"
                    );
                    setLanguage(lang);
                  }}
                  className={`font-gta min-h-10 cursor-pointer rounded-lg border text-xs font-extrabold tracking-wider uppercase transition ${
                    active
                      ? "border-white bg-white text-[#141026]"
                      : "border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
                  }`}
                >
                  {lang === "pt-BR" ? "🇧🇷 Português" : "🇺🇸 English"}
                </button>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  ) : null;

  /* Fixed Sticky Mode (Map desktop, Profile, Cheats, Outfits, Vehicles, Progress, Admin) */
  if (!autoHide) {
    return (
      <>
        <header
          className={`sticky top-0 z-30 border-b border-white/15 bg-[#141026]/90 backdrop-blur-xl ${
            hideMobileHeader ? "hidden md:block" : ""
          }`}
        >
          <div className="hidden md:block">{desktopBarContent}</div>
          {!hideMobileHeader && (
            <div className="flex h-14 items-center justify-between gap-2 px-3 md:hidden">
            <button
              type="button"
              onClick={() => {
                telemetry.trackButtonClick("mobile_menu_open", "sticky_topbar");
                setMobileOpen(true);
              }}
              aria-label={t("ui.nav.open_menu", "Abrir menu de navegação")}
              className="flex size-10 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white"
            >
              <Menu className="size-5" />
            </button>

            <Link
              href="/"
              aria-label="VC Guide"
              className="inline-flex items-center"
            >
              <BrandLogo brandName="VC Guide" variant="dark" className="h-5" />
            </Link>

            {user && profileHref ? (
              <Link
                href={profileHref}
                className="inline-flex h-9 max-w-[118px] items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 text-[11px] font-bold text-white"
              >
                <span className="truncate">@{user.username}</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleOpenProfileOrAuth}
                className="font-gta inline-flex h-9 cursor-pointer items-center rounded-full bg-white px-3 text-[11px] font-extrabold tracking-wider text-[#141026] uppercase"
              >
                {t("ui.nav.sign_in", "Entrar")}
              </button>
            )}
            </div>
          )}
        </header>
        {mobileDrawer}
      </>
    );
  }

  /* Auto-Hide Mode (Map Page): Hover top edge on desktop, slide-over drawer controlled cleanly on mobile */
  return (
    <>
      <button
        type="button"
        onClick={openHover}
        onMouseEnter={openHover}
        onMouseLeave={closeHoverDelayed}
        onFocus={openHover}
        aria-label={t(
          "ui.nav.show_topbar",
          "Mostrar barra de navegação superior"
        )}
        className={`fixed top-0 left-1/2 z-40 hidden -translate-x-1/2 cursor-pointer px-6 pt-1.5 pb-2 transition-opacity duration-200 md:block ${
          hovered ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-[#141026]/80 px-4 py-1 shadow-lg backdrop-blur-md transition hover:border-white/40 hover:bg-[#141026]">
          <span className="h-1 w-10 rounded-full bg-white/65" />
        </div>
      </button>

      <header
        onMouseEnter={openHover}
        onMouseLeave={closeHoverDelayed}
        onFocusCapture={openHover}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            closeHoverDelayed();
          }
        }}
        className={`fixed inset-x-0 top-0 z-40 hidden border-b border-white/15 bg-[#141026]/94 shadow-2xl backdrop-blur-xl transition-all duration-200 focus-within:pointer-events-auto focus-within:translate-y-0 focus-within:opacity-100 md:block ${
          hovered
            ? "translate-y-0 opacity-100"
            : "pointer-events-none -translate-y-full opacity-0"
        }`}
      >
        {desktopBarContent}
      </header>

      {mobileDrawer}
    </>
  );
}
