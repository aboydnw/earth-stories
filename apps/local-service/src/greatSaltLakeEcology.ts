import {
  projectSourceSchema,
  storyProjectSchema,
  type StoryProject,
} from "@earth-stories/story-schema";
import { lakeEvidence } from "./greatSaltLakeEvidence.js";

/** Extend the original land-cover example through the shared authoring contract. */
export function expandGreatSaltLake(base: StoryProject): StoryProject {
  const ids: Record<string, string> = {
    "pelican.jpg": "pelican",
    "shore.jpg": "shore",
    "landsat-1986.jpg": "landsat-1986",
    "landsat-2022.jpg": "landsat-2022",
    "lake-levels.csv": "lake-levels",
    "chlorophyll-field.csv": "chlorophyll-field",
    "chlorophyll-stations.csv": "chlorophyll-stations",
    "chlorophyll-regions.csv": "chlorophyll-summary",
    "chlorophyll-stations.geojson": "chlorophyll-locations",
    "shrimp-sampling.csv": "shrimp-sampling",
    "wetlands.geojson": "wetland-habitats",
    "snow-2022.tif": "snow-2022",
    "snow-2023.tif": "snow-2023",
  };
  const labels: Record<string, string> = {
    pelican: "Pelican at Bear River refuge",
    shore: "Exposed Great Salt Lake shore",
    "landsat-1986": "Landsat · July 1986",
    "landsat-2022": "Landsat · July 2022",
    "lake-levels": "Saltair lake elevation · annual observed range",
    "chlorophyll-field": "Chlorophyll-a · field measurements",
    "chlorophyll-stations": "Chlorophyll-a · station medians",
    "chlorophyll-summary": "Chlorophyll-a · geographic windows",
    "chlorophyll-locations": "Chlorophyll sampling locations",
    "shrimp-sampling": "Brine shrimp sampling · 2025–26",
    "wetland-habitats": "Bear River delta · wetland habitats",
    "snow-2022": "Snow water equivalent · April 1, 2022",
    "snow-2023": "Snow water equivalent · April 1, 2023",
  };
  const sources = lakeEvidence.assets.map((e) => {
    const raster = e.file.endsWith(".tif");
    return projectSourceSchema.parse({
      id: ids[e.file],
      label: labels[ids[e.file]],
      kind: raster
        ? "cog"
        : e.file.endsWith(".jpg")
          ? "image"
          : e.file.endsWith(".csv")
            ? "csv"
            : "local-geojson",
      ...(raster
        ? {
            locator: `assets/${e.file}`,
            cog: {
              epsg: 4326,
              definition: "+proj=longlat +datum=WGS84 +no_defs",
            },
          }
        : { path: `assets/${e.file}` }),
      delivery: "included",
      sizeBytes: null,
      attribution: e.publisher,
      presentation: raster
        ? {
            rasterMode: "continuous",
            rasterBand: 1,
            rescale: [0, 1000],
            colormap: "viridis",
            legendTitle: "Snow water equivalent (mm)",
            legendVisible: false,
            opacity: 0.9,
          }
        : {
            color: "#247b86",
            strokeColor: "#164d54",
            opacity: 0.65,
            ...(e.file === "wetlands.geojson"
              ? {
                  symbolProperty: "WETLAND_TYPE",
                  legendTitle: "Mapped wetland habitat",
                  categoryColors: {
                    "Freshwater Emergent Wetland": "#82a960",
                    "Freshwater Forested/Shrub Wetland": "#477343",
                    "Freshwater Pond": "#65b0ba",
                    Lake: "#386b9c",
                    Riverine: "#754c96",
                    Other: "#a29079",
                  },
                }
              : {}),
          },
      provenance: {
        publisher: e.publisher,
        sourceUrl: e.sourceUrl,
        licenseName: e.license,
        accessedAt: lakeEvidence.accessedAt,
        temporalCoverage: { start: e.start, end: e.end },
        transformations: [...e.transformations],
        scientificEvidence: {
          outputMeaning: e.outputMeaning,
          limitations: e.transformations.join(" "),
        },
      },
    });
  });
  const original = (id: string) => {
    const c = base.chapters.find((c) => c.id === id);
    if (!c) throw new Error(`Missing original Great Salt Lake chapter: ${id}`);
    return c;
  };
  const camera = (longitude: number, latitude: number, zoom: number) => ({
    center: [longitude, latitude],
    zoom,
    bearing: 0,
    pitch: 0,
  });
  return storyProjectSchema.parse({
    ...base,
    metadata: {
      ...base.metadata,
      description:
        "Follow Great Salt Lake from its changing shoreline to wetland birds, the food web and the water upstream.",
      updated: "2027-01-01T00:00:00.000Z",
    },
    sources: [...base.sources, ...sources],
    chapters: [
      {
        id: "opening",
        type: "image",
        title: "1. A place to stop",
        sourceId: "pelican",
        alt: "An American white pelican spreads its wings on the water at Bear River Migratory Bird Refuge.",
        caption: "Sandra Uecker / USFWS · June 13, 2021 · Public domain",
        narrative:
          "A bird arriving at Great Salt Lake needs more than a patch of blue on a map. It needs somewhere to feed, rest and, for some species, nest. At [Bear River Migratory Bird Refuge](https://www.fws.gov/locations/bear-river-migratory-bird-refuge), freshwater marshes meet a much saltier lake. Different habitats support different diets: this pelican eats mainly fish; other waterbirds depend on the lake’s brine shrimp and flies. Follow the water to see what connects them.",
      },
      {
        id: "satellite-1986",
        type: "image",
        title: "2. The shoreline has moved",
        sourceId: "landsat-1986",
        alt: "Landsat view of Great Salt Lake in July 1986, with water extending around the islands and bays.",
        caption:
          "Landsat · July 1, 1986 · USGS / Michelle Bouchard · Public domain",
        narrative:
          "Start with the landscape itself. This satellite view records the lake in a high-water year. The next image shows the same lake in July 2022. These are dated images, not a continuous record.",
      },
      {
        id: "satellite-2022",
        type: "image",
        title: "The same lake, a different edge",
        sourceId: "landsat-2022",
        alt: "Landsat view of Great Salt Lake in July 2022, showing broad exposed margins around the remaining water.",
        caption:
          "Landsat · July 3, 2022 · USGS / Michelle Bouchard · Public domain",
        narrative:
          "Look around Antelope Island and the shallow bays. [USGS presents these two images together](https://www.usgs.gov/media/before-after/great-salt-lake-comparison-1986-and-2022). Image color is useful context, but it does not directly measure depth, salinity or algae.",
      },
      original("playback"),
      original("extremes"),
      { ...original("recent"), title: "Compare two recent land-cover years" },
      {
        id: "lake-level-record",
        type: "chart",
        title: "A gauge adds the vertical dimension",
        sourceId: "lake-levels",
        chartType: "line",
        series: { kind: "table" },
        xColumn: "year",
        yColumn: "Observed low",
        yColumns: ["Observed high"],
        xLabel: "Year",
        yLabel: "Feet above/below 4,200 ft NGVD 1929",
        narrative:
          "The Saltair Boat Harbor gauge measures lake-surface elevation, not depth at every location. Each year from 1984–2025 shows the lowest and highest available observations, expressed as feet above or below 4,200 ft NGVD 1929. This reference is a plotting baseline, not a recovery target. Sparse early readings are retained, including the 1986 high; the table records observed-day counts and absolute elevations. These are observed ranges, not guaranteed annual extremes: more frequent sampling has more chances to capture a peak or low. Lines connect yearly summaries, not a reconstruction between readings. [USGS station 10010000](https://waterdata.usgs.gov/monitoring-location/10010000/).",
      },
      {
        id: "habitats",
        type: "scrolly",
        tourId: "habitat-tour",
        title: "3. A shoreline is many habitats",
        sourceId: "wetland-habitats",
        camera: camera(-112.22, 41.42, 10),
        transition: "fly-to",
        overlayPosition: "right",
        narrative:
          "At the Bear River delta, the [National Wetlands Inventory](https://www.fws.gov/program/national-wetlands-inventory/wetlands-data) distinguishes marshes, channels, ponds and lake habitat. This inventory is a map of classified habitat assembled from different survey dates—not a picture of today’s water coverage.",
      },
      {
        id: "habitat-edge",
        type: "scrolly",
        tourId: "habitat-tour",
        title: "Where freshwater meets the lake",
        sourceId: "wetland-habitats",
        camera: camera(-112.32, 41.34, 11),
        transition: "fly-to",
        overlayPosition: "right",
        narrative:
          "Move toward the delta’s outer edge. The mix matters: shallow feeding areas, vegetated marshes and open water are not interchangeable. [Utah’s habitat account](https://wildlife.utah.gov/waterbirdsurvey/habitats.htm) explains how fresh, brackish and saline habitats support different birds. The colored polygons alone cannot tell us whether a habitat is currently accessible or productive.",
      },
      {
        id: "food-web",
        type: "prose",
        title: "4. The food beneath the surface",
        narrative:
          "**Sunlight → algae → brine shrimp and brine flies → birds.** This is a simplified path through a larger food web. [Utah’s ecosystem program](https://wildlife.utah.gov/gslep/wildlife/algae) describes algae as a food source for both shrimp and flies. Chlorophyll-a is a measurable pigment that helps characterize algae; it is not a direct measurement of bird food, ecosystem health or harmful toxins.",
      },
      {
        id: "chlorophyll-map",
        type: "map",
        title: "Where the samples were taken",
        sourceId: "chlorophyll-locations",
        camera: camera(-112.4, 41.05, 8),
        narrative:
          "These points preserve individual sampling coordinates and dates from the field workbook accompanying [Ramsey and colleagues’ 2025 study](https://doi.org/10.3390/rs17030430). Repeated samples may overlap. A point measurement describes the sampled water, not every pixel around it; no interpolated chlorophyll surface is implied.",
      },
      {
        id: "chlorophyll-chart",
        type: "chart",
        title: "Comparing sampled parts of the lake",
        sourceId: "chlorophyll-summary",
        chartType: "bar",
        series: { kind: "table" },
        xColumn: "region",
        yColumn: "median_chlorophyll_ug_l",
        xLabel: "Geographic window",
        yLabel: "Median chlorophyll-a (µg/L)",
        narrative: `Each bar summarizes measured chlorophyll-a in an illustrative geographic window: Farmington Bay, Bear River Bay, or all other sampled locations. Assignment uses each sample’s coordinates, not station names. These rectangular windows are not official bay boundaries. Sample counts: ${lakeEvidence.chlorophyllGroups.map((g) => `${g.region}: ${g.sample_count}`).join("; ")}. Medians pool observations from unequal dates and sampling effort; they are not area-weighted bay estimates or a controlled comparison. Original dates, coordinates and station summaries remain included.`,
      },
      {
        id: "shrimp-record",
        type: "chart",
        title: "A living food supply",
        sourceId: "shrimp-sampling",
        chartType: "line",
        series: { kind: "table" },
        xColumn: "date",
        yColumn: "cysts_per_l",
        xLabel: "Sampling date",
        yLabel: "Cysts per liter",
        narrative:
          "Brine shrimp cysts are a dormant life stage. These concentrations come from [Utah DWR’s completed 2025–26 sampling season](https://wildlife.utah.gov/gslep/harvest), with the other sampled life stages retained in the table. They are sampling-run measurements, not harvested pounds or a census of the lake. The chlorophyll and shrimp records cover different periods: placing them side by side does not establish a relationship between individual observations.",
      },
      {
        id: "salinity",
        type: "prose",
        title: "5. One lake, different conditions",
        narrative:
          "The railroad causeway divides the lake into north and south arms and changes how water mixes. Freshwater inputs and evaporation help create different salinity conditions. Those conditions shape what can live in the water. [USGS documents the causeway breach and berm](https://www.usgs.gov/data/topobathymetric-elevation-model-causeway-breach-great-salt-lake-utah), including changes intended to retain freshwater in the south arm. The satellite images help locate these features; their colors are not a calibrated salinity map.",
      },
      {
        id: "upstream",
        type: "map",
        title: "6. Follow the water upstream",
        caption:
          "Snow water equivalent: purple 0 mm → blue/green → yellow 1,000 mm or more. White gaps are no-data; land outside the rectangular crop is not modeled here.",
        sourceId: "snow-2022",
        camera: camera(-111.75, 41.3, 6.6),
        rasterTimeline: {
          frames: [
            {
              id: "snow-april-2022",
              sourceId: "snow-2022",
              label: "April 1, 2022",
            },
            {
              id: "snow-april-2023",
              sourceId: "snow-2023",
              label: "April 1, 2023",
            },
          ],
          initialFrameId: "snow-april-2022",
        },
        narrative:
          "Snow stores water before it melts. Toggle between years to compare the same locations in NOAA’s SNODAS modeled snow water equivalent on April 1 in 2022 and 2023, using the same 0–1,000 mm color scale (values above that range share the top color). Water equivalent is the water contained in snow, not snow depth. This regional window includes land outside the lake’s watershed; it is not a basin total or a prediction of water reaching the lake.",
      },
      {
        id: "water-budget",
        type: "prose",
        title: "Snow is only the start of the journey",
        narrative:
          "Water can reach the lake through rivers, precipitation and groundwater. Along the way, storage, withdrawals and evapotranspiration change how much arrives and when. At the lake, evaporation removes water while leaving salts behind. [USGS Earthshots](https://eros.usgs.gov/earthshots/great-salt-lake-utah) provides the broader history. Two snow snapshots cannot allocate the lake’s losses among drought, warming and water use. That requires a water budget with matched periods and explicit assumptions.",
      },
      {
        id: "exposed-shore",
        type: "image",
        title: "7. When the shore becomes exposed",
        sourceId: "shore",
        alt: "A view across the broad exposed shore of Great Salt Lake beside water and a rock embankment.",
        caption:
          "Michael Freeman / USGS · Photograph published with an approximate November 2015 date · Public domain",
        narrative:
          "As water retreats, more lakebed is exposed. Some exposed surfaces can emit windblown dust, but mapped barren land is not a dust-emission measurement. Wind, surface moisture and sediment properties matter. The [USGS account](https://eros.usgs.gov/earthshots/great-salt-lake-utah) identifies exposed lakebed dust as a concern. This photograph and the land-cover maps do not attribute any particular air-quality event or individual exposure to the lake.",
      },
      {
        id: "close",
        type: "prose",
        title: "8. What would recovery look like?",
        narrative:
          "A rising lake is one indicator, not the entire outcome. Look for sustained water levels, suitable salinity, functioning wetlands, food availability and birds able to use those habitats. Each needs its own observations. [Utah’s account of plants and wildlife](https://greatsaltlake.utah.gov/at-risk/plants-wildlife/) connects these dependencies.\n\nReturn to the pelican: protecting a place to stop means protecting a connected set of habitats. The story’s images, measurements and models illuminate parts of that system. Their different dates and methods are a reason to ask better questions—not to combine them into a single score.",
      },
    ],
  });
}
