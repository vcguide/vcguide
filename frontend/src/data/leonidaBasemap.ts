import { projectPointToPlanarIdentity } from "@/data/planarProjection";
import type { MapConfigDto, RegionConfigItemDto } from "@/types/config";

type XY = [number, number];

function ringToCoords(
  points: XY[],
  bounds: MapConfigDto["bounds"],
  extent: MapConfigDto["planarExtent"]
): Array<[number, number]> {
  const projected = points.map(([x, y]) =>
    projectPointToPlanarIdentity(x, y, bounds, extent)
  );
  const first = projected[0];
  const last = projected[projected.length - 1];
  if (first && last && (first[0] !== last[0] || first[1] !== last[1])) {
    projected.push([first[0], first[1]]);
  }
  return projected;
}

function lineToCoords(
  points: XY[],
  bounds: MapConfigDto["bounds"],
  extent: MapConfigDto["planarExtent"]
): Array<[number, number]> {
  return points.map(([x, y]) =>
    projectPointToPlanarIdentity(x, y, bounds, extent)
  );
}

export interface LeonidaBasemapCollections {
  coastalShelf: GeoJSON.FeatureCollection;
  landmass: GeoJSON.FeatureCollection;
  biomes: GeoJSON.FeatureCollection;
  waterBodies: GeoJSON.FeatureCollection;
  roads: GeoJSON.FeatureCollection;
}

/**
 * Generates an original stylized GeoJSON vector basemap of Leonida & Vice City
 * projected onto the same `[0..8192] -> [-90..90]` planar grid as backend pins.
 */
export function buildLeonidaBasemap(
  bounds: MapConfigDto["bounds"],
  extent: MapConfigDto["planarExtent"]
): LeonidaBasemapCollections {
  const p = (pts: XY[]) => ringToCoords(pts, bounds, extent);
  const l = (pts: XY[]) => lineToCoords(pts, bounds, extent);

  const coastalShelf: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { kind: "reef" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [1800, 750],
              [5550, 750],
              [5850, 2200],
              [6520, 4200],
              [6620, 6250],
              [5350, 6750],
              [4250, 7350],
              [3150, 7750],
              [2680, 7650],
              [2850, 6950],
              [2200, 6100],
              [1720, 4850],
              [1640, 3850],
              [2050, 2350],
            ]),
          ],
        },
      },
    ],
  };

  const landmass: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: [
      /* Leonida Mainland Peninsula */
      {
        type: "Feature",
        properties: { island: "mainland" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [2200, 920],
              [5150, 900],
              [5360, 1750],
              [5480, 2950],
              [5680, 3950],
              [5820, 4700],
              [5840, 5220],
              [5760, 5680],
              [5480, 6160],
              [4960, 6360],
              [4200, 6260],
              [3320, 6180],
              [2680, 5940],
              [2460, 5350],
              [2380, 4860],
              [2040, 4790],
              [1870, 4560],
              [1850, 4050],
              [2080, 3680],
              [2380, 3120],
              [2280, 2120],
            ]),
          ],
        },
      },
      /* Vice Beach Barrier Island */
      {
        type: "Feature",
        properties: { island: "vice-beach" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [6060, 4480],
              [6340, 4540],
              [6410, 5280],
              [6310, 5880],
              [6140, 6080],
              [5970, 5980],
              [5950, 5340],
              [5980, 4740],
            ]),
          ],
        },
      },
      /* Starfish Island */
      {
        type: "Feature",
        properties: { island: "starfish" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [5780, 5170],
              [5940, 5170],
              [5950, 5310],
              [5770, 5310],
            ]),
          ],
        },
      },
      /* Venetian Islands Cluster */
      {
        type: "Feature",
        properties: { island: "venetian" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [5740, 4870],
              [5910, 4860],
              [5920, 4990],
              [5750, 5000],
            ]),
          ],
        },
      },
      /* Leonida Keys Island Chain */
      {
        type: "Feature",
        properties: { island: "key-largo" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [4810, 6460],
              [5120, 6460],
              [5160, 6610],
              [4840, 6640],
            ]),
          ],
        },
      },
      {
        type: "Feature",
        properties: { island: "resort-key" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [4330, 6740],
              [4640, 6720],
              [4660, 6930],
              [4350, 6910],
            ]),
          ],
        },
      },
      {
        type: "Feature",
        properties: { island: "bahama-key" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [3760, 7080],
              [4120, 7060],
              [4110, 7250],
              [3770, 7250],
            ]),
          ],
        },
      },
      {
        type: "Feature",
        properties: { island: "gator-keys" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [3360, 7260],
              [3650, 7260],
              [3640, 7430],
              [3350, 7420],
            ]),
          ],
        },
      },
      {
        type: "Feature",
        properties: { island: "key-haven" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [2860, 7380],
              [3260, 7360],
              [3250, 7560],
              [2880, 7550],
            ]),
          ],
        },
      },
    ],
  };

  const biomes: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: [
      /* Mount Kalaga Northern Forests & Canyon Highlands */
      {
        type: "Feature",
        properties: { biome: "forest" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [2450, 1020],
              [5020, 1020],
              [5120, 2320],
              [3150, 2360],
              [2420, 1980],
            ]),
          ],
        },
      },
      /* Mount Kalaga Rocky Peak */
      {
        type: "Feature",
        properties: { biome: "mountain" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [3680, 1210],
              [4520, 1210],
              [4460, 1680],
              [3640, 1680],
            ]),
          ],
        },
      },
      /* Grassrivers Wetlands */
      {
        type: "Feature",
        properties: { biome: "wetlands" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [2560, 4720],
              [4420, 4660],
              [4560, 6160],
              [2740, 5920],
              [2510, 5260],
            ]),
          ],
        },
      },
      /* Vice City Urban Concrete Footprint */
      {
        type: "Feature",
        properties: { biome: "urban" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [4540, 4420],
              [5750, 4420],
              [5790, 5580],
              [5420, 6080],
              [4560, 5940],
            ]),
          ],
        },
      },
      /* Port Gellhorn Urban Port Area */
      {
        type: "Feature",
        properties: { biome: "urban" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [1910, 3920],
              [2780, 3960],
              [2820, 4680],
              [1940, 4680],
            ]),
          ],
        },
      },
      /* Vice Beach Golden Sand Strip */
      {
        type: "Feature",
        properties: { biome: "beach" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [6240, 4560],
              [6340, 4560],
              [6400, 5280],
              [6300, 5880],
              [6140, 6050],
              [6080, 6010],
              [6230, 5280],
            ]),
          ],
        },
      },
      /* VCI International Airport Runway Pad */
      {
        type: "Feature",
        properties: { biome: "airport" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [4580, 5350],
              [4920, 5350],
              [4920, 5660],
              [4580, 5660],
            ]),
          ],
        },
      },
    ],
  };

  const waterBodies: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: [
      /* Lake Leonida */
      {
        type: "Feature",
        properties: { water: "lake" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [3860, 3380],
              [4460, 3330],
              [4660, 3560],
              [4620, 3950],
              [4260, 4110],
              [3880, 3980],
              [3760, 3680],
            ]),
          ],
        },
      },
      /* Kalaga River */
      {
        type: "Feature",
        properties: { water: "river" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [3860, 1280],
            [3690, 1520],
            [3650, 2100],
            [3960, 2750],
            [4120, 3360],
          ]),
        },
      },
      /* Grassrivers Swamp Channels */
      {
        type: "Feature",
        properties: { water: "river" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [3960, 4050],
            [3620, 4780],
            [3480, 5380],
            [3160, 5860],
          ]),
        },
      },
    ],
  };

  const roads: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: [
      /* Interstate I-97 East Coast Spine */
      {
        type: "Feature",
        properties: { roadClass: "highway" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [4820, 1120],
            [5050, 2400],
            [5220, 3520],
            [5340, 4650],
            [5340, 5260],
            [5040, 6160],
          ]),
        },
      },
      /* Overseas Highway & Seven Mile Bridge through Leonida Keys */
      {
        type: "Feature",
        properties: { roadClass: "bridge" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [5040, 6160],
            [4960, 6540],
            [4510, 6820],
            [3980, 7140],
            [3510, 7340],
            [3020, 7480],
          ]),
        },
      },
      /* Tamiami / Swamp Alley Cross-Peninsula Highway */
      {
        type: "Feature",
        properties: { roadClass: "highway" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [2360, 4380],
            [2840, 4880],
            [3510, 4920],
            [4580, 5120],
            [5340, 5120],
          ]),
        },
      },
      /* West Coast & Lake Leonida Loop */
      {
        type: "Feature",
        properties: { roadClass: "arterial" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [4290, 1120],
            [4050, 2120],
            [4120, 2920],
            [3560, 3360],
            [2740, 4120],
            [2360, 4380],
          ]),
        },
      },
      /* MacArthur / Starfish & Venetian Causeways to Vice Beach */
      {
        type: "Feature",
        properties: { roadClass: "bridge" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [5450, 5190],
            [5860, 5240],
            [6140, 5340],
          ]),
        },
      },
      {
        type: "Feature",
        properties: { roadClass: "bridge" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [5460, 4880],
            [5820, 4930],
            [6080, 5020],
          ]),
        },
      },
      /* VCI Airport Main Runways */
      {
        type: "Feature",
        properties: { roadClass: "runway" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [4610, 5440],
            [4890, 5440],
          ]),
        },
      },
      {
        type: "Feature",
        properties: { roadClass: "runway" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [4620, 5580],
            [4880, 5580],
          ]),
        },
      },
    ],
  };

  return {
    coastalShelf,
    landmass,
    biomes,
    waterBodies,
    roads,
  };
}

/**
 * Generates crisp transparent label badges onto Canvas for each Leonida region
 * so MapLibre displays region names with ZERO external font/glyph network calls.
 */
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
