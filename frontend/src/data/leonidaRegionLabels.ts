import type { MapConfigDto, RegionConfigItemDto } from "@/types/config";
import { projectPointToPlanarIdentity } from "./planarProjection";

export function buildRegionLabelsGeoJson(
  regions: RegionConfigItemDto[],
  bounds: MapConfigDto["bounds"],
  extent: MapConfigDto["planarExtent"]
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: regions.map((reg) => ({
      type: "Feature",
      properties: {
        slug: reg.slug,
        namePt: reg.namePt,
        nameEn: reg.nameEn,
      },
      geometry: {
        type: "Point",
        coordinates: projectPointToPlanarIdentity(
          reg.centerX,
          reg.centerY,
          bounds,
          extent
        ),
      },
    })),
  };
}
