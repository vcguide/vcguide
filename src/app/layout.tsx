import type { Metadata, Viewport } from "next";
import "./globals.css";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3400";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "GTA6Maps Brasil — Mapa Interativo de Leonida e Vice City com Guias em Vídeo",
    template: "%s | GTA6Maps Brasil",
  },
  description:
    "Mapa interativo brasileiro do GTA 6 em Leonida e Vice City. Encontre colecionáveis, lojas, veículos, códigos de trapaça e assista a guias curtos em vídeo mostrando como chegar.",
  keywords: [
    "GTA 6 mapa interativo",
    "GTA VI mapa Brasil",
    "Leonida mapa",
    "Vice City GTA 6",
    "colecionáveis GTA 6",
    "códigos GTA 6",
  ],
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "GTA6Maps Brasil",
    title: "GTA6Maps Brasil — Mapa Interativo de Leonida e Vice City",
    description:
      "Explore Leonida e Vice City com filtros em português, checklist de progresso e vídeos curtos ensinando a chegar em cada ponto.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark h-full antialiased">
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        {children}
      </body>
    </html>
  );
}
