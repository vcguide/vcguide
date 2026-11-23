import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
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

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3400";
const appConfig = LocalConfigLoader.getAppConfig();
const themeConfig = LocalConfigLoader.getThemeConfig();
const assetsConfig = LocalConfigLoader.getAssetsConfig();
const availableLanguages = LocalConfigLoader.getAvailableLocales();
const initialDictionaries = LocalConfigLoader.getAllLocaleDictionaries();

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: appConfig.seo.defaultTitle,
    template: appConfig.seo.titleTemplate,
  },
  description: appConfig.seo.description,
  keywords: appConfig.seo.keywords,
  icons: {
    icon: assetsConfig.branding.favicon,
    apple: assetsConfig.branding.favicon,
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
    siteName: appConfig.brand.name,
    title: appConfig.seo.defaultTitle,
    description: appConfig.brand.heroDescription,
    images: [assetsConfig.branding.ogFallbackImage],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: themeConfig.gradients.oceanWater,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebApplication",
              name: appConfig.brand.name,
              url: appUrl,
              inLanguage: "pt-BR",
              applicationCategory: "GameApplication",
              isAccessibleForFree: true,
              description: appConfig.seo.description,
            }),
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
            </TranslationProvider>
          </AssetProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
