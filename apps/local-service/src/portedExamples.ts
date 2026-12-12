// Adapted from CNG Sandbox example_stories.py (MIT). See licenses/cng-examples-LICENSE
// and docs/stories/cng-example-ports.md for source revision, data evidence and adaptations.
import { storyProjectV4Schema } from "@earth-stories/story-schema";

export const portedExampleStories = [
  {
    schema: "earth-stories/project/v4",
    id: "example-ocean-floor",
    metadata: {
      title: "A tour of the ocean floor",
      description:
        "Nine chapters exploring ocean and land relief with the GEBCO 2024 global terrain model.",
      author: "Adapted from CNG Sandbox",
      created: "2026-12-12T00:00:00.000Z",
      updated: "2026-12-12T00:00:00.000Z",
    },
    basemap: {
      id: "openfreemap-liberty",
      label: "OpenFreeMap Liberty",
      styleUrl: "https://tiles.openfreemap.org/styles/liberty",
      attribution:
        "© OpenStreetMap contributors © OpenMapTiles; hosted by OpenFreeMap",
    },
    publication: {
      profile: "connected",
      theme: "article",
      offlineBasemap: {
        mode: "neutral",
      },
    },
    artworkScenes: [],
    dataAssets: [],
    sources: [
      {
        id: "context",
        kind: "local-geojson",
        path: "assets/context.geojson",
        label: "Basemap context",
        delivery: "included",
        sizeBytes: null,
        attribution:
          "Earth Stories — empty context layer; geographic detail comes from the attributed basemap.",
        provenance: {
          publisher: "Earth Stories",
          transformations: [
            "Empty FeatureCollection for basemap-only chapters. Contains no observations.",
          ],
        },
        presentation: {
          legendVisible: false,
        },
      },
      {
        id: "gebco",
        kind: "cog",
        label: "GEBCO 2024 elevation (m)",
        locator: "https://data.source.coop/ausantarctic/gebco/GEBCO_2024.tif",
        delivery: "connected",
        sizeBytes: null,
        attribution:
          "GEBCO Compilation Group (2024); hosted by Australian Antarctic Division",
        provenance: {
          publisher:
            "GEBCO Compilation Group (2024); hosted by Australian Antarctic Division",
          sourceUrl:
            "https://data.source.coop/ausantarctic/gebco/GEBCO_2024.tif",
          licenseName: null,
          licenseUrl: null,
          accessedAt: "2026-12-12",
          transformations: [],
        },
        presentation: {
          colormap: "terrain",
          rescale: [-11000, 9000],
          legendTitle: "Elevation / depth (metres)",
        },
      },
    ],
    chapters: [
      {
        id: "ocean-floor-01",
        type: "prose",
        title: "Below the surface",
        narrative:
          "More than two thirds of Earth is under water, and almost all of it is out of sight. **Bathymetry** — the topography of the seafloor — is mapped using sonar, satellite altimetry, and a growing global effort to chart every ocean basin.\n\nThis story pulls from **GEBCO 2024**, a worldwide elevation model compiled by the General Bathymetric Chart of the Oceans. Scroll through five vantage points to see the geology that shapes our oceans, then open the free-explore map at the end to wander the seafloor yourself.",
      },
      {
        id: "ocean-floor-02",
        type: "map",
        title: "One connected ocean",
        narrative:
          "Seen whole, the ocean is a single body of water wrapping the planet — Pacific running into Southern into Atlantic with no real edges.\n\nSpin the globe to get your bearings, then we'll drop down into five specific places on the seafloor.",
        sourceId: "context",
        camera: {
          center: [-150.0, 5.0],
          zoom: 1.6,
          bearing: 0.0,
          pitch: 0.0,
          globe: true,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        layerOverrides: {
          context: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "ocean-floor-03",
        type: "scrolly",
        title: "The Mariana Trench",
        narrative:
          "In the western Pacific, the Pacific Plate dives beneath the Philippine Sea Plate, carving the deepest known trench on Earth. The **Challenger Deep**, at roughly -10,935 m, sits under enormous water pressure.\n\nOn this map the darkest ribbon running north-south is the trench itself — a place where the seafloor is farther from us, vertically, than Everest is tall.",
        sourceId: "gebco",
        camera: {
          center: [142.5, 11.5],
          zoom: 5.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          gebco: {
            presentation: {
              opacity: 0.9,
            },
          },
        },
      },
      {
        id: "ocean-floor-04",
        type: "scrolly",
        title: "The Mid-Atlantic Ridge",
        narrative:
          "Down the spine of the Atlantic, two plates are pulling apart at roughly 2.5 cm per year. Where they separate, new ocean crust wells up and cools, building a **mid-ocean ridge** that runs almost pole to pole.\n\nIceland is the one place the ridge rises above sea level. Everywhere else it's a long, faintly paler band on this map — the youngest rock on the seafloor, still being made.",
        sourceId: "gebco",
        camera: {
          center: [-30.0, 0.0],
          zoom: 3.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          gebco: {
            presentation: {
              opacity: 0.9,
            },
          },
        },
      },
      {
        id: "ocean-floor-05",
        type: "scrolly",
        title: "Continental shelves",
        narrative:
          "Off the east coast of North America, the land doesn't stop at the shoreline — it extends outward underwater for hundreds of kilometers before dropping off. This gently sloping apron is the **continental shelf**.\n\nShelves are biologically rich (most of the world's fisheries sit on them) and geologically young. Look for the sharp color break where the shelf ends and the continental slope plunges toward the abyssal plain.",
        sourceId: "gebco",
        camera: {
          center: [-74.0, 36.0],
          zoom: 4.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          gebco: {
            presentation: {
              opacity: 0.9,
            },
          },
        },
      },
      {
        id: "ocean-floor-06",
        type: "scrolly",
        title: "Abyssal plains",
        narrative:
          "Between the trenches and the ridges, most of the ocean floor is flat — astonishingly flat. The **abyssal plains** are vast, sediment-blanketed expanses sitting around -4,000 to -6,000 m.\n\nThe eastern South Pacific is one of the largest. At this zoom level, the uniform color is doing the storytelling: there's almost nothing down there but a very long, very level seabed.",
        sourceId: "gebco",
        camera: {
          center: [-130.0, -30.0],
          zoom: 3.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          gebco: {
            presentation: {
              opacity: 0.9,
            },
          },
        },
      },
      {
        id: "ocean-floor-07",
        type: "scrolly",
        title: "Where the seafloor meets land",
        narrative:
          "Relief doesn't stop at the waterline. Tilt the view over the Andean coast and the ground climbs steeply out of the Pacific — the same abyssal trench, now met by mountains.\n\nThis is a scene-setting stop: no data overlay, just the shape of the terrain, exaggerated to read clearly.",
        sourceId: "context",
        camera: {
          center: [-70.5, -33.0],
          zoom: 6.0,
          bearing: 0.0,
          pitch: 60.0,
          terrain: {
            enabled: true,
            exaggeration: 1.5,
          },
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          context: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "ocean-floor-08",
        type: "map",
        title: "Explore the seafloor",
        narrative:
          "Pan and zoom anywhere in the world. Look for ridges, fracture zones, seamount chains, and submarine canyons. The Hawaiian-Emperor chain, the Ninety East Ridge in the Indian Ocean, and the Zapiola Rise in the South Atlantic are all worth a visit.",
        sourceId: "gebco",
        camera: {
          center: [0.0, 0.0],
          zoom: 2.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        layerOverrides: {
          gebco: {
            presentation: {
              opacity: 0.9,
            },
          },
        },
      },
      {
        id: "ocean-floor-09",
        type: "prose",
        title: "How this map was made",
        narrative:
          "GEBCO 2024 is a global gridded bathymetry dataset assembled from ship soundings, satellite-derived gravity measurements, and regional compilations. It's freely distributed via [source.coop](https://source.coop/ausantarctic/gebco) as cloud-optimized GeoTIFFs, which is what makes this zoom-anywhere map possible without downloading the whole file.\n\nTo build your own story like this one, duplicate this template and edit the chapters.",
      },
    ],
  },
  {
    schema: "earth-stories/project/v4",
    id: "example-cities-from-space",
    metadata: {
      title: "Cities from space",
      description:
        "A six-chapter look at three of the world's largest cities through a global building-footprint dataset.",
      author: "Adapted from CNG Sandbox",
      created: "2026-12-12T00:00:00.000Z",
      updated: "2026-12-12T00:00:00.000Z",
    },
    basemap: {
      id: "openfreemap-liberty",
      label: "OpenFreeMap Liberty",
      styleUrl: "https://tiles.openfreemap.org/styles/liberty",
      attribution:
        "© OpenStreetMap contributors © OpenMapTiles; hosted by OpenFreeMap",
    },
    publication: {
      profile: "connected",
      theme: "article",
      offlineBasemap: {
        mode: "neutral",
      },
    },
    artworkScenes: [],
    dataAssets: [],
    sources: [
      {
        id: "buildings",
        kind: "pmtiles",
        label: "VIDA building footprints",
        locator:
          "https://data.source.coop/vida/google-microsoft-osm-open-buildings/pmtiles/goog_msft_osm.pmtiles",
        delivery: "connected",
        sizeBytes: null,
        attribution:
          "VIDA; Google Open Buildings, Microsoft Global ML Building Footprints, OpenStreetMap contributors; ODbL 1.0",
        provenance: {
          publisher:
            "VIDA; Google Open Buildings, Microsoft Global ML Building Footprints, OpenStreetMap contributors",
          sourceUrl:
            "https://data.source.coop/vida/google-microsoft-osm-open-buildings/pmtiles/goog_msft_osm.pmtiles",
          licenseName: "ODbL 1.0",
          licenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
          accessedAt: "2026-12-12",
          transformations: [],
        },
        tileType: "vector",
        presentation: {
          sourceLayer: "goog_msft_osm_building_footprints",
          color: "#cf3f02",
          opacity: 0.8,
        },
      },
      {
        id: "regions",
        kind: "pmtiles",
        label: "States and provinces",
        locator:
          "https://undpngddlsgeohubdev01.blob.core.windows.net/admin/cgaz/ADM1.pmtiles",
        delivery: "connected",
        sizeBytes: null,
        attribution: "geoBoundaries CGAZ; hosted by UNDP GeoHub; CC BY 4.0",
        provenance: {
          publisher: "geoBoundaries CGAZ; hosted by UNDP GeoHub",
          sourceUrl:
            "https://undpngddlsgeohubdev01.blob.core.windows.net/admin/cgaz/ADM1.pmtiles",
          licenseName: "CC BY 4.0",
          licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
          accessedAt: "2026-12-12",
          transformations: [],
        },
        tileType: "vector",
        presentation: {
          sourceLayer: "admin",
          opacity: 0.15,
          strokeColor: "#444444",
          legendVisible: false,
        },
      },
      {
        id: "countries",
        kind: "pmtiles",
        label: "Country boundaries",
        locator:
          "https://undpngddlsgeohubdev01.blob.core.windows.net/admin/cgaz/ADM0.pmtiles",
        delivery: "connected",
        sizeBytes: null,
        attribution: "geoBoundaries CGAZ; hosted by UNDP GeoHub; CC BY 4.0",
        provenance: {
          publisher: "geoBoundaries CGAZ; hosted by UNDP GeoHub",
          sourceUrl:
            "https://undpngddlsgeohubdev01.blob.core.windows.net/admin/cgaz/ADM0.pmtiles",
          licenseName: "CC BY 4.0",
          licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
          accessedAt: "2026-12-12",
          transformations: [],
        },
        tileType: "vector",
        presentation: {
          sourceLayer: "admin",
          opacity: 0.15,
          strokeColor: "#444444",
          legendVisible: false,
        },
      },
    ],
    chapters: [
      {
        id: "cities-from-space-01",
        type: "prose",
        title: "A planet of buildings",
        narrative:
          "How do you measure a city? Population counts shift, administrative borders lie, and satellite imagery can be hard to compare. One answer: count the buildings.\n\nThis story uses the **VIDA global buildings** layer — a single open dataset that merges Google's Open Buildings, Microsoft's Global ML Building Footprints, and OpenStreetMap into one worldwide vector map.",
      },
      {
        id: "cities-from-space-02",
        type: "scrolly",
        title: "Tokyo",
        narrative:
          "Tokyo's metropolitan area holds around 37 million people. On this map, the city's footprints form a continuous fabric stretching from Yokohama in the south through the 23 special wards and out to the Saitama and Chiba suburbs.\n\nNotice how the building density tracks the flat Kanto plain and thins abruptly where the terrain rises.",
        sourceId: "buildings",
        camera: {
          center: [139.6917, 35.6895],
          zoom: 11.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          buildings: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "cities-from-space-03",
        type: "scrolly",
        title: "Lagos",
        narrative:
          "Lagos is one of the world's fastest-growing cities and the economic engine of West Africa. Its building pattern is unmistakable: a lagoon-spanning core on Lagos and Victoria Islands, and an immense, dense mainland sprawling north and west.\n\nMuch of that mainland fabric was invisible to older global datasets — it only appears here because machine-learning-detected footprints from satellite imagery were merged with OpenStreetMap.\n\nThe brown lines trace **state boundaries** — you can see the built-up area spilling well beyond Lagos State into its neighbors.",
        sourceId: "buildings",
        camera: {
          center: [3.3792, 6.5244],
          zoom: 11.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: ["regions"],
        overlayPosition: "left",
        layerOverrides: {
          buildings: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "cities-from-space-04",
        type: "scrolly",
        title: "São Paulo",
        narrative:
          "São Paulo's built area covers the whole basin it sits in and spills out into neighboring municipalities. From above, the most distinctive feature is the texture change between the colonial-era center and the peripheral informal neighborhoods, which appear as finer-grained building clusters on steep hills.\n\nZoom in and the data resolution is good enough to pick out individual blocks.",
        sourceId: "buildings",
        camera: {
          center: [-46.6333, -23.5505],
          zoom: 11.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          buildings: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "cities-from-space-05",
        type: "map",
        title: "Explore worldwide",
        narrative:
          "This is a global dataset — every continent except Antarctica has coverage. Pan anywhere and zoom in to compare city fabrics. A few suggestions: Cairo's Nile delta, Jakarta's coastal sprawl, Mexico City's altiplano, Seoul's river-split core.\n\nCountry outlines are drawn in brown to help you get your bearings as you roam.",
        sourceId: "buildings",
        camera: {
          center: [0.0, 20.0],
          zoom: 2.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: ["countries"],
        layerOverrides: {
          buildings: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "cities-from-space-06",
        type: "prose",
        title: "One dataset, three authors",
        narrative:
          "The underlying archive — roughly 2.7 billion footprints — was assembled by **VIDA** from three sources: Google Open Buildings, Microsoft Global ML Building Footprints, and OpenStreetMap. It's served as a single PMTiles archive on source.coop, which is why you can pan this map worldwide without any server-side tile pipeline.\n\nAttribution: © VIDA, Google, Microsoft, and OpenStreetMap contributors.",
      },
    ],
  },
  {
    schema: "earth-stories/project/v4",
    id: "example-ocean-and-forest",
    metadata: {
      title: "A warming ocean, a shrinking forest",
      description:
        "A dated sea-surface-temperature snapshot alongside a 2002–2022 deforestation-carbon indicator. Two distinct measurements, not a causal or trend analysis.",
      author: "Adapted from CNG Sandbox",
      created: "2026-12-12T00:00:00.000Z",
      updated: "2026-12-12T00:00:00.000Z",
    },
    basemap: {
      id: "openfreemap-liberty",
      label: "OpenFreeMap Liberty",
      styleUrl: "https://tiles.openfreemap.org/styles/liberty",
      attribution:
        "© OpenStreetMap contributors © OpenMapTiles; hosted by OpenFreeMap",
    },
    publication: {
      profile: "connected",
      theme: "article",
      offlineBasemap: {
        mode: "neutral",
      },
    },
    artworkScenes: [],
    dataAssets: [],
    sources: [
      {
        id: "sst",
        kind: "cog",
        label: "MUR sea surface temperature — 25 August 2023",
        locator:
          "https://data.source.coop/ausantarctic/ghrsst-mur-v2/2023/08/25/20230825090000-JPL-L4_GHRSST-SSTfnd-MUR-GLOB-v02.0-fv04.1_analysed_sst.tif",
        delivery: "connected",
        sizeBytes: null,
        attribution:
          "NASA JPL GHRSST MUR; hosted by Australian Antarctic Division",
        provenance: {
          publisher:
            "NASA JPL GHRSST MUR; hosted by Australian Antarctic Division",
          sourceUrl:
            "https://data.source.coop/ausantarctic/ghrsst-mur-v2/2023/08/25/20230825090000-JPL-L4_GHRSST-SSTfnd-MUR-GLOB-v02.0-fv04.1_analysed_sst.tif",
          licenseName: null,
          licenseUrl: null,
          accessedAt: "2026-12-12",
          transformations: [
            "Pinned daily analysis; raw integer display range −27000 to 10000 corresponds to −2 to 35 °C using STAC scale 0.001 and offset 25. No temporal animation or trend estimate.",
          ],
          temporalCoverage: {
            start: "2023-08-25",
            end: "2023-08-25",
          },
        },
        presentation: {
          colormap: "coolwarm",
          rescale: [-27000, 10000],
          legendTitle: "Sea surface temperature: −2 to 35 °C",
        },
      },
      {
        id: "carbon",
        kind: "cog",
        label: "Deforestation carbon, 2002–2022 (tC/ha)",
        locator:
          "https://data.source.coop/vizzuality/lg-land-carbon-data/deforest_carbon_100m_cog.tif",
        delivery: "connected",
        sizeBytes: null,
        attribution:
          "Vizzuality; Gassert, Stela, Palao Martinez and Harfoot (2023); CC BY 4.0",
        provenance: {
          publisher:
            "Vizzuality; Gassert, Stela, Palao Martinez and Harfoot (2023)",
          sourceUrl:
            "https://data.source.coop/vizzuality/lg-land-carbon-data/deforest_carbon_100m_cog.tif",
          licenseName: "CC BY 4.0",
          licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
          accessedAt: "2026-12-12",
          transformations: [],
          temporalCoverage: {
            start: "2002-01-01",
            end: "2022-12-31",
          },
        },
        presentation: {
          colormap: "reds",
          rescale: [0, 200],
          legendTitle: "Deforestation carbon (tC/ha); display 0–200",
        },
      },
    ],
    chapters: [
      {
        id: "ocean-and-forest-01",
        type: "prose",
        title: "Two views of a changing planet",
        narrative:
          "The clearest fingerprints of a warming climate show up in two places: the **ocean**, which absorbs more than 90% of the extra heat humans have added to the atmosphere, and the **tropical forests**, whose burning and clearing is one of the largest continuing sources of that extra heat.\n\nThis story alternates between them. Scroll through sea surface temperature and then deforestation-driven carbon emissions, and end with a free-explore map of the emissions layer.",
      },
      {
        id: "ocean-and-forest-02",
        type: "scrolly",
        title: "The global ocean on 25 August 2023",
        narrative:
          "**GHRSST MUR v2** is a daily, 1-km sea surface temperature analysis — a blended product from satellite and in-situ observations that gives a full global picture of ocean surface temperatures every 24 hours.\n\nAt this zoom you can already see the basic structure: warm equatorial belts, cool polar seas, and the western boundary currents (Gulf Stream, Kuroshio) pumping heat poleward on the western side of each ocean basin.\n\nThis edition pins the **25 August 2023** daily analysis. It is a single observation date, not an animation or evidence of a warming trend. The color scale spans −2 to 35 °C.",
        sourceId: "sst",
        camera: {
          center: [0.0, 10.0],
          zoom: 2.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          sst: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "ocean-and-forest-03",
        type: "scrolly",
        title: "The tropical Pacific",
        narrative:
          "The equatorial Pacific is the planet's climate metronome. The east-west gradient in surface temperature across this basin drives the Walker circulation, and when that gradient weakens or flips, the result is an **El Niño** event with global consequences.\n\nLook for the tongue of cooler water extending west from the South American coast — that's the upwelling the Walker circulation depends on.",
        sourceId: "sst",
        camera: {
          center: [-150.0, 0.0],
          zoom: 3.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          sst: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "ocean-and-forest-04",
        type: "scrolly",
        title: "The Gulf Stream",
        narrative:
          "Off the US East Coast, the Gulf Stream pulls warm tropical water north along the continental shelf edge and out into the North Atlantic. It's the sharpest sea-surface-temperature front on Earth.\n\nAt this scale the contrast is unmistakable: warm, saturated colors south of the front; cool, muted colors north of it. Small-scale eddies spin off on both sides.",
        sourceId: "sst",
        camera: {
          center: [-68.0, 38.0],
          zoom: 4.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          sst: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "ocean-and-forest-05",
        type: "scrolly",
        title: "The Amazon frontier",
        narrative:
          "This **deforestation carbon** layer covers 2002–2022 at 100 m resolution. Vizzuality prepared it for LandGriffon; its published unit is **tonnes of carbon per hectare (tC/ha)**, not annual CO₂ emissions.\n\nLook across the southern Amazon. Redder pixels indicate larger values of this indicator. The display saturates at 200 tC/ha; it is not a complete inventory of all carbon fluxes. See the source methodology before drawing comparisons.",
        sourceId: "carbon",
        camera: {
          center: [-60.0, -8.0],
          zoom: 5.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          carbon: {
            presentation: {
              opacity: 0.9,
            },
          },
        },
      },
      {
        id: "ocean-and-forest-06",
        type: "scrolly",
        title: "The Congo Basin",
        narrative:
          "The same 2002–2022 deforestation-carbon indicator covers the Congo Basin. Compare its spatial pattern with the Amazon while keeping the period and units fixed.\n\nThis layer alone cannot identify the cause of a particular clearing or establish a current trend.",
        sourceId: "carbon",
        camera: {
          center: [22.0, -1.0],
          zoom: 5.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          carbon: {
            presentation: {
              opacity: 0.9,
            },
          },
        },
      },
      {
        id: "ocean-and-forest-07",
        type: "map",
        title: "Explore deforestation carbon",
        narrative:
          "Explore the global 2002–2022 deforestation-carbon indicator. It uses the same 0–200 tC/ha display range everywhere. It is distinct from the dated sea-surface-temperature snapshot earlier in this story; their juxtaposition does not measure a causal relationship.",
        sourceId: "carbon",
        camera: {
          center: [0.0, 0.0],
          zoom: 2.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        layerOverrides: {
          carbon: {
            presentation: {
              opacity: 0.9,
            },
          },
        },
      },
      {
        id: "ocean-and-forest-08",
        type: "prose",
        title: "What you can do next",
        narrative:
          "Edit this local example to investigate a place of your own. Add prepared data in Story data and use Preview to check the reader.\n\nTemperature: NASA JPL GHRSST MUR, daily analysis for 25 August 2023, hosted by the Australian Antarctic Division.\n\nCarbon: Gassert, Stela, Palao Martinez and Harfoot (2023), Vizzuality, CC BY 4.0. [Methodology](https://doi.org/10.1101/2023.11.01.565036).",
      },
    ],
  },
  {
    schema: "earth-stories/project/v4",
    id: "example-lahaina",
    metadata: {
      title: "Anatomy of the Lahaina burn scar",
      description:
        "High-resolution true-color satellite imagery of Lahaina, Maui, in the days after the August 2023 wildfire — one of the deadliest in modern U.S. history. Imagery © Maxar/Vantor Open Data (CC-BY-NC 4.0).",
      author: "Adapted from CNG Sandbox",
      created: "2026-12-12T00:00:00.000Z",
      updated: "2026-12-12T00:00:00.000Z",
    },
    basemap: {
      id: "openfreemap-liberty",
      label: "OpenFreeMap Liberty",
      styleUrl: "https://tiles.openfreemap.org/styles/liberty",
      attribution:
        "© OpenStreetMap contributors © OpenMapTiles; hosted by OpenFreeMap",
    },
    publication: {
      profile: "connected",
      theme: "article",
      offlineBasemap: {
        mode: "neutral",
      },
    },
    artworkScenes: [],
    dataAssets: [],
    sources: [
      {
        id: "lahaina-9",
        kind: "cog",
        label: "Lahaina town — 12 August 2023",
        locator:
          "https://maxar-opendata.s3.amazonaws.com/events/Maui-Hawaii-fires-Aug-23/ard/04/122000330002/2023-08-12/10300100EB15FF00-visual.tif",
        delivery: "connected",
        sizeBytes: null,
        attribution: "Maxar Open Data; CC BY-NC 4.0",
        provenance: {
          publisher: "Maxar Open Data",
          sourceUrl:
            "https://maxar-opendata.s3.amazonaws.com/events/Maui-Hawaii-fires-Aug-23/ard/04/122000330002/2023-08-12/10300100EB15FF00.json",
          licenseName: "CC BY-NC 4.0",
          licenseUrl: "https://creativecommons.org/licenses/by-nc/4.0/",
          accessedAt: "2026-12-12",
          transformations: [],
          temporalCoverage: {
            start: "2023-08-12",
            end: "2023-08-12",
          },
          spatialCoverage:
            "Tile bounds: -156.69411715019626, 20.872589676524857, -156.64285794168603, 20.92124866755608",
        },
        cog: {
          epsg: 32604,
          definition: "+proj=utm +zone=4 +datum=WGS84 +units=m +no_defs",
        },
        presentation: {
          opacity: 1,
          legendVisible: false,
        },
      },
      {
        id: "lahaina-7",
        kind: "cog",
        label: "Northern Lahaina — 12 August 2023",
        locator:
          "https://maxar-opendata.s3.amazonaws.com/events/Maui-Hawaii-fires-Aug-23/ard/04/122000330000/2023-08-12/10300100EB15FF00-visual.tif",
        delivery: "connected",
        sizeBytes: null,
        attribution: "Maxar Open Data; CC BY-NC 4.0",
        provenance: {
          publisher: "Maxar Open Data",
          sourceUrl:
            "https://maxar-opendata.s3.amazonaws.com/events/Maui-Hawaii-fires-Aug-23/ard/04/122000330000/2023-08-12/10300100EB15FF00.json",
          licenseName: "CC BY-NC 4.0",
          licenseUrl: "https://creativecommons.org/licenses/by-nc/4.0/",
          accessedAt: "2026-12-12",
          transformations: [],
          temporalCoverage: {
            start: "2023-08-12",
            end: "2023-08-12",
          },
          spatialCoverage:
            "Tile bounds: -156.69394845515106, 20.91773006427497, -156.64215084021615, 20.966302613098925",
        },
        cog: {
          epsg: 32604,
          definition: "+proj=utm +zone=4 +datum=WGS84 +units=m +no_defs",
        },
        presentation: {
          opacity: 1,
          legendVisible: false,
        },
      },
      {
        id: "lahaina-13",
        kind: "cog",
        label: "Southern Lahaina — 12 August 2023",
        locator:
          "https://maxar-opendata.s3.amazonaws.com/events/Maui-Hawaii-fires-Aug-23/ard/04/122000330020/2023-08-12/10300100EB15FF00-visual.tif",
        delivery: "connected",
        sizeBytes: null,
        attribution: "Maxar Open Data; CC BY-NC 4.0",
        provenance: {
          publisher: "Maxar Open Data",
          sourceUrl:
            "https://maxar-opendata.s3.amazonaws.com/events/Maui-Hawaii-fires-Aug-23/ard/04/122000330020/2023-08-12/10300100EB15FF00.json",
          licenseName: "CC BY-NC 4.0",
          licenseUrl: "https://creativecommons.org/licenses/by-nc/4.0/",
          accessedAt: "2026-12-12",
          transformations: [],
          temporalCoverage: {
            start: "2023-08-12",
            end: "2023-08-12",
          },
          spatialCoverage:
            "Tile bounds: -156.6903559432298, 20.832582, -156.64356316492663, 20.876048861725508",
        },
        cog: {
          epsg: 32604,
          definition: "+proj=utm +zone=4 +datum=WGS84 +units=m +no_defs",
        },
        presentation: {
          opacity: 1,
          legendVisible: false,
        },
      },
    ],
    chapters: [
      {
        id: "lahaina-01",
        type: "prose",
        title: "A town on the water",
        narrative:
          "On **August 8, 2023**, a wind-driven wildfire swept through Lahaina on the west coast of Maui. Within days, satellites captured the aftermath in **high-resolution true-color imagery** through the Maxar/Vantor Open Data Program.\n\nScroll to fly across the burn scar, then open the map at the end to explore it yourself.\n\nThis edition connects **three Maxar visual tiles acquired on 12 August 2023** around Lahaina. Coverage ends at their boundaries; it is not the full upstream mosaic or a burn-severity classification. Imagery is CC BY-NC 4.0 (non-commercial use).",
      },
      {
        id: "lahaina-02",
        type: "scrolly",
        title: "The burn scar from above",
        narrative:
          "A wide view of Lahaina after the fire. Entire blocks are reduced to ash while the surrounding vegetation and coastline remain — the sharp boundary of the burn scar is visible from orbit.",
        sourceId: "lahaina-9",
        camera: {
          center: [-156.68, 20.88],
          zoom: 14.5,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: ["lahaina-7", "lahaina-13"],
        overlayPosition: "left",
        layerOverrides: {
          "lahaina-9": {
            presentation: {
              opacity: 1.0,
            },
          },
        },
      },
      {
        id: "lahaina-03",
        type: "scrolly",
        title: "The waterfront, block by block",
        narrative:
          "Zooming in on Front Street and the harbor. At this scale the imagery resolves individual lots — you can trace which structures stood and which were lost along the shoreline.",
        sourceId: "lahaina-9",
        camera: {
          center: [-156.6792, 20.8722],
          zoom: 16.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: ["lahaina-7", "lahaina-13"],
        overlayPosition: "right",
        layerOverrides: {
          "lahaina-9": {
            presentation: {
              opacity: 1.0,
            },
          },
        },
      },
      {
        id: "lahaina-04",
        type: "scrolly",
        title: "Where the fire stopped",
        narrative:
          "At the edges of the scar, the transition is abrupt: charred parcels sit directly beside untouched greenery. The imagery maps exactly where the fire's advance halted.",
        sourceId: "lahaina-9",
        camera: {
          center: [-156.6845, 20.8901],
          zoom: 15.5,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: ["lahaina-7", "lahaina-13"],
        overlayPosition: "left",
        layerOverrides: {
          "lahaina-9": {
            presentation: {
              opacity: 1.0,
            },
          },
        },
      },
      {
        id: "lahaina-05",
        type: "prose",
        title: "Why aerial imagery matters",
        narrative:
          "True-color imagery like this is among the first data available after a disaster. It guides search-and-rescue, scopes the damage for recovery funding, and creates a permanent record of the event.\n\nImagery © Maxar/Vantor Open Data, released under CC-BY-NC 4.0.",
      },
      {
        id: "lahaina-06",
        type: "map",
        title: "Explore the burn scar",
        narrative:
          "Explore the three connected 12 August 2023 imagery tiles around Lahaina. Outside their footprint, only the basemap is shown. The image does not establish the condition or safety of a particular structure.\n\nImagery © Maxar Open Data, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).",
        sourceId: "lahaina-9",
        camera: {
          center: [-156.68, 20.88],
          zoom: 14.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: ["lahaina-7", "lahaina-13"],
        layerOverrides: {
          "lahaina-9": {
            presentation: {
              opacity: 1.0,
            },
          },
        },
      },
    ],
  },
  {
    schema: "earth-stories/project/v4",
    id: "example-high-places",
    metadata: {
      title: "Earth's high places",
      description:
        "Eight chapters through open terrain, an Everest flyover and mountain cities using the existing map controls.",
      author: "Adapted from CNG Sandbox",
      created: "2026-12-12T00:00:00.000Z",
      updated: "2026-12-12T00:00:00.000Z",
    },
    basemap: {
      id: "openfreemap-liberty",
      label: "OpenFreeMap Liberty",
      styleUrl: "https://tiles.openfreemap.org/styles/liberty",
      attribution:
        "© OpenStreetMap contributors © OpenMapTiles; hosted by OpenFreeMap",
    },
    publication: {
      profile: "connected",
      theme: "article",
      offlineBasemap: {
        mode: "neutral",
      },
    },
    artworkScenes: [],
    dataAssets: [],
    sources: [
      {
        id: "context",
        kind: "local-geojson",
        path: "assets/context.geojson",
        label: "Basemap context",
        delivery: "included",
        sizeBytes: null,
        attribution:
          "Earth Stories — empty context layer; geographic detail comes from the attributed basemap.",
        provenance: {
          publisher: "Earth Stories",
          transformations: [
            "Empty FeatureCollection for basemap-only chapters. Contains no observations.",
          ],
        },
        presentation: {
          legendVisible: false,
        },
      },
      {
        id: "gebco",
        kind: "cog",
        label: "GEBCO 2024 elevation (m)",
        locator: "https://data.source.coop/ausantarctic/gebco/GEBCO_2024.tif",
        delivery: "connected",
        sizeBytes: null,
        attribution:
          "GEBCO Compilation Group (2024); hosted by Australian Antarctic Division",
        provenance: {
          publisher:
            "GEBCO Compilation Group (2024); hosted by Australian Antarctic Division",
          sourceUrl:
            "https://data.source.coop/ausantarctic/gebco/GEBCO_2024.tif",
          licenseName: null,
          licenseUrl: null,
          accessedAt: "2026-12-12",
          transformations: [],
        },
        presentation: {
          colormap: "terrain",
          rescale: [-11000, 9000],
          legendTitle: "Elevation / depth (metres)",
        },
      },
    ],
    chapters: [
      {
        id: "high-places-01",
        type: "prose",
        title: "The high places",
        narrative:
          "Mountains are the hardest part of the planet to picture from a flat map. Height is the whole story, and a top-down view throws it away.\n\nThis story leans on the map's **3D scene** instead — a globe, exaggerated terrain, and extruded buildings — to put the vertical back in. Scroll through five stops from orbit down to street level, then open the free-explore map at the end.\n\nThere's also an **map navigation** button. Ask it to fly to the Andes, jump to a chapter, or explain what a stop is showing — it drives the map for you.",
      },
      {
        id: "high-places-02",
        type: "map",
        title: "One planet, seen whole",
        narrative:
          "Start from orbit. On the globe the great mountain belts read as seams across the continents — the Himalaya arcing along southern Asia, the Andes running the length of South America.\n\nThese are the collision zones, where plates push into each other and the crust has nowhere to go but up. We'll drop into two of them.",
        sourceId: "context",
        camera: {
          center: [80.0, 20.0],
          zoom: 1.7,
          bearing: 0.0,
          pitch: 0.0,
          globe: true,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        layerOverrides: {
          context: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "high-places-03",
        type: "scrolly",
        title: "The Himalaya",
        narrative:
          "Where the Indian plate drives into Asia, the ground has buckled into the highest range on Earth — fourteen peaks above 8,000 m, **Everest** the tallest of them.\n\nTilt into the terrain and the relief is exaggerated so the ridges and valleys read clearly. This is a scene-setting stop: no data overlay, just the shape of the land.",
        sourceId: "context",
        camera: {
          center: [86.925, 27.988],
          zoom: 9.0,
          bearing: 20.0,
          pitch: 68.0,
          terrain: {
            enabled: true,
            exaggeration: 1.5,
          },
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          context: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "high-places-04",
        type: "flyover",
        title: "Around the roof of the world",
        narrative:
          "Now let the camera do the climbing. As you scroll, the view sweeps half an orbit around **Everest** — the summit pyramid, the Western Cwm, and the long ridgelines trading places as the bearing turns.\n\nScroll slowly and the ridges rotate; scroll fast and the camera catches up smoothly behind you.",
        sourceId: null,
        keyframes: [
          {
            center: [86.925, 27.988],
            zoom: 11.0,
            bearing: -40.0,
            pitch: 62.0,
            caption:
              "Everest from the southwest — the summit pyramid dead ahead.",
            terrain: {
              enabled: true,
              exaggeration: 1.5,
            },
          },
          {
            center: [86.93, 27.99],
            zoom: 11.2,
            bearing: 5.0,
            pitch: 62.0,
            terrain: {
              enabled: true,
              exaggeration: 1.5,
            },
          },
          {
            center: [86.935, 27.992],
            zoom: 11.4,
            bearing: 50.0,
            pitch: 60.0,
            caption:
              "Turning east over the Khumbu — Lhotse and Nuptse swing into view.",
            terrain: {
              enabled: true,
              exaggeration: 1.5,
            },
          },
          {
            center: [86.93, 27.99],
            zoom: 11.2,
            bearing: 95.0,
            pitch: 60.0,
            terrain: {
              enabled: true,
              exaggeration: 1.5,
            },
          },
          {
            center: [86.925, 27.988],
            zoom: 11.0,
            bearing: 140.0,
            pitch: 62.0,
            caption:
              "Half an orbit later: the same mountain, a different mountain.",
            terrain: {
              enabled: true,
              exaggeration: 1.5,
            },
          },
        ],
        scrollLength: 1.0,
      },
      {
        id: "high-places-05",
        type: "scrolly",
        title: "The Andes",
        narrative:
          "On the other side of the planet, the Andes run more than 7,000 km down the western edge of South America — the longest continental mountain range there is, thrown up where the Nazca plate dives under the continent.\n\nNear the Argentina-Chile border sits **Aconcagua**, at 6,961 m the highest peak outside Asia. Tilt across the spine and watch the terrain climb straight out of the lowlands.",
        sourceId: "context",
        camera: {
          center: [-70.011, -32.653],
          zoom: 8.5,
          bearing: -25.0,
          pitch: 66.0,
          terrain: {
            enabled: true,
            exaggeration: 1.5,
          },
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          context: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "high-places-06",
        type: "scrolly",
        title: "A city in the mountains",
        narrative:
          "People live in these ranges too. **Kathmandu** sits in a bowl-shaped valley at about 1,400 m, ringed by Himalayan foothills.\n\nDrop to street level and the buildings rise in 3D — extruded from open building-footprint data. It's a different kind of terrain: the built one.",
        sourceId: "context",
        camera: {
          center: [85.324, 27.7172],
          zoom: 15.5,
          bearing: 20.0,
          pitch: 55.0,
          buildings: true,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          context: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "high-places-07",
        type: "map",
        title: "Explore the world's relief",
        narrative:
          "Now the whole planet's elevation, from the **GEBCO 2024** global model. Pan and zoom anywhere: trace the Rockies, the Alps, the East African Rift, or the deep ocean trenches on the other end of the scale.\n\nAsk the map to take you somewhere, or toggle the relief layer on and off to compare it with the basemap.",
        sourceId: "gebco",
        camera: {
          center: [30.0, 25.0],
          zoom: 2.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        layerOverrides: {
          gebco: {
            presentation: {
              opacity: 0.9,
            },
          },
        },
      },
      {
        id: "high-places-08",
        type: "prose",
        title: "Built from open data",
        narrative:
          "Every layer here is open. Terrain relief comes from the **Mapterhorn** global DEM, the 3D buildings from **OpenFreeMap** vector tiles, and the elevation model from **GEBCO 2024**, distributed as cloud-optimized GeoTIFFs via [source.coop](https://source.coop/ausantarctic/gebco).\n\nEdit this local example to reuse its 3D map states, or create a new story and add your own data. Use the chapter links and map controls to explore.",
      },
    ],
  },
  {
    schema: "earth-stories/project/v4",
    id: "example-rain-from-orbit",
    metadata: {
      title: "Watching it rain from orbit",
      description:
        "Three dated NASA IMERG rainfall observations around Hurricane Harvey in August 2017, with an editable global map.",
      author: "Adapted from CNG Sandbox",
      created: "2026-12-12T00:00:00.000Z",
      updated: "2026-12-12T00:00:00.000Z",
    },
    basemap: {
      id: "openfreemap-liberty",
      label: "OpenFreeMap Liberty",
      styleUrl: "https://tiles.openfreemap.org/styles/liberty",
      attribution:
        "© OpenStreetMap contributors © OpenMapTiles; hosted by OpenFreeMap",
    },
    publication: {
      profile: "connected",
      theme: "article",
      offlineBasemap: {
        mode: "neutral",
      },
    },
    artworkScenes: [],
    dataAssets: [],
    sources: [
      {
        id: "rainfall",
        kind: "zarr",
        label: "IMERG rainfall — selected Harvey observations",
        locator: "https://data.source.coop/bkr/imerg/imerg_final.zarr",
        delivery: "connected",
        sizeBytes: null,
        attribution:
          "NASA GPM IMERG Final Run; hosted by bkr on Source Cooperative",
        provenance: {
          publisher:
            "NASA GPM IMERG Final Run; hosted by bkr on Source Cooperative",
          sourceUrl: "https://data.source.coop/bkr/imerg/imerg_final.zarr",
          licenseName: null,
          licenseUrl: null,
          accessedAt: "2026-12-12",
          transformations: [
            "Three actual time-coordinate indices retained from the upstream story. Unevenly spaced observations; not a continuous half-hourly sequence.",
          ],
        },
        variable: "precipitation",
        selection: {},
        timeDimension: "time",
        timesteps: [
          {
            label: "2017-08-23T04:00:00Z",
            index: 309320,
          },
          {
            label: "2017-08-25T03:30:00Z",
            index: 309415,
          },
          {
            label: "2017-08-27T03:00:00Z",
            index: 309510,
          },
        ],
        geozarr: {
          dimensions: ["latitude", "longitude"],
          transform: [0.1, 0, -180, 0, 0.1, -90],
          shape: [1800, 3600],
          crs: "EPSG:4326",
        },
        presentation: {
          colormap: "blues",
          rescale: [0, 30],
          legendTitle: "Precipitation rate (mm/hour)",
        },
      },
    ],
    chapters: [
      {
        id: "rain-from-orbit-01",
        type: "prose",
        title: "Rain, measured from space",
        narrative:
          "NASA GPM IMERG combines satellite measurements into a global precipitation estimate. Its native record is half-hourly.\n\nThis example selects **three unevenly spaced observations**: 23 August 2017 at 04:00 UTC, 25 August at 03:30 UTC and 27 August at 03:00 UTC. The reader slider selects these three frames, not every half hour. Values are precipitation rates in mm/hour, not storm-total rainfall.",
      },
      {
        id: "rain-from-orbit-02",
        type: "scrolly",
        title: "A storm gathers in the Gulf",
        narrative:
          "**23 August 2017 · 04:00 UTC**\n\nInspect this sampled rainfall field over the Gulf of Mexico as Harvey approaches Texas. This is one observation, not a forecast or accumulated rainfall map.",
        sourceId: "rainfall",
        camera: {
          center: [-95.4, 29.6],
          zoom: 6.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        temporalPosition: 0,
        layerOverrides: {
          rainfall: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "rain-from-orbit-03",
        type: "scrolly",
        title: "Before landfall",
        narrative:
          "**25 August 2017 · 03:30 UTC**\n\nThis selected frame precedes Harvey’s Texas landfall. Compare the coastal rainfall field with the earlier frame. The original example labeled this stop Landfall; its actual time coordinate does not represent the moment of landfall.",
        sourceId: "rainfall",
        camera: {
          center: [-96.0, 28.5],
          zoom: 6.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        temporalPosition: 0.5,
        layerOverrides: {
          rainfall: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "rain-from-orbit-04",
        type: "scrolly",
        title: "Stalled over Houston",
        narrative:
          "**27 August 2017 · 03:00 UTC**\n\nExplore a later rainfall-rate observation around Houston. Persistent rainfall across successive hours can create large totals, but this single rate field does not measure that accumulation.",
        sourceId: "rainfall",
        camera: {
          center: [-95.4, 29.8],
          zoom: 6.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        temporalPosition: 1,
        layerOverrides: {
          rainfall: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "rain-from-orbit-05",
        type: "map",
        title: "The whole planet's rain",
        narrative:
          "Explore global rainfall for the same three selected observation times. The time control moves among those dated frames; intervals between them are unequal and missing hours are not interpolated observations.",
        sourceId: "rainfall",
        camera: {
          center: [0.0, 15.0],
          zoom: 2.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        temporalPosition: 0.5,
        layerOverrides: {
          rainfall: {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "rain-from-orbit-06",
        type: "prose",
        title: "Credits",
        narrative:
          "NASA GPM IMERG Final Run, hosted by bkr on Source Cooperative. This edition includes three dated observations, with gaps between them; it does not show a continuous half-hourly animation.\n\nUse Story data to connect your own supported dataset. These examples require public data hosts to be available.",
      },
    ],
  },
  {
    schema: "earth-stories/project/v4",
    id: "example-storks-year",
    metadata: {
      title: "A stork's year",
      description:
        "A documented GPS track of the white stork Ursula, adapted from the Movebank archive with attribution and playback controls.",
      author: "Adapted from CNG Sandbox",
      created: "2026-12-12T00:00:00.000Z",
      updated: "2026-12-12T00:00:00.000Z",
    },
    basemap: {
      id: "openfreemap-liberty",
      label: "OpenFreeMap Liberty",
      styleUrl: "https://tiles.openfreemap.org/styles/liberty",
      attribution:
        "© OpenStreetMap contributors © OpenMapTiles; hosted by OpenFreeMap",
    },
    publication: {
      profile: "connected",
      theme: "article",
      offlineBasemap: {
        mode: "neutral",
      },
    },
    artworkScenes: [],
    dataAssets: [],
    sources: [
      {
        id: "stork-track",
        kind: "trajectory",
        label: "Ursula — recorded GPS track",
        locator: "assets/stork-track.json",
        delivery: "included",
        sizeBytes: null,
        attribution:
          "Bontekoe ID, Flack A, Fiedler W (2023); Movebank Data Repository; CC0 1.0",
        provenance: {
          publisher:
            "Bontekoe ID, Flack A, Fiedler W (2023); Movebank Data Repository",
          sourceUrl: "https://doi.org/10.5441/001/1.271",
          licenseName: "CC0 1.0",
          licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
          accessedAt: "2026-12-12",
          temporalCoverage: {
            start: "2020-08-10T09:15:47Z",
            end: "2021-10-11T20:00:08Z",
          },
          transformations: [
            "Select tag 8048, visible=true and finite in-range coordinates.",
            "Sort and deduplicate identical timestamp/longitude/latitude tuples.",
            "Retain every tenth fix plus final fix; retain original coordinates and UTC timestamps in seconds. No smoothing or speed encoding.",
          ],
        },
        trailLength: 37152000,
        presentation: {
          color: "#cf3f02",
          legendVisible: false,
        },
      },
    ],
    chapters: [
      {
        id: "storks-year-01",
        type: "prose",
        title: "One bird, one year",
        narrative:
          "**Ursula (tag 8048)** is a white stork from southwest Germany. The repository records a care-centre stay after an early-flight accident and release on **17 August 2020**.\n\nThis edition retains every tenth visible, valid GPS fix plus the final fix: 53,420 positions from 10 August 2020 to 11 October 2021. Original coordinates and times are retained. The line connects recorded positions; it is not a measurement of the exact path between fixes. Color is decorative and does not encode speed. Use the map’s time control to explore the record.",
      },
      {
        id: "storks-year-02",
        type: "scrolly",
        title: "Leaving the nest",
        narrative:
          "The record begins near the Rhine valley. Explore local movements and the departure southwest using the time control. The tag’s positions describe this individual; they are not representative of every stork.",
        sourceId: "stork-track",
        temporalPosition: 1,
        camera: {
          center: [6.0, 46.5],
          zoom: 5.5,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          "stork-track": {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "storks-year-03",
        type: "scrolly",
        title: "The long way south",
        narrative:
          "Follow the recorded track across France and Iberia toward the Strait of Gibraltar. Lines between observations are interpolated connections, not continuous measurements of flight.",
        sourceId: "stork-track",
        temporalPosition: 1,
        camera: {
          center: [-3.0, 39.5],
          zoom: 4.5,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          "stork-track": {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "storks-year-04",
        type: "scrolly",
        title: "Wintering grounds",
        narrative:
          "Explore the North African part of the track. Move the time control to inspect dated positions; the camera stop itself does not select a season.",
        sourceId: "stork-track",
        temporalPosition: 1,
        camera: {
          center: [-7.5, 33.5],
          zoom: 5.5,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        overlayPosition: "left",
        layerOverrides: {
          "stork-track": {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "storks-year-05",
        type: "map",
        title: "The whole journey",
        narrative:
          "Use Play, Pause and the time control to explore the bundled track. The full trail remains available for context. Gaps between fixes are not evidence of a straight flight path.",
        sourceId: "stork-track",
        temporalPosition: 1,
        camera: {
          center: [-0.5, 40.6],
          zoom: 4.0,
          bearing: 0.0,
          pitch: 0.0,
        },
        transition: "fly-to",
        overlaySourceIds: [],
        layerOverrides: {
          "stork-track": {
            presentation: {
              opacity: 0.85,
            },
          },
        },
      },
      {
        id: "storks-year-06",
        type: "prose",
        title: "Track your own",
        narrative:
          "Data: Bontekoe ID, Flack A, Fiedler W (2023), [Movebank Data Repository](https://doi.org/10.5441/001/1.271), CC0 1.0. Individual: Ursula A9V57 (eobs 8048).\n\nThe source publication studies migration timing; this single-animal example is not a reproduction of its analysis. Add your own GPX data through Earth Stories’ data preparation tools.",
      },
    ],
  },
].map((story) => storyProjectV4Schema.parse(story));
