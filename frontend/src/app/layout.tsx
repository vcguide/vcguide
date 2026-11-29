import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { CookieConsentBanner } from "@/components/common/CookieConsentBanner";
import { AssetProvider } from "@/context/AssetContext";
import { QueryProvider } from "@/context/QueryProvider";
import { TranslationProvider } from "@/context/TranslationContext";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import "./globals.css";

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-gta-sans",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-gta-display",
  display: "swap",
});

function resolveCanonicalUrl(appConfig: ReturnType<typeof LocalConfigLoader.getAppConfig>): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ??
    appConfig.operationalUrls?.canonicalUrl ??
    "https://vcguide.com.br"
  ).replace(/\/+$/, "");
}

export function generateMetadata(): Metadata {
  const appUrl = resolveCanonicalUrl(LocalConfigLoader.getAppConfig());
  const appConfig = LocalConfigLoader.getAppConfig();
  const assetsConfig = LocalConfigLoader.getAssetsConfig();

  return {
    metadataBase: new URL(appUrl),
    title: {
      default: appConfig.seo.defaultTitle,
      template: appConfig.seo.titleTemplate,
    },
    description: appConfig.seo.description,
    keywords: appConfig.seo.keywords,
    applicationName: appConfig.brand.name,
    authors: [{ name: appConfig.brand.name }],
    creator: appConfig.brand.name,
    publisher: appConfig.brand.name,
    category: "games",
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    icons: {
      icon: [{ url: assetsConfig.branding.favicon, type: "image/svg+xml" }],
      apple: "/assets/brand/apple-touch-icon.png",
    },
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: appConfig.brand.name,
    },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      alternateLocale: ["en_US"],
      url: appUrl,
      siteName: appConfig.brand.name,
      title: appConfig.seo.defaultTitle,
      description: appConfig.seo.description,
      images: [
        {
          url: assetsConfig.branding.ogFallbackImage,
          width: 1200,
          height: 630,
          alt: `${appConfig.brand.name} — ${appConfig.brand.tagline}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: appConfig.seo.defaultTitle,
      description: appConfig.seo.description,
      images: [assetsConfig.branding.ogFallbackImage],
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#141026",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const appConfig = LocalConfigLoader.getAppConfig();
  const appUrl = resolveCanonicalUrl(appConfig);
  const themeConfig = LocalConfigLoader.getThemeConfig();
  const assetsConfig = LocalConfigLoader.getAssetsConfig();
  const availableLanguages = LocalConfigLoader.getAvailableLocales();
  const initialDictionaries = LocalConfigLoader.getAllLocaleDictionaries();
  const initialPinsCount = LocalConfigLoader.getPinsSeedConfig().pins.length;
  const monetization = appConfig.monetization;
  const adsenseClient =
    monetization?.adsenseEnabled && monetization?.adsenseClientId?.trim()
      ? monetization.adsenseClientId.trim()
      : null;

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${appUrl}/#website`,
        url: appUrl,
        name: appConfig.brand.name,
        description: appConfig.seo.description,
        inLanguage: ["pt-BR", "en-US"],
        potentialAction: {
          "@type": "SearchAction",
          target: `${appUrl}/?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        "@id": `${appUrl}/#organization`,
        name: appConfig.brand.name,
        url: appUrl,
        logo: {
          "@type": "ImageObject",
          url: `${appUrl}${assetsConfig.branding.favicon}`,
        },
      },
      {
        "@type": "WebApplication",
        "@id": `${appUrl}/#webapp`,
        name: appConfig.brand.name,
        url: appUrl,
        inLanguage: "pt-BR",
        applicationCategory: "GameApplication",
        operatingSystem: "Web, iOS, Android",
        isAccessibleForFree: true,
        description: appConfig.seo.description,
        featureList: [
          `Mapa interativo de Leonida e Vice City com ${initialPinsCount.toLocaleString("pt-BR")} locais`,
          "Rotas GPS calculadas pelas ruas da cidade",
          "Checklist de colecionáveis com sincronização na nuvem",
          "Códigos de trapaça verificados para PS5 e Xbox Series X|S",
          "Guias em vídeo e dicas da comunidade",
        ],
      },
    ],
  };

  return (
    <html
      lang={appConfig.locale}
      className={`${barlow.variable} ${barlowCondensed.variable} dark h-full w-full overflow-hidden overscroll-none antialiased`}
      style={{ backgroundColor: themeConfig.gradients.oceanWater }}
    >
      <body
        className="h-full w-full overflow-hidden overscroll-none font-sans text-foreground"
        style={{ backgroundColor: themeConfig.gradients.oceanWater }}
      >
        {/* Google Consent Mode v2 default state (denied until explicit user consent) */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments);}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});",
          }}
        />
        {adsenseClient && (
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adsenseClient)}`}
            crossOrigin="anonymous"
          />
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />
        <QueryProvider>
          <AssetProvider assetsConfig={assetsConfig}>
            <TranslationProvider
              initialLanguage={appConfig.locale}
              availableLanguages={availableLanguages}
              initialDictionaries={initialDictionaries}
            >
              {children}
              <CookieConsentBanner />
            </TranslationProvider>
          </AssetProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
