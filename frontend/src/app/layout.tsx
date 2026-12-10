import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { EmailVerificationBanner } from "@/components/auth/EmailVerificationBanner";
import { CookieConsentBanner } from "@/components/common/CookieConsentBanner";
import { LanguageSuggestionBanner } from "@/components/common/LanguageSuggestionBanner";
import { RouteTelemetryTracker } from "@/components/common/RouteTelemetryTracker";
import { TemporaryAnnouncementModal } from "@/components/common/TemporaryAnnouncementModal";
import { AssetProvider } from "@/context/AssetContext";
import { MonetizationProvider } from "@/context/MonetizationContext";
import { QueryProvider } from "@/context/QueryProvider";
import { TranslationProvider } from "@/context/TranslationContext";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import { resolveCanonicalBaseUrl } from "@/utils/seoSchema";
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

export function generateMetadata(): Metadata {
  const appUrl = resolveCanonicalBaseUrl();
  const appConfig = LocalConfigLoader.getAppConfig();
  const assetsConfig = LocalConfigLoader.getAssetsConfig();

  const googleVerification =
    process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() ||
    appConfig.seo.googleSiteVerification?.trim() ||
    undefined;
  const bingVerification =
    process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim() ||
    appConfig.seo.bingSiteVerification?.trim() ||
    undefined;
  const yandexVerification =
    process.env.NEXT_PUBLIC_YANDEX_SITE_VERIFICATION?.trim() || undefined;
  const adsenseClientMeta =
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim() ||
    (appConfig.monetization?.adsenseEnabled &&
    appConfig.monetization?.adsenseClientId?.trim()
      ? appConfig.monetization.adsenseClientId.trim()
      : undefined);

  const verificationOther: Record<string, string> = {};
  if (bingVerification) {
    verificationOther["msvalidate.01"] = bingVerification;
  }
  const metadataOther: Record<string, string> = {};
  if (adsenseClientMeta) {
    metadataOther["google-adsense-account"] = adsenseClientMeta;
  }

  return {
    metadataBase: new URL(appUrl),
    alternates: {
      canonical: "./",
      languages: {
        "pt-BR": appUrl,
        "en-US": appUrl,
        "x-default": appUrl,
      },
    },
    title: {
      default: appConfig.seo.defaultTitle,
      template: appConfig.seo.titleTemplate,
    },
    description: appConfig.seo.description,
    keywords: appConfig.seo.keywords,
    applicationName: appConfig.brand.name,
    authors: [{ name: appConfig.brand.name, url: appUrl }],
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
    ...(googleVerification || yandexVerification || bingVerification
      ? {
          verification: {
            ...(googleVerification ? { google: googleVerification } : {}),
            ...(yandexVerification ? { yandex: yandexVerification } : {}),
            ...(Object.keys(verificationOther).length > 0
              ? { other: verificationOther }
              : {}),
          },
        }
      : {}),
    ...(Object.keys(metadataOther).length > 0 ? { other: metadataOther } : {}),
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: assetsConfig.branding.favicon, type: "image/svg+xml" },
        {
          url: "/assets/brand/favicon-16x16.png",
          sizes: "16x16",
          type: "image/png",
        },
        {
          url: "/assets/brand/favicon-32x32.png",
          sizes: "32x32",
          type: "image/png",
        },
        {
          url: "/assets/brand/favicon-48x48.png",
          sizes: "48x48",
          type: "image/png",
        },
        {
          url: "/assets/brand/icon-192.png",
          sizes: "192x192",
          type: "image/png",
        },
        {
          url: "/assets/brand/icon-512.png",
          sizes: "512x512",
          type: "image/png",
        },
      ],
      shortcut: ["/favicon.ico"],
      apple: [
        {
          url: "/assets/brand/apple-touch-icon.png",
          sizes: "180x180",
          type: "image/png",
        },
      ],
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
          type: "image/png",
          alt: `${appConfig.brand.name} — ${appConfig.brand.tagline}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      site: "@vcguidemaps",
      creator: "@vcguidemaps",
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
  const appUrl = resolveCanonicalBaseUrl();
  const themeConfig = LocalConfigLoader.getThemeConfig();
  const assetsConfig = LocalConfigLoader.getAssetsConfig();
  const availableLanguages = LocalConfigLoader.getAvailableLocales();
  const initialDictionaries = LocalConfigLoader.getAllLocaleDictionaries();
  const initialPinsCount = LocalConfigLoader.getPinsSeedConfig().pins.length;
  const monetization = appConfig.monetization;
  const adsenseClient =
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim() ||
    (monetization?.adsenseEnabled && monetization?.adsenseClientId?.trim()
      ? monetization.adsenseClientId.trim()
      : null);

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
        publisher: { "@id": `${appUrl}/#organization` },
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
        sameAs: ["https://x.com/vcguidemaps"],
        logo: {
          "@type": "ImageObject",
          url: `${appUrl}/assets/brand/icon-512.png`,
          width: 512,
          height: 512,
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
      <head>
        <link
          rel="search"
          type="application/opensearchdescription+xml"
          title={`${appConfig.brand.name} (GTA 6)`}
          href="/opensearch.xml"
        />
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
      </head>
      <body
        className="h-full w-full overflow-hidden overscroll-none font-sans text-foreground"
        style={{ backgroundColor: themeConfig.gradients.oceanWater }}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />
        <QueryProvider>
          <AssetProvider assetsConfig={assetsConfig}>
            <MonetizationProvider monetization={monetization}>
              <TranslationProvider
                initialLanguage={appConfig.locale}
                availableLanguages={availableLanguages}
                initialDictionaries={initialDictionaries}
              >
                <Suspense fallback={null}>
                  <RouteTelemetryTracker />
                </Suspense>
                {children}
                <TemporaryAnnouncementModal
                  announcement={appConfig.announcement}
                />
                <Suspense fallback={null}>
                  <EmailVerificationBanner />
                </Suspense>
                <LanguageSuggestionBanner />
                <CookieConsentBanner />
              </TranslationProvider>
            </MonetizationProvider>
          </AssetProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
