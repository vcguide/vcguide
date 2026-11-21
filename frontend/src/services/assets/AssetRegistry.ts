import type { Map as MapLibreMap } from "maplibre-gl";
import type {
  AssetIconEntryDto,
  AssetsConfigDto,
} from "@/types/config";

const FALLBACK_ICON: AssetIconEntryDto = {
  path: "/assets/icons/landmark.svg",
  colorHex: "#ec4899",
  labelPt: "Local",
};

/**
 * POO Front-End Asset Manager enforcing zero hardcoded asset paths across
 * React components and MapLibre GL JS WebGL symbol layers.
 */
export class AssetRegistry {
  private readonly config: AssetsConfigDto;

  constructor(config: AssetsConfigDto) {
    this.config = config;
  }

  public getConfig(): AssetsConfigDto {
    return this.config;
  }

  public getBranding(): AssetsConfigDto["branding"] {
    return this.config.branding;
  }

  public getLogoPath(variant: "dark" | "light" = "dark"): string {
    return variant === "light"
      ? this.config.branding.logoLight
      : this.config.branding.logoDark;
  }

  public getPlaceholder(
    key: keyof AssetsConfigDto["placeholders"]
  ): string {
    return this.config.placeholders[key];
  }

  public getIcon(key: string): AssetIconEntryDto {
    return this.config.icons[key] ?? FALLBACK_ICON;
  }

  public getIconPath(key: string): string {
    return this.getIcon(key).path;
  }

  public getIconColor(key: string): string {
    return this.getIcon(key).colorHex;
  }

  public getMapIconId(key: string): string {
    const resolvedKey = this.config.icons[key] ? key : "landmark";
    return `pin-${resolvedKey}`;
  }

  public listIcons(): Array<{ key: string } & AssetIconEntryDto> {
    return Object.entries(this.config.icons).map(([key, item]) => ({
      key,
      ...item,
    }));
  }

  /**
   * Loads configured SVG icons once into crisp 2x RGBA canvases and registers
   * them inside MapLibre WebGL textures (`pin-<key>`) with fallback circles.
   */
  public async registerMapBadgeImages(map: MapLibreMap): Promise<void> {
    if (typeof window === "undefined") return;

    const entries = Object.entries(this.config.icons);
    await Promise.all(
      entries.map(async ([key, icon]) => {
        const imageId = this.getMapIconId(key);
        if (map.hasImage(imageId)) return;

        const imageData = await this.rasterizeSvgBadge(
          icon.path,
          icon.colorHex,
          56
        );
        if (!map.hasImage(imageId)) {
          map.addImage(imageId, imageData, {
            pixelRatio: this.config.sprites.pixelRatio || 2,
          });
        }
      })
    );
  }

  private rasterizeSvgBadge(
    url: string,
    fallbackColorHex: string,
    sizePx: number
  ): Promise<ImageData> {
    return new Promise((resolve) => {
      const canvas = document.createElement("canvas");
      canvas.width = sizePx;
      canvas.height = sizePx;
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        resolve(new ImageData(sizePx, sizePx));
        return;
      }

      const drawFallback = () => {
        ctx.clearRect(0, 0, sizePx, sizePx);
        ctx.fillStyle = fallbackColorHex;
        ctx.beginPath();
        ctx.roundRect(6, 6, sizePx - 12, sizePx - 12, 14);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
        resolve(ctx.getImageData(0, 0, sizePx, sizePx));
      };

      const img = new window.Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        ctx.clearRect(0, 0, sizePx, sizePx);
        ctx.save();
        ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 2;
        ctx.drawImage(img, 4, 4, sizePx - 8, sizePx - 8);
        ctx.restore();
        resolve(ctx.getImageData(0, 0, sizePx, sizePx));
      };
      img.onerror = drawFallback;
      img.src = url;
    });
  }
}
