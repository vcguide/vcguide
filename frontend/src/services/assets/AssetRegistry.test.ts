import { describe, expect, it } from "vitest";
import type { AssetsConfigDto } from "@/types/config";
import { AssetRegistry } from "./AssetRegistry";

const sampleAssetsConfig: AssetsConfigDto = {
  version: "1.1.0",
  sprites: {
    baseUrl: "/assets/sprites/leonida-v1",
    pixelRatio: 2,
    atlasJson: "/assets/sprites/leonida-v1@2x.json",
    atlasImage: "/assets/sprites/leonida-v1@2x.svg",
  },
  branding: {
    logoLight: "/assets/brand/logo-light.svg",
    logoDark: "/assets/brand/logo-dark.svg",
    ogFallbackImage: "/assets/brand/og-default.svg",
    favicon: "/favicon.ico",
  },
  placeholders: {
    videoThumbnail: "/assets/placeholders/video-thumb.svg",
    pinScreenshot: "/assets/placeholders/pin-preview.svg",
  },
  icons: {
    bar: { path: "/assets/icons/bar.svg", colorHex: "#ec4899", labelPt: "Bar" },
    landmark: {
      path: "/assets/icons/landmark.svg",
      colorHex: "#fb7185",
      labelPt: "Ponto Turístico",
    },
  },
};

describe("AssetRegistry", () => {
  it("resolves configured icons, branding logos, placeholders, and map sprite IDs with safe fallback", () => {
    const registry = new AssetRegistry(sampleAssetsConfig);

    expect(registry.getIconPath("bar")).toBe("/assets/icons/bar.svg");
    expect(registry.getIconColor("bar")).toBe("#ec4899");
    expect(registry.getMapIconId("bar")).toBe("pin-bar");

    expect(registry.getIconPath("unknown-key")).toBe("/assets/icons/landmark.svg");
    expect(registry.getMapIconId("unknown-key")).toBe("pin-landmark");

    expect(registry.getLogoPath("dark")).toBe("/assets/brand/logo-dark.svg");
    expect(registry.getLogoPath("light")).toBe("/assets/brand/logo-light.svg");
    expect(registry.getPlaceholder("videoThumbnail")).toBe(
      "/assets/placeholders/video-thumb.svg"
    );
    expect(registry.listIcons()).toHaveLength(2);
  });
});
