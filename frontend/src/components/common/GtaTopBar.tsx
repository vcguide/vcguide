"use client";

import { ArrowLeft, ChevronDown, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useAuthStore } from "@/store/useAuthStore";

export type GtaTopBarTab = "map" | "profile" | "cheats" | "admin";

interface GtaTopBarProps {
  activeTab: GtaTopBarTab;
  /**
   * When true (used on the Map page), the bar stays hidden on desktop until
   * hovering the top edge, and exposes a compact pull-down pill on mobile.
   */
  autoHide?: boolean;
  onOpenAuthModal?: () => void;
}

const STAFF_ROLES = new Set(["moderator", "admin", "owner"]);

export function GtaTopBar({
  activeTab,
  autoHide = false,
  onOpenAuthModal,
}: GtaTopBarProps) {
  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.role);
  const token = useAuthStore((s) => s.token);

  const [hovered, setHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const isStaff = Boolean(token && role && STAFF_ROLES.has(role.code));
  const profileHref = user ? `/perfil/${encodeURIComponent(user.username)}` : null;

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
    <nav className="flex items-center gap-5 sm:gap-7">
      <Link
        href="/"
        onClick={() => setMobileOpen(false)}
        className={`font-gta text-sm tracking-wider uppercase transition ${
          activeTab === "map"
            ? "border-b-2 border-white pb-0.5 font-extrabold text-white"
            : "font-bold text-white/60 hover:text-white"
        }`}
      >
        Mapa
      </Link>

      {profileHref ? (
        <Link
          href={profileHref}
          onClick={() => setMobileOpen(false)}
          className={`font-gta text-sm tracking-wider uppercase transition ${
            activeTab === "profile"
              ? "border-b-2 border-white pb-0.5 font-extrabold text-white"
              : "font-bold text-white/60 hover:text-white"
          }`}
        >
          Perfil
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            onOpenAuthModal?.();
          }}
          className={`font-gta cursor-pointer text-sm tracking-wider uppercase transition ${
            activeTab === "profile"
              ? "border-b-2 border-white pb-0.5 font-extrabold text-white"
              : "font-bold text-white/60 hover:text-white"
          }`}
        >
          Perfil
        </button>
      )}

      <Link
        href="/codigos"
        onClick={() => setMobileOpen(false)}
        className={`font-gta text-sm tracking-wider uppercase transition ${
          activeTab === "cheats"
            ? "border-b-2 border-white pb-0.5 font-extrabold text-white"
            : "font-bold text-white/60 hover:text-white"
        }`}
      >
        Códigos
      </Link>

      {isStaff && (
        <Link
          href="/admin"
          onClick={() => setMobileOpen(false)}
          className={`font-gta inline-flex items-center gap-1 text-sm tracking-wider uppercase transition ${
            activeTab === "admin"
              ? "border-b-2 border-sky-300 pb-0.5 font-extrabold text-sky-300"
              : "font-bold text-sky-300/75 hover:text-sky-200"
          }`}
        >
          <ShieldCheck className="size-3.5" />
          Admin
        </Link>
      )}
    </nav>
  );

  /* Fixed Sticky Mode (Profile, Cheats, Admin, SEO pages) */
  if (!autoHide) {
    return (
      <header className="sticky top-0 z-30 border-b border-white/15 bg-[#141026]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link
            href="/"
            className="font-gta inline-flex shrink-0 items-center gap-1.5 text-xs font-bold tracking-wider text-white/80 uppercase transition hover:text-white sm:text-sm"
          >
            <ArrowLeft className="size-4" />
            <span className="hidden sm:inline">Voltar ao Mapa</span>
          </Link>

          {navItems}

          <div className="font-gta hidden shrink-0 text-xs font-bold tracking-wider text-sky-300 uppercase sm:block">
            GTA6 MAPS
          </div>
        </div>
      </header>
    );
  }

  /* Auto-Hide Mode (Map Page): Hover top edge on desktop, clean pill toggle on mobile */
  return (
    <>
      {/* Desktop Hover Trigger Zone + Subtle Top Indicator */}
      <div
        onMouseEnter={openHover}
        onMouseLeave={closeHoverDelayed}
        className="fixed inset-x-0 top-0 z-40 hidden md:block"
      >
        {/* Subtle center handle visible when bar is tucked away */}
        <div
          className={`pointer-events-none flex justify-center pt-1.5 transition-opacity duration-200 ${
            hovered ? "opacity-0" : "opacity-100"
          }`}
        >
          <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#141026]/70 px-3 py-0.5 text-[9px] font-bold tracking-widest text-white/70 uppercase shadow-lg backdrop-blur-md">
            <span className="h-1 w-6 rounded-full bg-white/50" />
          </div>
        </div>

        {/* Sliding GTA 6 Pause Header */}
        <header
          className={`fixed inset-x-0 top-0 border-b border-white/15 bg-[#141026]/92 shadow-2xl backdrop-blur-xl transition-all duration-200 ${
            hovered
              ? "translate-y-0 opacity-100"
              : "pointer-events-none -translate-y-full opacity-0"
          }`}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
            <span className="font-gta text-xs font-extrabold tracking-wider text-sky-300 uppercase">
              GTA6 MAPS
            </span>

            {navItems}

            <div className="font-gta text-xs font-bold tracking-wider text-white/70 uppercase">
              {user ? `@${user.username}` : "Leonida"}
            </div>
          </div>
        </header>
      </div>

      {/* Mobile Compact Pull-Down Pill (Never collides with left/right controls) */}
      <div className="fixed top-2 left-1/2 z-40 -translate-x-1/2 md:hidden">
        {!mobileOpen ? (
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu de navegação"
            className="font-gta inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/20 bg-[#141026]/90 px-3 py-1 text-[11px] font-extrabold tracking-wider text-white uppercase shadow-xl backdrop-blur-md"
          >
            <span>Menu</span>
            <ChevronDown className="size-3.5 text-sky-300" />
          </button>
        ) : (
          <>
            <div
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 -z-10 bg-black/40 backdrop-blur-[2px]"
            />
            <div className="flex items-center gap-4 rounded-full border border-white/20 bg-[#141026]/95 px-4 py-2 shadow-2xl backdrop-blur-xl">
              {navItems}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Fechar menu"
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
