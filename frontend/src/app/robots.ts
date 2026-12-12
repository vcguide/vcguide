import type { MetadataRoute } from "next";
import { resolveCanonicalBaseUrl } from "@/utils/seoSchema";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = resolveCanonicalBaseUrl();

  const disallowPaths = ["/admin", "/api/", "/v1/admin/"];

  return {
    rules: [
      {
        userAgent: [
          "Googlebot",
          "Googlebot-Image",
          "Mediapartners-Google",
          "AdsBot-Google",
          "AdsBot-Google-Mobile",
          "Bingbot",
          "Applebot",
          "DuckDuckBot",
          "Yandex",
          "Twitterbot",
          "facebookexternalhit",
          "WhatsApp",
          "Discordbot",
          "LinkedInBot",
          "TelegramBot",
          "Slackbot",
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "PerplexityBot",
          "Google-Extended",
        ],
        allow: "/",
        disallow: disallowPaths,
      },
      {
        userAgent: [
          "AhrefsBot",
          "SemrushBot",
          "MJ12bot",
          "DotBot",
          "BLEXBot",
          "Bytespider",
          "PetalBot",
          "DataForSeoBot",
        ],
        disallow: "/",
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
