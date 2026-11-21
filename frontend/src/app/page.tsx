import {
  CheckCircle2,
  Compass,
  MapPin,
  PlayCircle,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { HeaderBar } from "@/components/common/HeaderBar";
import { Button } from "@/components/ui/button";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

const iconRegistry: Record<string, LucideIcon> = {
  "map-pin": MapPin,
  "play-circle": PlayCircle,
  "check-circle": CheckCircle2,
  smartphone: Smartphone,
};

export default function HomePage() {
  const appConfig = LocalConfigLoader.getAppConfig();
  const themeConfig = LocalConfigLoader.getThemeConfig();
  const assetsConfig = LocalConfigLoader.getAssetsConfig();
  const apiBaseUrl =
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3401";

  return (
    <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-10 sm:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(168,85,247,0.22),transparent_42%),radial-gradient(circle_at_bottom_right,rgba(249,115,22,0.18),transparent_42%)]"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col gap-10">
        <HeaderBar
          logoSrc={assetsConfig.branding.logoDark}
          brandName={appConfig.brand.name}
        />

        <header className="flex flex-col gap-5">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-amber-200 backdrop-blur">
            <Compass className="size-3.5 text-pink-400" />
            {appConfig.brand.badgeLabel}
          </div>

          <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-5xl">
            {appConfig.brand.heroTitlePrefix}{" "}
            <span className="bg-gradient-to-r from-fuchsia-400 via-pink-400 to-amber-300 bg-clip-text text-transparent">
              {appConfig.brand.heroTitleHighlight}
            </span>
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
            {appConfig.brand.heroDescription}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              style={{ backgroundImage: themeConfig.gradients.primaryCta }}
              className="text-white hover:opacity-95"
            >
              {appConfig.landing.primaryCtaLabel}
            </Button>
            <a
              href={`${apiBaseUrl}/docs`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center justify-center rounded-md border border-white/15 bg-white/5 px-4 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/10"
            >
              {appConfig.landing.secondaryCtaLabel}
            </a>
          </div>
        </header>

        <section
          aria-label="Diferenciais configurados"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {appConfig.landing.highlights.map((item) => {
            const Icon = iconRegistry[item.iconKey] ?? Compass;
            return (
              <article
                key={item.title}
                className="rounded-xl border border-white/10 bg-zinc-900/75 p-5 backdrop-blur-sm"
              >
                <Icon className="mb-3 size-5 text-pink-400" />
                <h2 className="mb-1.5 text-sm font-semibold text-white">
                  {item.title}
                </h2>
                <p className="text-xs leading-relaxed text-zinc-400">
                  {item.description}
                </p>
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
}
