"use client";

import { ChevronDown, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AuthApiService } from "@/services/api/AuthApiService";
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
  const setUser = useAuthStore((s) => s.setUser);

  const [hovered, setHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const effectiveRole = role ?? user?.role ?? null;
  const isStaff = Boolean(
    token && effectiveRole && STAFF_ROLES.has(effectiveRole.code)
  );
  const profileHref = user ? `/perfil/${encodeURIComponent(user.username)}` : null;

  /* Auto-sync latest role/profile from /v1/me when token exists (picks up role promotions automatically) */
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const authApi = new AuthApiService();
    void authApi
      .getMe(token)
      .then((freshUser) => {
        if (!cancelled && freshUser) {
          setUser(freshUser);
        }
      })
      .catch(() => {
        /* Keep existing session state on transient network error */
      });
    return () => {
      cancelled = true;
    };
  }, [token, setUser]);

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
    <nav className="flex items-center justify-center gap-6 sm:gap-8">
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

  /* Identical symmetric 3-column inner layout so nav is mathematically centered on ALL pages */
  const barContent = (
    <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center px-5 py-3">
      <Link
        href="/"
        className="font-gta hidden justify-self-start text-xs font-extrabold tracking-widest text-sky-300 uppercase transition hover:text-white sm:inline-block"
      >
        GTA6 MAPS
      </Link>
      <div className="sm:hidden" />

      <div className="justify-self-center">{navItems}</div>

      <div aria-hidden="true" />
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
      {/* Desktop Notch-Only Hover Trigger (Does not intercept top-left/top-right HUD) */}
      <div
        onMouseEnter={openHover}
        onMouseLeave={closeHoverDelayed}
        className={`fixed top-0 left-1/2 z-40 hidden -translate-x-1/2 cursor-pointer px-6 pt-1.5 pb-2 transition-opacity duration-200 md:block ${
          hovered ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-[#141026]/80 px-4 py-1 shadow-lg backdrop-blur-md transition hover:border-white/40 hover:bg-[#141026]">
          <span className="h-1 w-10 rounded-full bg-white/65" />
        </div>
      </div>

      {/* Desktop Full-Width Sliding Bar (Closes only when mouse leaves the bar itself) */}
      <header
        onMouseEnter={openHover}
        onMouseLeave={closeHoverDelayed}
        className={`fixed inset-x-0 top-0 z-40 hidden border-b border-white/15 bg-[#141026]/94 shadow-2xl backdrop-blur-xl transition-all duration-200 md:block ${
          hovered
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
