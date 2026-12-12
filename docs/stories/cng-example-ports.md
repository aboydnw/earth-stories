# CNG example story ports

This catalog expansion accounts for every entry in CNG Sandbox's `ALL_STORIES`
at revision `fd4845ce656f09fc8063ae0c418201ec35ac2383`. The original
`ingestion/src/services/example_stories.py` narrative and camera definitions
are adapted under the MIT license, retained in
`apps/local-service/licenses/cng-examples-LICENSE`. Earth Stories does not import
Sandbox packages or use its APIs, database, deployment, or hosted artifacts.

| Original                                        | Earth Stories example | Treatment                                                                              |
| ----------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------- |
| A tour of the ocean floor                       | `ocean-floor`         | Nine chapters, GEBCO 2024 direct COG at its current host                               |
| Cities from space                               | `cities-from-space`   | Six chapters, public VIDA building PMTiles; independent UNDP boundary overlays         |
| A warming ocean, a shrinking forest             | `ocean-and-forest`    | Eight chapters; pinned MUR observation and corrected carbon attribution/units          |
| Anatomy of the Lahaina burn scar                | `lahaina`             | Six chapters; three direct Maxar visual COG tiles covering the town and adjacent coast |
| Antakya from above: a city after the earthquake | `antakya`             | Existing adapted example retained                                                      |
| Earth's high places                             | `high-places`         | Eight chapters; existing globe/terrain/buildings and flyover renderer                  |
| Anatomy of a point cloud                        | `point-cloud`         | Existing adapted example retained, including its chart and image                       |
| Watching it rain from orbit                     | `rain-from-orbit`     | Six chapters; three explicitly dated IMERG observations                                |
| A stork's year                                  | `storks-year`         | Six chapters; bundled, reproducibly extracted Movebank GPS track                       |

## Implementation and compatibility

The seven additions are ordinary `StoryProject` templates in `portedExamples.ts`,
using the existing template materialization and single preview/publication viewer.
No schema or renderer extension is required. Stable example IDs prevent repeated
catalog selection from making duplicate projects. Previously materialized projects
are not replaced. All use the Article reader and connected publication profile.

Globe introductions are separate interactive map chapters rather than sharing a
guided map with planar rasters. This avoids changing projection while an earlier
scene’s basemap style is still loading, which failed in browser verification.
The remaining guided stops and flyover are retained.

Basemap-only maps use a bundled empty GeoJSON FeatureCollection. It contains no
invented observations and allows existing globe/terrain controls to operate.
OpenFreeMap supplies the basemap; terrain and building resources remain governed
by the existing publication dependency policy. Every story is correctly labeled
network-required even when its principal dataset (the stork track) is included.

## Reviewed data and deliberate differences

Public metadata and range responses were inspected on 2026-12-12 UTC. These are
observations at port time, not a freshness or future availability guarantee.

- **GEBCO:** the old `alexgleith/gebco-2024` location is unavailable. The
  [publisher's replacement catalog](https://source.coop/ausantarctic/gebco/README.md)
  provides the same 2024 grid at `ausantarctic/gebco/GEBCO_2024.tif`. Preserve the
  year; do not silently substitute the newest release. Removed the original
  unsupported numerical pressure comparison.
- **Buildings:** direct PMTiles metadata identifies
  `goog_msft_osm_building_footprints` as its layer (zooms 0–15). Attribution and
  ODbL 1.0 come from the [dataset README](https://data.source.coop/vida/google-microsoft-osm-open-buildings/README.md).
  The archive is large and remains connected; no full archive is bundled.
- **Ocean temperature:** one 25 August 2023 MUR daily analysis, not a temporal
  mosaic. Its STAC band metadata gives scale 0.001, offset 25 °C. The raw
  integer display range −27000 to 10000 therefore represents −2 to 35 °C.
  Use the existing coolwarm ramp instead of unsupported upstream turbo.
  This single snapshot cannot establish a warming trend.
- **Carbon:** the [actual dataset README](https://data.source.coop/vizzuality/lg-land-carbon-data/README.md)
  credits Vizzuality's LandGriffon work by Gassert et al., CC BY 4.0. The selected
  layer is deforestation carbon over 2002–2022 in **tC/ha**, not WRI annual
  emissions. The display saturates at 200 tC/ha. Narrative and attribution are
  corrected; causal claims based only on juxtaposing the two datasets are avoided.
- **Lahaina:** connected visual tiles from acquisition `10300100EB15FF00`,
  12 August 2023, covering the town and northern/southern surroundings. Each
  source records its STAC item, footprint, date, UTM zone 4 projection and
  **CC BY-NC 4.0** restriction. These are three tiles, not the upstream mosaic
  or an inferred damage classification. Outside coverage the reader shows only
  its basemap.
- **High places:** original cameras, terrain exaggeration and Everest keyframes
  are retained. Sandbox-specific “Ask this map” onboarding is removed. Geographic
  detail is provided by the existing reader's terrain/building resources.
- **Rain:** actual time coordinate values checked from the Zarr v3 `time/c/5`
  chunk: indices 309320, 309415, 309510 correspond to 2017-08-23 04:00,
  2017-08-25 03:30, and 2017-08-27 03:00 UTC. These are not consecutive half
  hours. The second stop precedes landfall and is renamed accordingly. The
  slider contains three frames; values are rates, not accumulated rainfall.
- **Stork:** public [Movebank record](https://doi.org/10.5441/001/1.271), CC0 1.0.
  The original GPS archive and reference table identify Ursula/tag 8048 and
  the care-centre release date. `scripts/prepare-stork-example.py` extracts
  valid visible fixes, sorts/deduplicates them, and keeps every tenth fix plus
  the final fix. The bundled provenance file records counts, time extent and
  original/output SHA-256 hashes. Coordinates and UTC seconds are retained;
  lines interpolate gaps. The existing reader does not encode speed in color,
  so the original speed-color claims are removed. The full track is visible initially; Play and the time control explore its history.
  Camera stops are geographic;
  readers use the explicit time control rather than an implied season mapping.

No data license is inferred from a software license. When a specific data license
was not recorded, the provenance field stays empty and existing preflight remains
authoritative. Connected examples do not claim verified offline delivery.

## Verification

Catalog tests must validate and compile every new story, exercise template asset
copying, verify stable IDs and sources, assert the pinned dates/projections and
actual track integrity, and ensure no runtime URL points at Sandbox infrastructure.
Live-data checks are separate from the deterministic test suite; public host
availability must not make ordinary unit tests nondeterministic.
