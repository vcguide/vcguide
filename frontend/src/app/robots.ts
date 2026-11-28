import type { MetadataRoute } from "next";
import { LocalConfigLoader } from "@/services/api/LocalConfigLoader";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ??
    LocalConfigLoader.getAppConfig().operationalUrls?.canonicalUrl ??
    "https://gta6maps.com.br"
  ).replace(/\/+$/, "");

  const disallowPaths = ["/admin", "/api/"];

  return {
    rules: [
      {
        userAgent: [
          "Googlebot",
          "Bingbot",
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "PerplexityBot",
          "Google-Extended",
          "Applebot",
        ],
        allow: "/",
        disallow: disallowPaths,
      },
      {
        userAgent: "*",
        allow: "/",
        disallow: disallowPaths,
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
