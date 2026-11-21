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
  bathymetry: GeoJSON.FeatureCollection;
  coastalShelf: GeoJSON.FeatureCollection;
  landmass: GeoJSON.FeatureCollection;
  biomes: GeoJSON.FeatureCollection;
  waterBodies: GeoJSON.FeatureCollection;
  roads: GeoJSON.FeatureCollection;
}

/**
 * Generates an intricate stylized GeoJSON vector basemap of Leonida & Vice City
 * projected onto the same `[0..8192] -> [-90..90]` planar coordinate grid as pins.
 */
export function buildLeonidaBasemap(
  bounds: MapConfigDto["bounds"],
  extent: MapConfigDto["planarExtent"]
): LeonidaBasemapCollections {
  const p = (pts: XY[]) => ringToCoords(pts, bounds, extent);
  const l = (pts: XY[]) => lineToCoords(pts, bounds, extent);

  /* Outer bathymetric halo ring giving depth around the whole Leonida shelf */
  const bathymetry: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { depth: "mid" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [1620, 620],
              [5680, 640],
              [5980, 2100],
              [6720, 4150],
              [6820, 6350],
              [5450, 6880],
              [4360, 7480],
              [3150, 7880],
              [2540, 7740],
              [2740, 6940],
              [2040, 6080],
              [1540, 4880],
              [1480, 3820],
              [1920, 2240],
            ]),
          ],
        },
      },
    ],
  };

  /* Turquoise shallow reef shelf hugging coastline & archipelago */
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
              [1920, 790],
              [5420, 790],
              [5710, 2220],
              [6530, 4280],
              [6610, 6190],
              [5320, 6680],
              [4220, 7280],
              [3120, 7690],
              [2690, 7590],
              [2860, 6920],
              [2240, 6060],
              [1740, 4820],
              [1690, 3860],
              [2080, 2320],
            ]),
          ],
        },
      },
    ],
  };

  /* Indented mainland peninsula, barrier strip, bay islands & Leonida Keys */
  const landmass: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { island: "mainland" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [2160, 910],
              [3620, 860],
              [5160, 890],
              [5360, 1520],
              [5390, 2120],
              [5510, 2940],
              [5680, 3760],
              [5790, 4480],
              [5820, 4980],
              [5760, 5260],
              [5790, 5580],
              [5620, 5880],
              [5420, 6140],
              [5080, 6340],
              [4720, 6290],
              [4180, 6250],
              [3560, 6220],
              [3040, 6110],
              [2640, 5880],
              [2480, 5360],
              [2360, 4880],
              [2010, 4790],
              [1870, 4560],
              [1860, 4340],
              [1940, 4210],
              [1850, 3980],
              [2080, 3680],
              [2350, 3160],
              [2320, 2360],
              [2180, 1620],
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
      /* Vice Port / Dodge Cargo Island */
      {
        type: "Feature",
        properties: { island: "vice-port" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [5640, 5310],
              [5810, 5320],
              [5820, 5490],
              [5610, 5480],
            ]),
          ],
        },
      },
      /* Key Bambino / Upper Keys */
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
      /* Resort Key */
      {
        type: "Feature",
        properties: { island: "resort-key" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [4330, 6720],
              [4660, 6710],
              [4680, 6940],
              [4350, 6910],
            ]),
          ],
        },
      },
      /* Bahama Keys */
      {
        type: "Feature",
        properties: { island: "bahama-key" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [3760, 7070],
              [4120, 7060],
              [4110, 7250],
              [3770, 7250],
            ]),
          ],
        },
      },
      /* Gator Keys */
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
      /* Key Haven (Southernmost Island) */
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
      /* Mount Kalaga Northern Forests */
      {
        type: "Feature",
        properties: { biome: "forest" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [2440, 1010],
              [5060, 1010],
              [5140, 2340],
              [3150, 2380],
              [2400, 1980],
            ]),
          ],
        },
      },
      /* Mount Kalaga Rocky Highlands */
      {
        type: "Feature",
        properties: { biome: "mountain" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [3620, 1180],
              [4560, 1180],
              [4500, 1740],
              [3580, 1740],
            ]),
          ],
        },
      },
      /* Ambrosia Agricultural Belt */
      {
        type: "Feature",
        properties: { biome: "farmland" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [3220, 2680],
              [5220, 2680],
              [5340, 4280],
              [3280, 4280],
            ]),
          ],
        },
      },
      /* Grassrivers Wetlands & Mangrove Basin */
      {
        type: "Feature",
        properties: { biome: "wetlands" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [2560, 4720],
              [4460, 4660],
              [4580, 6160],
              [2740, 5940],
              [2510, 5260],
            ]),
          ],
        },
      },
      /* Vice City Metro Urban Footprint */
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
      /* Port Gellhorn Urban District */
      {
        type: "Feature",
        properties: { biome: "urban" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [1910, 3920],
              [2860, 3960],
              [2880, 4720],
              [1940, 4680],
            ]),
          ],
        },
      },
      /* Vice Beach Golden Sand Coast */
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
      /* West Coast Shell Beach Sand */
      {
        type: "Feature",
        properties: { biome: "beach" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [1870, 4010],
              [1980, 3980],
              [1980, 4390],
              [1890, 4390],
            ]),
          ],
        },
      },
      /* VCI International Airport Asphalt Pad */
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
      /* Key Haven Island Airstrip Pad */
      {
        type: "Feature",
        properties: { biome: "airport" },
        geometry: {
          type: "Polygon",
          coordinates: [
            p([
              [3120, 7470],
              [3245, 7470],
              [3245, 7535],
              [3120, 7535],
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
      /* Grassrivers Braided Swamp Rivers */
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
      {
        type: "Feature",
        properties: { water: "river" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [3480, 5380],
            [3820, 5580],
            [4180, 5940],
          ]),
        },
      },
      /* Port Gellhorn Caloosahatchee River Inlet */
      {
        type: "Feature",
        properties: { water: "river" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [1960, 4440],
            [2360, 4220],
            [2980, 3980],
            [3780, 3720],
          ]),
        },
      },
    ],
  };

  const roads: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: [
      /* Interstate I-97 North-South Spine */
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
      /* Overseas Highway & Seven Mile Bridge */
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
      /* Alligator Alley / Tamiami Trail */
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
      /* Herbert Hoover Dike Ring Road around Lake Leonida */
      {
        type: "Feature",
        properties: { roadClass: "arterial" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [3680, 3550],
            [3820, 3260],
            [4240, 3220],
            [4740, 3300],
            [4860, 3680],
            [4640, 4140],
            [4220, 4210],
            [3740, 4050],
            [3680, 3550],
          ]),
        },
      },
      /* Starfish & Venetian Causeways to Vice Beach */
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
      /* Ocean Drive / Collins Ave Spine on Vice Beach */
      {
        type: "Feature",
        properties: { roadClass: "arterial" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [6220, 4600],
            [6200, 5320],
            [6120, 5980],
          ]),
        },
      },
      /* Vice City Urban Arterial Grid */
      {
        type: "Feature",
        properties: { roadClass: "street" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [4680, 5210],
            [5580, 5210],
          ]),
        },
      },
      {
        type: "Feature",
        properties: { roadClass: "street" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [4720, 4720],
            [5640, 4720],
          ]),
        },
      },
      {
        type: "Feature",
        properties: { roadClass: "street" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [5040, 4480],
            [5040, 5940],
          ]),
        },
      },
      {
        type: "Feature",
        properties: { roadClass: "street" },
        geometry: {
          type: "LineString",
          coordinates: l([
            [5480, 4560],
            [5480, 5660],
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
    bathymetry,
    coastalShelf,
    landmass,
    biomes,
    waterBodies,
    roads,
  };
}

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
