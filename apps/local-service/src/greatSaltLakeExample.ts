import { expandGreatSaltLake } from "./greatSaltLakeEcology.js";
import { storyProjectSchema } from "@earth-stories/story-schema";

const landCoverStory = storyProjectSchema.parse({
  schema: "earth-stories/project/v7",
  id: "example-great-salt-lake",
  metadata: {
    title: "When the water moves",
    description:
      "Compare three years of USGS land-cover maps across Utah’s Great Salt Lake.",
    author: null,
    created: "2026-12-17T00:00:00.000Z",
    updated: "2026-12-17T00:00:00.000Z",
  },
  basemap: {
    id: "carto-positron",
    label: "CARTO Positron",
    styleUrl: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
    attribution: "© OpenStreetMap contributors © CARTO",
  },
  publication: {
    profile: "connected",
    theme: "article",
    offlineBasemap: {
      mode: "neutral",
    },
    palette: {
      background: "#f7f4ec",
      surface: "#ffffff",
      text: "#172c35",
      mutedText: "#4d6170",
      accent: "#466b9f",
      accentText: "#325778",
    },
    geolibreContinuation: false,
  },
  dataAssets: [],
  sources: [
    {
      id: "nlcd-1986",
      kind: "cog",
      label: "Annual NLCD land cover",
      locator: "assets/nlcd_1986.tif",
      cog: {
        epsg: 5070,
        definition:
          "+proj=aea +lat_0=23 +lon_0=-96 +lat_1=29.5 +lat_2=45.5 +x_0=0 +y_0=0 +datum=NAD83 +units=m +no_defs",
      },
      attribution:
        "U.S. Geological Survey (USGS), Annual NLCD Collection 1 Science Products, CONUS Collection 1.2 (https://doi.org/10.5066/P94UXNTS).",
      sizeBytes: 765647,
      delivery: "included",
      presentation: {
        opacity: 1,
        rasterBand: 1,
        rasterMode: "categorical",
        legendTitle: "Annual NLCD land cover",
        legendVisible: true,
        categoryColors: {
          "11": "#466b9f",
          "12": "#d1def8",
          "21": "#dec5c5",
          "22": "#d99282",
          "23": "#eb0000",
          "24": "#ab0000",
          "31": "#b3ac9f",
          "41": "#68ab5f",
          "42": "#1c5f2c",
          "43": "#b5c58f",
          "52": "#ccb879",
          "71": "#dfdfc2",
          "81": "#dcd939",
          "82": "#ab6c28",
          "90": "#b8d9eb",
          "95": "#6c9fb8",
        },
        categoryLabels: {
          "11": "Open Water",
          "12": "Perennial Ice/Snow",
          "21": "Developed, Open Space",
          "22": "Developed, Low Intensity",
          "23": "Developed, Medium Intensity",
          "24": "Developed, High Intensity",
          "31": "Barren Land (Rock/Sand/Clay)",
          "41": "Deciduous Forest",
          "42": "Evergreen Forest",
          "43": "Mixed Forest",
          "52": "Shrub/Scrub",
          "71": "Grassland/Herbaceous",
          "81": "Pasture/Hay",
          "82": "Cultivated Crops",
          "90": "Woody Wetlands",
          "95": "Emergent Herbaceous Wetlands",
        },
      },
      provenance: {
        publisher: "U.S. Geological Survey (USGS), EROS",
        sourceUrl:
          "https://dmsdata.cr.usgs.gov/geoserver/mrlc_Land-Cover-Native_conus_year_data/wcs?service=WCS&version=1.0.0&request=GetCoverage&coverage=mrlc_Land-Cover-Native_conus_year_data%3ALand-Cover-Native_conus_year_data&BBOX=-1465365%2C2035815%2C-1289745%2C2243115&CRS=EPSG%3A5070&time=1986-01-01T00%3A00%3A00.000Z&resx=30&resy=30&format=GeoTIFF&format_options=compression%3ADEFLATE",
        licenseName: "Public Domain",
        licenseUrl: null,
        dataUpdatedAt: null,
        accessedAt: "2026-12-18T01:26:34.674385Z",
        temporalCoverage: {
          start: "1986-01-01",
          end: "1986-12-31",
        },
        spatialCoverage:
          "Great Salt Lake, adjacent salt desert and Wasatch Front, Utah; fixed EPSG:5070 rectangle.",
        transformations: [
          "Native 30 m coverage cropped to fixed aligned bounds: (-1465365, 2035815, -1289745, 2243115)",
          "Subpixel WCS affine rounding normalized to exact grid without resampling; lossless DEFLATE COG, nearest neighbor overviews.",
          "Pixel values, masks, CRS, NoData and palette checked against retrieved input.",
          "Trimmed one row and one column, sampled every third pixel using nearest neighbor on a common 90 m grid, and generated nearest-neighbor overviews. A display derivative, not for area measurement.",
        ],
        scientificEvidence: {
          model:
            "USGS Annual National Land Cover Database, supervised land cover classification",
          modelVersion:
            "CONUS Collection 1.2 (latest published release); live WCS version inferred from release and time domain.",
          imagery: "Landsat time series used by USGS Annual NLCD",
          observationPeriod:
            "1986 mapping year; not the date of a single satellite scene.",
          outputMeaning:
            "Predominant mapped land cover using 16 discrete CONUS NLCD classes. Color indicates class rather than amount or probability.",
          crs: "EPSG:5070 (NAD83 / Conus Albers), as returned by the WCS mosaic service",
          resolution:
            "90 m display grid (1951 × 2303), sampled by nearest neighbor from the 30 m USGS grid",
          trainingMethod:
            "USGS supervised classification with deep learning and temporal postclassification; see Science Product User Guide.",
          validationMethod:
            "USGS publishes reference and validation data. This crop was not independently validated against local ground observations.",
          limitations:
            "Each pixel is a modeled predominant cover class for the mapping year, not a direct observation on a particular day. Open water includes all water in the crop; it is not a Great Salt Lake boundary, gauge level, volume or salinity measurement. Shallow water, wet playa, marshes and salt ponds can be confused. Annual classifications and overviews cannot resolve brief floods or seasonal timing. Changes in cover are not proof of cause. No local validation, confidence raster, uncertainty estimate or hydrologic attribution was performed. The live WCS endpoint does not embed a collection version in its response; the latest published CONUS release and advertised 1985 through 2025 years were used to identify Collection 1.2. A byte for byte match against versioned original mosaics was not verified.",
        },
      },
    },
    {
      id: "nlcd-2022",
      kind: "cog",
      label: "Annual NLCD land cover",
      locator: "assets/nlcd_2022.tif",
      cog: {
        epsg: 5070,
        definition:
          "+proj=aea +lat_0=23 +lon_0=-96 +lat_1=29.5 +lat_2=45.5 +x_0=0 +y_0=0 +datum=NAD83 +units=m +no_defs",
      },
      attribution:
        "U.S. Geological Survey (USGS), Annual NLCD Collection 1 Science Products, CONUS Collection 1.2 (https://doi.org/10.5066/P94UXNTS).",
      sizeBytes: 821160,
      delivery: "included",
      presentation: {
        opacity: 1,
        rasterBand: 1,
        rasterMode: "categorical",
        legendTitle: "Annual NLCD land cover",
        legendVisible: true,
        categoryColors: {
          "11": "#466b9f",
          "12": "#d1def8",
          "21": "#dec5c5",
          "22": "#d99282",
          "23": "#eb0000",
          "24": "#ab0000",
          "31": "#b3ac9f",
          "41": "#68ab5f",
          "42": "#1c5f2c",
          "43": "#b5c58f",
          "52": "#ccb879",
          "71": "#dfdfc2",
          "81": "#dcd939",
          "82": "#ab6c28",
          "90": "#b8d9eb",
          "95": "#6c9fb8",
        },
        categoryLabels: {
          "11": "Open Water",
          "12": "Perennial Ice/Snow",
          "21": "Developed, Open Space",
          "22": "Developed, Low Intensity",
          "23": "Developed, Medium Intensity",
          "24": "Developed, High Intensity",
          "31": "Barren Land (Rock/Sand/Clay)",
          "41": "Deciduous Forest",
          "42": "Evergreen Forest",
          "43": "Mixed Forest",
          "52": "Shrub/Scrub",
          "71": "Grassland/Herbaceous",
          "81": "Pasture/Hay",
          "82": "Cultivated Crops",
          "90": "Woody Wetlands",
          "95": "Emergent Herbaceous Wetlands",
        },
      },
      provenance: {
        publisher: "U.S. Geological Survey (USGS), EROS",
        sourceUrl:
          "https://dmsdata.cr.usgs.gov/geoserver/mrlc_Land-Cover-Native_conus_year_data/wcs?service=WCS&version=1.0.0&request=GetCoverage&coverage=mrlc_Land-Cover-Native_conus_year_data%3ALand-Cover-Native_conus_year_data&BBOX=-1465365%2C2035815%2C-1289745%2C2243115&CRS=EPSG%3A5070&time=2022-01-01T00%3A00%3A00.000Z&resx=30&resy=30&format=GeoTIFF",
        licenseName: "Public Domain",
        licenseUrl: null,
        dataUpdatedAt: null,
        accessedAt: "2026-12-18T01:29:22.319798Z",
        temporalCoverage: {
          start: "2022-01-01",
          end: "2022-12-31",
        },
        spatialCoverage:
          "Great Salt Lake, adjacent salt desert and Wasatch Front, Utah; fixed EPSG:5070 rectangle.",
        transformations: [
          "Native 30 m coverage cropped to fixed aligned bounds: (-1465365, 2035815, -1289745, 2243115)",
          "Subpixel WCS affine rounding normalized to exact grid without resampling; lossless DEFLATE COG, nearest neighbor overviews.",
          "Pixel values, masks, CRS, NoData and palette checked against retrieved input.",
          "Trimmed one row and one column, sampled every third pixel using nearest neighbor on a common 90 m grid, and generated nearest-neighbor overviews. A display derivative, not for area measurement.",
        ],
        scientificEvidence: {
          model:
            "USGS Annual National Land Cover Database, supervised land cover classification",
          modelVersion:
            "CONUS Collection 1.2 (latest published release); live WCS version inferred from release and time domain.",
          imagery: "Landsat time series used by USGS Annual NLCD",
          observationPeriod:
            "2022 mapping year; not the date of a single satellite scene.",
          outputMeaning:
            "Predominant mapped land cover using 16 discrete CONUS NLCD classes. Color indicates class rather than amount or probability.",
          crs: "EPSG:5070 (NAD83 / Conus Albers), as returned by the WCS mosaic service",
          resolution:
            "90 m display grid (1951 × 2303), sampled by nearest neighbor from the 30 m USGS grid",
          trainingMethod:
            "USGS supervised classification with deep learning and temporal postclassification; see Science Product User Guide.",
          validationMethod:
            "USGS publishes reference and validation data. This crop was not independently validated against local ground observations.",
          limitations:
            "Each pixel is a modeled predominant cover class for the mapping year, not a direct observation on a particular day. Open water includes all water in the crop; it is not a Great Salt Lake boundary, gauge level, volume or salinity measurement. Shallow water, wet playa, marshes and salt ponds can be confused. Annual classifications and overviews cannot resolve brief floods or seasonal timing. Changes in cover are not proof of cause. No local validation, confidence raster, uncertainty estimate or hydrologic attribution was performed. The live WCS endpoint does not embed a collection version in its response; the latest published CONUS release and advertised 1985 through 2025 years were used to identify Collection 1.2. A byte for byte match against versioned original mosaics was not verified.",
        },
      },
    },
    {
      id: "nlcd-2025",
      kind: "cog",
      label: "Annual NLCD land cover, 2025",
      locator: "assets/nlcd_2025.tif",
      cog: {
        epsg: 5070,
        definition:
          "+proj=aea +lat_0=23 +lon_0=-96 +lat_1=29.5 +lat_2=45.5 +x_0=0 +y_0=0 +datum=NAD83 +units=m +no_defs",
      },
      attribution:
        "U.S. Geological Survey (USGS), Annual NLCD Collection 1 Science Products, CONUS Collection 1.2 (https://doi.org/10.5066/P94UXNTS).",
      sizeBytes: 836956,
      delivery: "included",
      presentation: {
        opacity: 1,
        rasterBand: 1,
        rasterMode: "categorical",
        legendTitle: "Annual NLCD land cover",
        legendVisible: true,
        categoryColors: {
          "11": "#466b9f",
          "12": "#d1def8",
          "21": "#dec5c5",
          "22": "#d99282",
          "23": "#eb0000",
          "24": "#ab0000",
          "31": "#b3ac9f",
          "41": "#68ab5f",
          "42": "#1c5f2c",
          "43": "#b5c58f",
          "52": "#ccb879",
          "71": "#dfdfc2",
          "81": "#dcd939",
          "82": "#ab6c28",
          "90": "#b8d9eb",
          "95": "#6c9fb8",
        },
        categoryLabels: {
          "11": "Open Water",
          "12": "Perennial Ice/Snow",
          "21": "Developed, Open Space",
          "22": "Developed, Low Intensity",
          "23": "Developed, Medium Intensity",
          "24": "Developed, High Intensity",
          "31": "Barren Land (Rock/Sand/Clay)",
          "41": "Deciduous Forest",
          "42": "Evergreen Forest",
          "43": "Mixed Forest",
          "52": "Shrub/Scrub",
          "71": "Grassland/Herbaceous",
          "81": "Pasture/Hay",
          "82": "Cultivated Crops",
          "90": "Woody Wetlands",
          "95": "Emergent Herbaceous Wetlands",
        },
      },
      provenance: {
        publisher: "U.S. Geological Survey (USGS), EROS",
        sourceUrl:
          "https://dmsdata.cr.usgs.gov/geoserver/mrlc_Land-Cover-Native_conus_year_data/wcs?service=WCS&version=1.0.0&request=GetCoverage&coverage=mrlc_Land-Cover-Native_conus_year_data%3ALand-Cover-Native_conus_year_data&BBOX=-1465365%2C2035815%2C-1289745%2C2243115&CRS=EPSG%3A5070&time=2025-01-01T00%3A00%3A00.000Z&resx=30&resy=30&format=GeoTIFF",
        licenseName: "Public Domain",
        licenseUrl: null,
        dataUpdatedAt: null,
        accessedAt: "2026-12-18T01:30:01.552935Z",
        temporalCoverage: {
          start: "2025-01-01",
          end: "2025-12-31",
        },
        spatialCoverage:
          "Great Salt Lake, adjacent salt desert and Wasatch Front, Utah; fixed EPSG:5070 rectangle.",
        transformations: [
          "Native 30 m coverage cropped to fixed aligned bounds: (-1465365, 2035815, -1289745, 2243115)",
          "Subpixel WCS affine rounding normalized to exact grid without resampling; lossless DEFLATE COG, nearest neighbor overviews.",
          "Pixel values, masks, CRS, NoData and palette checked against retrieved input.",
          "Trimmed one row and one column, sampled every third pixel using nearest neighbor on a common 90 m grid, and generated nearest-neighbor overviews. A display derivative, not for area measurement.",
        ],
        scientificEvidence: {
          model:
            "USGS Annual National Land Cover Database, supervised land cover classification",
          modelVersion:
            "CONUS Collection 1.2 (latest published release); live WCS version inferred from release and time domain.",
          imagery: "Landsat time series used by USGS Annual NLCD",
          observationPeriod:
            "2025 mapping year; not the date of a single satellite scene.",
          outputMeaning:
            "Predominant mapped land cover using 16 discrete CONUS NLCD classes. Color indicates class rather than amount or probability.",
          crs: "EPSG:5070 (NAD83 / Conus Albers), as returned by the WCS mosaic service",
          resolution:
            "90 m display grid (1951 × 2303), sampled by nearest neighbor from the 30 m USGS grid",
          trainingMethod:
            "USGS supervised classification with deep learning and temporal postclassification; see Science Product User Guide.",
          validationMethod:
            "USGS publishes reference and validation data. This crop was not independently validated against local ground observations.",
          limitations:
            "Each pixel is a modeled predominant cover class for the mapping year, not a direct observation on a particular day. Open water includes all water in the crop; it is not a Great Salt Lake boundary, gauge level, volume or salinity measurement. Shallow water, wet playa, marshes and salt ponds can be confused. Annual classifications and overviews cannot resolve brief floods or seasonal timing. Changes in cover are not proof of cause. No local validation, confidence raster, uncertainty estimate or hydrologic attribution was performed. The live WCS endpoint does not embed a collection version in its response; the latest published CONUS release and advertised 1985 through 2025 years were used to identify Collection 1.2. A byte for byte match against versioned original mosaics was not verified.",
        },
      },
    },
  ],
  artworkScenes: [],
  chapters: [
    {
      id: "opening",
      title: "A lake with a moving shore",
      preset: "prose",
      contentIds: ["opening:text"],
    },
    {
      id: "playback",
      title: "Three years in motion",
      preset: "map",
      contentIds: ["playback:text", "playback:media"],
    },
    {
      id: "extremes",
      title: "The space between two extremes",
      preset: "map",
      contentIds: ["extremes:text", "extremes:media"],
    },
    {
      id: "recent",
      title: "A little water returns",
      preset: "map",
      contentIds: ["recent:text", "recent:media"],
    },
    {
      id: "close",
      title: "What the colors cannot tell us",
      preset: "prose",
      contentIds: ["close:text"],
    },
  ],
  content: [
    {
      id: "opening:text",
      kind: "text",
      markdown:
        "From a distance, the Great Salt Lake looks fixed on a map. But this shallow lake has no outlet to the sea. As inflows and evaporation change, the water spreads over or retreats from broad, flat shores. Three years of USGS land-cover maps show how different the same place can look.",
    },
    {
      id: "playback:text",
      kind: "text",
      markdown:
        "Play the three selected mapping years: **1986**, **2022**, and **2025**. Look for blue open water and gray barren ground around the western shore and Farmington Bay. The years are sampled, not consecutive, and playback does not show the timing or pace of change.",
    },
    {
      id: "playback:media",
      kind: "media",
      media: {
        type: "map",
        caption:
          "USGS Annual NLCD land cover, selected mapping years 1986, 2022 and 2025. Shared 90 m nearest-neighbor display grid derived from the 30 m source.",
        layout: {
          width: "full",
        },
        camera: {
          center: [-112.6, 41.17],
          zoom: 7.8,
          bearing: 0,
          pitch: 0,
        },
        sourceId: "nlcd-1986",
        rasterTimeline: {
          frames: [
            {
              id: "year-1986",
              sourceId: "nlcd-1986",
              label: "1986",
            },
            {
              id: "year-2022",
              sourceId: "nlcd-2022",
              label: "2022",
            },
            {
              id: "year-2025",
              sourceId: "nlcd-2025",
              label: "2025",
            },
          ],
          initialFrameId: "year-1986",
        },
      },
    },
    {
      id: "extremes:text",
      kind: "text",
      markdown:
        "In 1986 the Great Salt Lake reached its historic high water level. In 2022 it reached a historic low. Drag the divider from left to right to reveal the difference in mapped cover. Follow the former shoreline along the western and southern margins and around Antelope Island. Where blue becomes gray or a wetland class, you are seeing a change in mapped cover, not an exact measurement of dry lakebed. [Compare the original Landsat imagery from USGS.](https://www.usgs.gov/media/before-after/great-salt-lake-comparison-1986-and-2022)",
    },
    {
      id: "extremes:media",
      kind: "media",
      media: {
        type: "map",
        caption:
          "USGS Annual NLCD land cover, selected mapping years 1986, 2022 and 2025. Shared 90 m nearest-neighbor display grid derived from the 30 m source.",
        layout: {
          width: "full",
        },
        camera: {
          center: [-112.6, 41.17],
          zoom: 7.8,
          bearing: 0,
          pitch: 0,
        },
        sourceId: "nlcd-1986",
        rasterTimeline: {
          frames: [
            {
              id: "year-1986",
              sourceId: "nlcd-1986",
              label: "1986",
            },
            {
              id: "year-2022",
              sourceId: "nlcd-2022",
              label: "2022",
            },
          ],
          initialFrameId: "year-1986",
          comparison: {
            leftFrameId: "year-1986",
            rightFrameId: "year-2022",
            position: 0.5,
          },
        },
      },
    },
    {
      id: "recent:text",
      kind: "text",
      markdown:
        "Swipe between **2022** and **2025** and look around Farmington Bay and the lake margins. The two mapped classifications are not a direct measure of water level. For measured elevations and more context, see the [USGS gauge record](https://www.usgs.gov/centers/utah-water-science-center/science/great-salt-lake-elevations-and-areal-extent).",
    },
    {
      id: "recent:media",
      kind: "media",
      media: {
        type: "map",
        caption:
          "USGS Annual NLCD land cover, selected mapping years 1986, 2022 and 2025. Shared 90 m nearest-neighbor display grid derived from the 30 m source.",
        layout: {
          width: "full",
        },
        camera: {
          center: [-112.25, 40.98],
          zoom: 8.7,
          bearing: 0,
          pitch: 0,
        },
        sourceId: "nlcd-2022",
        rasterTimeline: {
          frames: [
            {
              id: "year-2022",
              sourceId: "nlcd-2022",
              label: "2022",
            },
            {
              id: "year-2025",
              sourceId: "nlcd-2025",
              label: "2025",
            },
          ],
          initialFrameId: "year-2022",
          comparison: {
            leftFrameId: "year-2022",
            rightFrameId: "year-2025",
            position: 0.5,
          },
        },
      },
    },
    {
      id: "close:text",
      kind: "text",
      markdown:
        "A map can make the scale of the change visible, but land cover is not a water budget. Developed cover does not measure withdrawals. Barren cover is not necessarily exposed lakebed, and the map is not a measure of dust emissions or habitat quality. Use the [USGS gauge and elevation resources](https://www.usgs.gov/centers/utah-water-science-center/science/great-salt-lake-elevations-and-areal-extent) to investigate lake levels, and the [land cover confidence and reference data](https://www.mrlc.gov/documentation) to investigate classification uncertainty. Data: [Annual NLCD Collection 1 Science Products](https://doi.org/10.5066/P94UXNTS), CONUS Collection 1.2, and [USGS class definitions](https://www.mrlc.gov/data/legends/annual-nlcd-land-cover-legend).",
    },
  ],
});

export const greatSaltLakeStory = expandGreatSaltLake(landCoverStory);
