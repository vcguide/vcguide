import type { Metadata, Viewport } from "next";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";
import "./globals.css";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3400";
const appConfig = LocalConfigLoader.getAppConfig();
const themeConfig = LocalConfigLoader.getThemeConfig();

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: appConfig.seo.defaultTitle,
    template: appConfig.seo.titleTemplate,
  },
  description: appConfig.seo.description,
  keywords: appConfig.seo.keywords,
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: appConfig.brand.name,
    title: appConfig.seo.defaultTitle,
    description: appConfig.brand.heroDescription,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: themeConfig.tokens.backgroundDark,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang={appConfig.locale} className="dark h-full antialiased">
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        {children}
      </body>
    </html>
  );
}
