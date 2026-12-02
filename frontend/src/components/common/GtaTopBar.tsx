"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/assets/BrandLogo";
import { useTranslation } from "@/context/TranslationContext";
import { authApi } from "@/services/api/clients";
import { useAuthStore } from "@/store/useAuthStore";

export type GtaTopBarTab =
  | "map"
  | "progress"
  | "outfits"
  | "vehicles"
  | "easter-eggs"
  | "cheats"
  | "profile"
  | "admin";

interface GtaTopBarProps {
  activeTab: GtaTopBarTab;
  /**
   * When true (used on the Map page), the bar stays hidden on desktop until
   * hovering the top edge, and exposes a compact pull-down pill on mobile.
   */
  autoHide?: boolean;
  onOpenAuthModal?: () => void;
}

export function GtaTopBar({
  activeTab,
  autoHide = false,
  onOpenAuthModal,
}: GtaTopBarProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.role);
  const token = useAuthStore((s) => s.token);
  const setUser = useAuthStore((s) => s.setUser);

  const [hovered, setHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const effectiveRole = role ?? user?.role ?? null;
  const effectivePermissions = effectiveRole?.permissions ?? [];
  const isStaff = Boolean(
    token &&
    effectiveRole &&
    (effectivePermissions.includes("*") ||
      effectivePermissions.includes("admin:ops") ||
      effectivePermissions.includes("moderation:review") ||
      (effectivePermissions.length === 0 && (effectiveRole.weight ?? 0) >= 60))
  );
  const profileHref = user ? `/perfil/${encodeURIComponent(user.username)}` : null;

  /* Auto-sync latest role/profile from /v1/me via shared TanStack Query cache */
  const { data: freshUser } = useQuery({
    queryKey: ["me", token],
    queryFn: () => authApi.getMe(token!),
    enabled: Boolean(token),
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    if (freshUser) {
      setUser(freshUser);
    }
  }, [freshUser, setUser]);

  const handleOpenProfileOrAuth = () => {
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

  const navItems = (
    <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 sm:gap-x-5">
      <Link
        href="/"
        onClick={() => setMobileOpen(false)}
        className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${activeTab === "map"
          ? "border-b-2 border-white pb-0.5 font-extrabold text-white"
          : "font-bold text-white/60 hover:text-white"
          }`}
      >
        {t("ui.nav.map_short", "Mapa")}
      </Link>

      <Link
        href="/progresso"
        onClick={() => setMobileOpen(false)}
        className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${activeTab === "progress"
          ? "border-b-2 border-emerald-400 pb-0.5 font-extrabold text-emerald-300"
          : "font-bold text-white/65 hover:text-emerald-200"
          }`}
      >
        {t("ui.nav.progress", "Progresso")}
      </Link>

      <Link
        href="/outfits"
        onClick={() => setMobileOpen(false)}
        className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${activeTab === "outfits"
          ? "border-b-2 border-pink-400 pb-0.5 font-extrabold text-pink-300"
          : "font-bold text-white/65 hover:text-pink-200"
          }`}
      >
        {t("nav.outfits", "Outfits")}
      </Link>

      <Link
        href="/veiculos"
        onClick={() => setMobileOpen(false)}
        className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${activeTab === "vehicles"
          ? "border-b-2 border-amber-400 pb-0.5 font-extrabold text-amber-300"
          : "font-bold text-white/65 hover:text-amber-200"
          }`}
      >
        {t("nav.vehicles", "Veículos")}
      </Link>

      <Link
        href="/easter-eggs"
        onClick={() => setMobileOpen(false)}
        className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${activeTab === "easter-eggs"
          ? "border-b-2 border-purple-400 pb-0.5 font-extrabold text-purple-300"
          : "font-bold text-white/65 hover:text-purple-200"
          }`}
      >
        {t("nav.easter_eggs", "Easter Eggs")}
      </Link>

      <Link
        href="/codigos"
        onClick={() => setMobileOpen(false)}
        className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${activeTab === "cheats"
          ? "border-b-2 border-white pb-0.5 font-extrabold text-white"
          : "font-bold text-white/60 hover:text-white"
          }`}
      >
        {t("ui.nav.cheats", "Códigos")}
      </Link>

      {profileHref ? (
        <Link
          href={profileHref}
          onClick={() => setMobileOpen(false)}
          className={`font-gta text-xs tracking-wider uppercase transition sm:text-[13px] ${activeTab === "profile"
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
          className={`font-gta cursor-pointer text-xs tracking-wider uppercase transition sm:text-[13px] ${activeTab === "profile"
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
          onClick={() => setMobileOpen(false)}
          className={`font-gta inline-flex items-center gap-1 text-xs tracking-wider uppercase transition sm:text-[13px] ${activeTab === "admin"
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

  /* Identical symmetric 3-column inner layout so nav is mathematically centered on ALL pages */
  const barContent = (
    <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center px-5 py-2.5">
      <Link
        href="/"
        aria-label="VC Guide"
        className="hidden items-center justify-self-start transition hover:opacity-90 sm:inline-flex"
      >
        <BrandLogo brandName="VC Guide" variant="dark" className="h-6" />
      </Link>
      <div className="sm:hidden" />

      <div className="justify-self-center">{navItems}</div>

      <div className="flex items-center justify-end justify-self-end">
        {user && profileHref ? (
          <Link
            href={profileHref}
            className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/85 transition hover:border-sky-300/60 hover:bg-white/10 hover:text-white sm:inline-flex"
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
            className="font-gta hidden cursor-pointer rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-extrabold tracking-wider text-white uppercase transition hover:bg-white hover:text-[#141026] sm:inline-flex"
          >
            {t("ui.nav.sign_in", "Entrar")}
          </button>
        )}
      </div>
    </div>
  );

  /* Fixed Sticky Mode (Profile, Cheats, Admin) */
  if (!autoHide) {
    return (
      <header className="sticky top-0 z-30 border-b border-white/15 bg-[#141026]/85 backdrop-blur-xl">
        {barContent}
      </header>
    );
  }

  /* Auto-Hide Mode (Map Page): Hover top edge on desktop, clean pill toggle on mobile */
  return (
    <>
      {/* Desktop Notch-Only Hover/Focus Trigger (Does not intercept top-left/top-right HUD) */}
      <button
        type="button"
        onClick={openHover}
        onMouseEnter={openHover}
        onMouseLeave={closeHoverDelayed}
        onFocus={openHover}
        aria-label={t("ui.nav.show_topbar", "Mostrar barra de navegação superior")}
        className={`fixed top-0 left-1/2 z-40 hidden -translate-x-1/2 cursor-pointer px-6 pt-1.5 pb-2 transition-opacity duration-200 md:block ${hovered ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
      >
        <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-[#141026]/80 px-4 py-1 shadow-lg backdrop-blur-md transition hover:border-white/40 hover:bg-[#141026]">
          <span className="h-1 w-10 rounded-full bg-white/65" />
        </div>
      </button>

      {/* Desktop Full-Width Sliding Bar (Closes only when mouse and focus leave the bar) */}
      <header
        onMouseEnter={openHover}
        onMouseLeave={closeHoverDelayed}
        onFocusCapture={openHover}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            closeHoverDelayed();
          }
        }}
        className={`fixed inset-x-0 top-0 z-40 hidden border-b border-white/15 bg-[#141026]/94 shadow-2xl backdrop-blur-xl transition-all duration-200 focus-within:pointer-events-auto focus-within:translate-y-0 focus-within:opacity-100 md:block ${hovered
          ? "translate-y-0 opacity-100"
          : "pointer-events-none -translate-y-full opacity-0"
          }`}
      >
        {barContent}
      </header>

      {/* Mobile Compact Pull-Down Pill */}
      <div className="fixed top-2 left-1/2 z-40 -translate-x-1/2 md:hidden">
        {!mobileOpen ? (
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label={t("ui.nav.open_menu", "Abrir menu de navegação")}
            className="font-gta inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/20 bg-[#141026]/90 px-3 py-1 text-[11px] font-extrabold tracking-wider text-white uppercase shadow-xl backdrop-blur-md"
          >
            <span>{t("ui.nav.menu", "Menu")}</span>
            <ChevronDown className="size-3.5 text-sky-300" />
          </button>
        ) : (
          <>
            <div
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 -z-10 bg-black/40 backdrop-blur-[2px]"
            />
            <div className="flex max-w-[94vw] items-center gap-3 rounded-2xl border border-white/20 bg-[#141026]/95 px-4 py-2.5 shadow-2xl backdrop-blur-xl">
              {navItems}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={t("ui.nav.close_menu", "Fechar menu")}
                className="cursor-pointer rounded-full p-0.5 text-white/60 hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
