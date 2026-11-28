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

  public getSpriteBaseUrl(origin?: string): string {
    const base = this.config.sprites.baseUrl;
    if (!origin || /^https?:\/\//i.test(base)) {
      return base;
    }
    return `${origin.replace(/\/+$/, "")}${base.startsWith("/") ? base : `/${base}`}`;
  }

  public async registerSingleFallbackBadge(
    map: MapLibreMap,
    imageId: string
  ): Promise<void> {
    if (typeof window === "undefined" || map.hasImage(imageId)) return;
    const rawKey = imageId.startsWith("pin-") ? imageId.slice(4) : imageId;
    const icon = this.getIcon(rawKey);
    const data = await this.rasterizeSvgBadge(icon.path, icon.colorHex, 56);
    if (!map.hasImage(imageId)) {
      map.addImage(imageId, data, {
        pixelRatio: this.config.sprites.pixelRatio || 2,
      });
    }
  }

  public listIcons(): Array<{ key: string } & AssetIconEntryDto> {
    return Object.entries(this.config.icons).map(([key, item]) => ({
      key,
      ...item,
    }));
  }

  /**
   * Loads prebuilt 2x Sprite Atlas (`leonida-v1@2x.json` + `.png`) in a single
   * HTTP roundtrip and registers every icon inside MapLibre WebGL textures,
   * falling back to per-icon canvas rasterization if any icon is missing.
   */
  public async registerMapBadgeImages(map: MapLibreMap): Promise<void> {
    if (typeof window === "undefined") return;

    const entries = Object.entries(this.config.icons);
    const atlasMap = await this.loadAtlasMetadata();

    if (atlasMap) {
      const spriteImg = await this.loadHtmlImage(
        this.withAssetVersion(this.config.sprites.atlasImage)
      );
      if (spriteImg) {
        const scratch = document.createElement("canvas");
        const ctx = scratch.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          let loadedAll = true;
          for (const [key] of entries) {
            const imageId = this.getMapIconId(key);
            if (map.hasImage(imageId)) continue;
            const rect = atlasMap[imageId];
            if (!rect || rect.width <= 0 || rect.height <= 0) {
              loadedAll = false;
              continue;
            }
            if (scratch.width !== rect.width || scratch.height !== rect.height) {
              scratch.width = rect.width;
              scratch.height = rect.height;
            } else {
              ctx.clearRect(0, 0, rect.width, rect.height);
            }
            ctx.drawImage(
              spriteImg,
              rect.x,
              rect.y,
              rect.width,
              rect.height,
              0,
              0,
              rect.width,
              rect.height
            );
            const data = ctx.getImageData(0, 0, rect.width, rect.height);
            if (!map.hasImage(imageId)) {
              map.addImage(imageId, data, {
                pixelRatio: rect.pixelRatio || this.config.sprites.pixelRatio || 2,
              });
            }
          }
          if (loadedAll) return;
        }
      }
    }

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

  private async loadAtlasMetadata(): Promise<Record<
    string,
    { x: number; y: number; width: number; height: number; pixelRatio?: number }
  > | null> {
    try {
      const res = await fetch(
        this.withAssetVersion(this.config.sprites.atlasJson),
        {
          cache: "force-cache",
        }
      );
      if (!res.ok) return null;
      return (await res.json()) as Record<
        string,
        { x: number; y: number; width: number; height: number; pixelRatio?: number }
      >;
    } catch {
      return null;
    }
  }

  private withAssetVersion(url: string): string {
    const version = this.config.version?.trim();
    if (!version) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}v=${encodeURIComponent(version)}`;
  }

  private loadHtmlImage(url: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
      const img = new window.Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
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
