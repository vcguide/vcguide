import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GTA6 Maps — Mapa de Exploração de Leonida",
    short_name: "GTA6 Maps",
    description:
      "Mapa interativo de Leonida e Vice City para GTA 6 com rotas pelas ruas, colecionáveis, códigos de trapaça e modo segunda tela.",
    start_url: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#141026",
    theme_color: "#141026",
    lang: "pt-BR",
    categories: ["games", "navigation", "entertainment"],
    icons: [
      {
        src: "/assets/brand/favicon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/assets/brand/logo-dark.svg",
        sizes: "512x512",
        type: "image/svg+xml",
      },
    ],
  };
}
