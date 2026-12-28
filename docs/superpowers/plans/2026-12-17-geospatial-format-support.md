# Geospatial Format Support Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan inline, task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make supported local geospatial files and cloud data discoverable through one Data workflow, preserving originals and producing reliable preview and published maps.

**Architecture:** Separate input inspection and preparation from map representations. Local files become managed originals plus validated display assets; remote optimized data stays connected and is read selectively. Reuse the local conversion service and the single shared viewer, with configuration only when an input actually requires a choice.

**Tech Stack:** TypeScript/Zod, React and shared Earth Stories UI, Python/GDAL/rasterio/rio-cogeo, xarray, PDAL, existing MapLibre/deck.gl integrations, zarrita and deck.gl-zarr.

## Global constraints

- Status: **implementation on PR #63**, authorized by the user December 17, 2026. Format acquisition and connection support is implemented; target-platform release certification and the exhaustive performance/negative-case matrix remain open. See the implementation record below.
- Evidence baseline: Earth Stories `4634a3d` on `codex/raster-preparation`; CNG Sandbox local checkout `fd4845c`. PR #63 is a baseline dependency, not assumed merged.
- Keep Earth Stories independent of CNG Sandbox: no upstream runtime, API, package, deployment, submodule, or checkout dependency. Retain license and provenance notices for copied code.
- Keep editable `StoryProject` and compiled `PublicationManifest` separate. Update shared schemas, migration/compatibility coverage, compiler, and viewer together when a contract changes.
- `packages/viewer/` is the single interactive renderer for preview and publication.
- Originals are immutable, downloadable attachments, never offered as an unsupported raw map. Deletion remains blocked until all story references are removed.
- Use Node.js 22+ and the repository-pinned Yarn version. Preserve unrelated working-tree files.
- Reuse shared ActionButton/IconButton, forms, disclosure and TaskProgress contracts; read `docs/design/actions.md` before UI implementation.
- Desktop imports must not require users to install system packages. Additional bundled tools are application distribution work, not a hidden download during import. Do not claim no-download support until the required runtime passes each target-platform gate.
- Retain loopback binding, path containment, server-owned filesystem access, locks, atomic promotion, cancellation and failure recovery. Credentials never enter published manifests.

## 1. Product decision: upload and connection are different acquisition paths

“Upload” currently means copying a file into this local application's managed library, not sending it to hosted storage. It still costs local disk space, I/O and conversion time.

The same renderer can consume a local COG or remote COG through different URLs. That does **not** make acquisition free: copying a Zarr hierarchy, holding original plus output plus scratch files, or preparing a large point cloud needs separate lifecycle and resource handling.

Do not infer that most authors' datasets are cloud-hosted from a format name. We have no usage evidence establishing that. The recommendations below are based on storage layout and access requirements, not a measured market split.

| Input family                | Local acquisition                                              | Connected acquisition                                                   | Map representation / priority                                                     |
| --------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| CSV / TSV                   | Add: coordinates or WKT; retain table-only use                 | No live arbitrary CSV map URL in this phase                             | PMTiles for mapped data; existing CSV chart path retained. First wave             |
| GeoPackage                  | Add: choose a vector layer or raster table                     | No direct remote SQLite viewer                                          | Vector → PMTiles; supported raster table → COG. First wave                        |
| KML / KMZ                   | Add: supported vector features, explicit limitations           | Do not follow NetworkLinks as a connection mechanism                    | PMTiles. Second wave                                                              |
| FlatGeobuf                  | Add: convert local feature collection                          | Defer native remote FGB rendering; use hosted PMTiles/GeoParquet        | PMTiles. Second wave                                                              |
| GPX                         | Add: tracks, routes and waypoints                              | Retain existing prepared trajectory connections                         | Timed trajectory plus static vector fallback. Second wave                         |
| GeoJSON                     | Keep small-file import; prepare larger files                   | Keep existing supported connection behavior; large data should be tiled | GeoJSON or PMTiles by measured policy. First wave                                 |
| NetCDF                      | Add to Data using existing slice preparation                   | Prefer provider Zarr/COG; no general raw NetCDF browser reader          | Selected regular 2D slice → COG. Third wave                                       |
| HDF5                        | Add to Data with group/dataset inspection                      | Prefer provider Zarr/COG; no general raw HDF5 browser reader            | Selected georeferenced regular 2D slice → COG. Third wave                         |
| LAS / LAZ                   | Add bounded local conversion; detect COPC first                | Prefer COPC URL for hosted large collections                            | COPC; reuse valid local COPC. Third wave                                          |
| Zarr                        | **Defer whole-store/folder/ZIP ingestion**                     | **Prioritize supported HTTP(S) Zarr connections**                       | Existing native Zarr viewer; improve inspection/selection/performance. First wave |
| GeoTIFF / zipped shapefile  | Retain PR #63 automatic preparation                            | COG/PMTiles remain directly connectable                                 | COG/PMTiles; regression coverage in every shared-flow change                      |
| PMTiles / GeoParquet / COPC | Accept validated map-ready files; avoid unnecessary conversion | Retain/improve direct optimized connections                             | Existing viewers, with range/access checks                                        |

**Recommended deferrals:** whole-Zarr ingestion and bulk NetCDF/HDF5/point-cloud archive conversion. They are not worth adding to the first implementation: their directory/catalog/resource scope is substantially larger than a single-file importer. This is not a rejection of local Zarr forever. A later explicit “connect local folder” feature would need containment, moved-folder recovery, download/export semantics and publication policy. Do not disguise it as ordinary `.zip` support.

Native remote FlatGeobuf rendering is also deferred: local `.fgb` import can reuse PMTiles delivery without adding a new renderer/source contract. Remote raw-file import, if added later, must be an explicit bounded download, not presented as a live connection.

## 2. Source evidence and CNG reuse

Read these sources before each relevant implementation:

- Earth Stories: `docs/data-preparation.md`, `docs/adr/0001-conversion-runtime.md`, `docs/local-projects.md`, `docs/publication.md`, `docs/release/desktop-release-readiness.md`.
- Current Data picker: `apps/editor/src/DatasetImport.tsx`; current workspace lifecycle: `packages/project-store/src/workspaceData.ts`; existing story-only preparation: `apps/editor/src/RawDataAssets.tsx` and conversion handlers in `apps/editor/src/App.tsx`.
- Existing connection inspection: `packages/publisher/src/discover.ts`; workspace source defaults: `apps/editor/src/workspaceData.ts`. Current Zarr defaults select the first discovered variable and a synthetic first-index choice; this is not sufficient variable/time authoring.
- CNG reference files, relative to its checkout: `frontend/src/components/FileUploader.tsx`, `ColumnPicker.tsx`, `VariablePicker.tsx`, `TemporalRangePicker.tsx`, `ZarrConnectionFields.tsx`, `ZarrGeoZarrAttrsFields.tsx`; `frontend/src/hooks/useConversionJob.ts`; `ingestion/src/routes/upload.py`, `services/scanner.py`, `services/pipeline.py`, `models/__init__.py`.
- CNG's scan/choose/resume contract is useful for tabular coordinates and scientific variables. Adapt interactions and validation semantics, not its hosted job database, SSE service, storage, or Chakra styling wholesale.
- CNG's upload registry covers CSV/TSV, GPX, NetCDF/HDF5 and LAS/LAZ. GeoPackage, KML/KMZ and FlatGeobuf are additions beyond that registry.
- CNG picker and backend disagree on some suffixes (for example `.nc4`). Use one tested format registry in Earth Stories rather than copying those lists independently.

Primary references checked December 17, 2026:

- [Zarr storage guide](https://zarr.readthedocs.io/en/main/user-guide/storage/): Zarr can use local directories, remote stores or ZIP containers. Being Zarr does not mean exclusively cloud-hosted; a single-file importer does not implement all these store interfaces.
- [COPC specification](https://copc.io/): COPC is organized LAZ with spatial hierarchy suitable for selective reads, unlike arbitrary LAS/LAZ.
- [xarray I/O](https://docs.xarray.dev/en/stable/user-guide/io.html): backend selection and format conventions matter; an HDF5 container is not automatically a compatible geospatial array.
- [GDAL GeoPackage](https://gdal.org/en/stable/drivers/vector/gpkg.html), [GeoPackage rasters](https://gdal.org/en/stable/drivers/raster/gpkg.html), [LIBKML](https://gdal.org/en/stable/drivers/vector/libkml.html), [FlatGeobuf](https://gdal.org/en/stable/drivers/vector/flatgeobuf.html). Driver documentation establishes possible capabilities, not their presence in our shipped build. LIBKML is an additional build dependency and KML semantics do not all map to ordinary features.

## 3. Shared foundation — deliver with CSV/TSV, not as a standalone framework

**Modify:** `packages/story-schema/src/conversion.ts`, `conversion/schema/conversion-v1.schema.json`, `conversion/worker/models.py`, `packages/project-store/src/workspaceData.ts`, `apps/local-service/src/conversion-jobs.ts`, `apps/local-service/src/conversion-runtime.ts`, `apps/local-service/src/server.ts`, `apps/editor/src/api.ts`, `apps/editor/src/DataWorkspace.tsx`, `apps/editor/src/DatasetImport.tsx`, `apps/editor/src/WorkspaceRasterPreparation.tsx`.

**Create:** `packages/story-schema/src/datasetImport.ts`, `apps/editor/src/DatasetConfiguration.tsx`, `apps/editor/src/DatasetConfiguration.stories.tsx`, `conversion/worker/vector.py`. Export shared schemas through `packages/story-schema/src/index.ts`.

Separate pending import metadata from ready `ProjectSource` records; do not extend the current ZIP-as-pending-PMTiles placeholder to every format. Introduce a versioned library import record containing original file metadata, detected format, inspection result, selected options, status and eventual ready source ID. Preserve existing library records and IDs with compatibility reads. Imports waiting for configuration must survive service restart without silently accepting guessed options.

Proposed typed configuration (implement as strict Zod discriminated unions and mirror in worker validation):

```ts
type DatasetImportOptions =
  | {
      kind: "table";
      geometry:
        | { mode: "xy"; xColumn: string; yColumn: string; crs: string }
        | { mode: "wkt"; column: string; crs: string };
    }
  | { kind: "vector"; layer: string; crsOverride?: string }
  | { kind: "raster-table"; table: string }
  | { kind: "gpx"; mode: "static" | "timed" }
  | {
      kind: "array";
      group: string;
      variable: string;
      indices: Record<string, number>;
    }
  | { kind: "pointcloud"; crsOverride?: string };
```

Keep remote Zarr configuration in the existing Zarr source contract, not this local conversion union. Expose any required layer/variable IDs from inspection; never accept arbitrary GDAL driver strings, SQL or local paths from the browser.

- [ ] Add regression tests in existing workspace store/service/editor test files for upload → inspect → needs-configuration → prepare → verify → ready. Test cancel/retry, restart while awaiting input, invalid/stale selections, active deletion, referenced deletion and exact original downloads.
- [ ] Run the focused tests before implementation; confirm new assertions fail while existing TIFF/ZIP tests pass.
- [ ] Add the persisted record and configure endpoint to the existing `/api/data-library` route family. Ready sources alone can attach to stories; downloads/deletion work for pending records too. Existing TIFF/ZIP consumers remain compatible.
- [ ] Add a single suffix/signature registry. Validate content after upload, not extension alone; build picker text/accept values from the registry. Explicitly recognize `.nc4`, `.netcdf`, `.tsv`, `.copc.laz` and `.geoparquet` aliases where supported.
- [ ] Generalize preparation UI names and stage labels; share selectors with story-data preparation rather than maintaining two option contracts. Show only relevant choices and report actual stages, not synthetic percentages.
- [ ] Use a conservative vector display policy: small existing GeoJSON stays direct; new raw vector formats produce PMTiles. Preserve full-resolution originals. PMTiles geometry is a display representation, not an exact analytical replacement; document quantization/generalization and attribute limitations.
- [ ] Add per-operation disk/memory estimates and cancellation before expensive work. Stream file copies; never accumulate an entire upload in browser memory. Unknown estimates remain unknown, not zero. Enforce service-configured limits on actual bytes, dimensions, expansion and scratch usage; expose the applicable limit in errors.
- [ ] Run focused tests and Storybook fixtures, verify the actual browser path, and commit foundation with the first working CSV importer.

Use the existing worker result/events for progress. If event shape changes, regenerate the Python contract from the shared schema using the repository's generation workflow and test old protocol payload compatibility; do not edit generated models independently.

## 4. CSV / TSV plan

**Acquisition:** local import. Coordinate tables and WKT geometry are useful local inputs; table-only files remain useful for charts and must not be rejected just because they have no map coordinates.

**Modify/create:** shared foundation files; `conversion/worker/worker.py` inspection dispatch; new `conversion/worker/tabular.py`, `conversion/tests/test_tabular.py`, `apps/editor/src/DatasetColumnFields.tsx` and `.test.tsx`; existing chart CSV schemas remain compatible.

- [ ] Write native fixtures for UTF-8/BOM, comma/tab delimiters, quoted separators, projected X/Y, WKT points/lines/polygons, blank cells, duplicate headers, invalid numbers and large integer/string identifiers. Test first: identical X/Y columns, unknown columns, malformed WKT and invalid CRS must fail without a ready source.
- [ ] Inspect a bounded sample for preview and suggestions; avoid the current full CSV row-count scan merely to open the chooser. Distinguish estimated/unknown counts from exact counts. Always let the author correct suggested fields; do not assume generic `x/y` are longitude/latitude.
- [ ] Adapt CNG ColumnPicker with XY/WKT selection and explicit source CRS. Default EPSG:4326 only as a visible editable choice for recognized longitude/latitude columns. Offer table-only import for nonspatial data; TSV table-only use converts a derivative to CSV while retaining the TSV original.
- [ ] Normalize selected geometry in the native worker and reproject for PMTiles. Use GDAL from the bundle where supported; avoid a DuckDB/Arrow setup solely for this path. Fail on invalid nonempty geometry rows with row counts/examples; do not silently discard records. Blank geometry handling must be explicit before continuing.
- [ ] Validate output bounds, representative properties/identifiers, feature visibility and conversion diagnostics. Large identifiers that cannot remain exact numeric properties must be preserved as strings with an explicit diagnostic.
- [ ] Run `yarn vitest run apps/editor/src/DatasetColumnFields.test.tsx apps/local-service/src/server.test.ts packages/project-store/src/workspaceData.test.ts --exclude '**/.worktrees/**'` and native tabular tests; exercise table-only chart and mapped PMTiles preview/publication. Commit `feat: import coordinate tables in the data library`.

**Acceptance:** a TSV with projected coordinates and a CSV with WKT both map correctly without system-package setup; table-only input still works; source bytes download unchanged.

## 5. GeoPackage plan

**Acquisition:** local import; do not build a browser SQLite/GeoPackage viewer or promise direct remote access. Treat vector layers and raster tables as separate selectable contents.

**Modify/create:** `conversion/worker/vector.py`; new `conversion/worker/geopackage.py`, `conversion/tests/test_geopackage.py`, `apps/editor/src/DatasetLayerFields.tsx` and `.test.tsx`; shared inspection/configuration contracts and store.

- [ ] Generate fixtures with two differently projected vector layers, an empty layer, an attribute-only table, one raster table and mixed raster/vector contents. Test selecting a named layer/table rather than silently using the first.
- [ ] Inspect read-only using bundled GDAL; list geometry type, CRS, approximate counts and raster dimensions. Mark unsupported/attribute-only entries explicitly. Bound metadata traversal and do not open writable connections or execute user-supplied SQL.
- [ ] Add single-layer/table selection using returned inspection IDs. Auto-select only when exactly one supported item exists. A first import creates one map dataset; “Import another layer” creates a separate dataset referencing the managed original rather than silently importing every table.
- [ ] Introduce shared-original ownership/reference counting before reusing originals between datasets. A sibling dataset or story must prevent cleanup of the original it still needs; deleting one layer must not break another. Alternatively ship single-selection import first and defer the reuse action until this ownership test passes.
- [ ] Convert selected vector → PMTiles or selected supported raster table → validated COG. For missing CRS require an explicit override; record it in provenance. Record any curved-geometry linearization. Refuse unsupported table encodings with a specific explanation.
- [ ] Run native tests plus `yarn vitest run apps/editor/src/DatasetLayerFields.test.tsx packages/project-store/src/workspaceData.test.ts --exclude '**/.worktrees/**'`; browser-check both representations through publication. Commit vector-layer support and raster-table support as separately reviewable increments.

**Acceptance:** selected content and CRS match the map, original `.gpkg` is unchanged, and mixed-content files cannot silently produce the wrong layer.

## 6. KML / KMZ plan

**Acquisition:** local vector-feature import. This is not a Google Earth scene or NetworkLink runtime.

**Modify/create:** new `conversion/worker/kml.py`, `conversion/tests/test_kml.py`; reuse layer chooser and vector output validator; extend desktop driver verification if a bundled driver is required.

- [ ] Add fixtures for points/lines/polygons, folders, ExtendedData, local KMZ members, multiple documents, styles, GroundOverlay, NetworkLink, `gx:Track` and unsafe archive paths. Test no network access during inspection or conversion.
- [ ] Verify KML/LIBKML availability in each bundled target. Prefer the existing KML reader plus safe virtual archive access when sufficient. If richer parsing requires LIBKML, bundle and license it before advertising that capability; never instruct authors to install it.
- [ ] Inspect supported feature layers and unsupported constructs. Let authors select a layer; show a concrete loss summary before proceeding when styles, overlays, models, altitude modes or timed tracks are not represented. Block files containing only unsupported content.
- [ ] Convert supported vector content to PMTiles; retain names, description text and ExtendedData. Treat descriptions as untrusted text, not executable HTML. Do not fetch external icons, documents, schemas or network links. Reuse ZIP limits/path protections and preserve the exact KMZ.
- [ ] Run native fixture tests, layer-picker tests, bundled driver checks and offline browser publication with an attempted NetworkLink. Commit `feat: import KML and KMZ vector features`.

**Acceptance:** ordinary placemarks map; unsupported scene semantics are disclosed; import cannot silently fetch external content or drop an entire unsupported-only dataset into an empty map.

## 7. FlatGeobuf plan

**Acquisition:** local `.fgb` import in this scope. Native connected FlatGeobuf is a separate optional renderer project, not required to support this input.

**Modify/create:** suffix registry and `conversion/worker/vector.py`; new `conversion/tests/test_flatgeobuf.py`; shared progress/error fixtures.

- [ ] Generate fixtures with and without spatial indexes, projected CRS, multipart geometry, empty data, corrupt headers and representative typed properties. Confirm pending files cannot be rendered as PMTiles before conversion.
- [ ] Inspect with GDAL, validate CRS and convert → PMTiles using the shared vector profile. Preserve original FGB for exact feature downloads; do not claim tiling preserves exact coordinates.
- [ ] Validate representative attribute types and bounds and test cancellation/failed conversion. No new browser library is required for this acquisition path.
- [ ] Run native fixtures and workspace upload tests; browser-check original download, preview and publication. Commit `feat: import FlatGeobuf datasets`.

**Acceptance:** indexed and unindexed FGB inputs work without users knowing their encoding, while a remote FGB URL is not falsely advertised as an already supported live source.

## 8. GPX plan

**Acquisition:** local GPS files; keep prepared trajectory connections. Support static geography even without timestamps.

**Modify/create:** move GPX-specific preparation out of `conversion/worker/worker.py` into `conversion/worker/gpx.py`; add `conversion/tests/test_gpx.py`; extend `DatasetConfiguration.tsx`; inspect `packages/viewer/src/TrajectoryOverlay.tsx`, `packages/story-schema/src/project.ts` and `publication.ts` for time/elevation compatibility before changing the sidecar.

The current worker invents sequential timestamps for missing times and emits XY only. Do not carry those behaviors into a claim that observed timing/elevation are preserved.

- [ ] Write fixtures for timed multi-segment tracks, untimed tracks, routes, waypoints, elevations, repeated/out-of-order timestamps and mixed missing timestamps. Preserve segment boundaries and explicit track IDs, including numeric zero.
- [ ] Inspect GPX contents and offer static map or timed track where valid. Never fabricate observed timestamps; default untimed/inconsistent tracks to static geometry with an explanation. Preserve all original values in the original file and elevation in prepared attributes/sidecar when its contract supports it.
- [ ] Convert static tracks/routes/waypoints to a PMTiles representation with content-type properties. Produce the existing trajectory sidecar only for valid timed tracks; allow a static alternative for mixed content rather than silently dropping waypoints/routes.
- [ ] If elevation or timing metadata requires a sidecar/schema extension, version it and cover old sidecars, compiler output and both viewer hosts. Match actual time units to the existing playback controls.
- [ ] Run native tests, trajectory viewer/schema/compiler tests and browser static/timed publication checks. Commit `feat: import GPX tracks routes and waypoints`.

**Acceptance:** untimed GPX works as a map, timed tracks animate correctly, and no invented time/elevation claims appear in provenance.

## 9. Large GeoJSON plan

**Acquisition:** retain local GeoJSON; add automatic optimization when direct loading is too expensive. Do not force every tiny GeoJSON through conversion.

**Modify/create:** registry/preparation policy and shared vector worker; new `conversion/tests/test_geojson.py`; extend existing `DataWorkspace.test.tsx` and workspace store tests.

- [ ] Measure direct-map startup, peak browser memory and interactions on deterministic small, many-point and complex-polygon fixtures. Use these results to set and document the automatic preparation threshold in one shared policy, not a guessed universal file-size promise.
- [ ] Initially use file size as a cheap trigger for inspection; include geometry complexity when available without a second full parse. Large-file inspection/conversion stays in the worker; do not call browser `JSON.parse` on the whole file merely to decide it is large.
- [ ] Keep small valid GeoJSON direct; prepare larger collections to PMTiles. Preserve properties needed by styling/filtering and stable feature identifiers where supported. Report invalid geometries or repairs explicitly; do not silently make-valid and claim exact preservation.
- [ ] Test both policy branches, original byte preservation, property styling, filtered maps and publication. Add real resource measurements to the PR and commit `perf: prepare large GeoJSON for tiled display`.

**Acceptance:** large fixture avoids full-original browser loading; small-file workflow stays quick; maps and published filters behave consistently.

## 10. NetCDF plan

**Acquisition:** bounded local single-file import remains useful. For large hosted collections recommend a provider's Zarr or COG endpoint. A raw `.nc` URL is not itself a promise of efficient browser access; arbitrary OPeNDAP/Kerchunk adapters are outside this phase.

**Modify/create:** new `conversion/worker/multidim.py` extracted from existing worker functions, `conversion/tests/test_netcdf.py`, `apps/editor/src/DatasetVariableFields.tsx` and `.test.tsx`; registry covers `.nc`, `.nc4`, `.netcdf`.

- [ ] Generate regular lat/lon and projected-grid fixtures with time/level axes, descending coordinates, fill values, scale/offset, categorical values, missing CRS and a curvilinear-grid negative case.
- [ ] Inspect metadata lazily; present variable, units, dimensions and available indices. Select all nonspatial indices before reading sample arrays; show selected slice dimensions and estimated decoded memory.
- [ ] Adapt CNG variable/time controls for **one selected slice**. Preserve actual time/calendar labels; do not silently interpret nonstandard calendars as ordinary Gregorian timestamps. Multi-frame animation export is not this conversion task.
- [ ] Convert only supported georeferenced regular 2D slices to COG. Verify coordinate spacing/orientation/CRS; reject curvilinear, unstructured or swath grids with an explicit compatibility reason. No guessed EPSG:4326 or affine transform for arbitrary arrays.
- [ ] Preserve physical values, units, nodata and provenance for scaling and selected indices. Validate output grid and decoded values against the chosen slice; categorical overviews use nearest-neighbor. Keep the entire original file downloadable.
- [ ] Make multidimensional dependencies available through the application distribution work below before releasing the upload flow. Run native fixtures, variable-picker tests and COG preview/publication. Commit `feat: import selected NetCDF raster slices`.

**Acceptance:** importing one time/level slice does not materialize the whole cube; unsupported grids fail clearly and selected physical values survive conversion.

## 11. HDF5 plan

**Acquisition:** local bounded files, separate from NetCDF even though NetCDF4 can use HDF5 storage. Generic HDF5 lacks a guaranteed geographic interpretation. Prefer hosted derived COG/Zarr for very large satellite archives.

**Modify/create:** shared multidimensional worker/fields; new `conversion/worker/hdf5.py`, `conversion/tests/test_hdf5.py`; native runtime driver/backend checks.

- [ ] Write fixtures for nested groups, same dataset names in different groups, regular georeferenced arrays, non-geographic arrays, dimension-scale metadata, fill/scale attributes, external links and unsupported swaths.
- [ ] Enumerate bounded group/dataset metadata and persist the full group path. Avoid assuming `xarray.open_dataset` on the root discovers every HDF5 dataset. Verify the chosen backend handles each supported convention before listing it as compatible.
- [ ] Reuse variable/index UI but display compatibility per dataset. Do not follow external filesystem links outside the imported asset. Block geographic conversion when coordinates/CRS are missing; preserve the original and explain what metadata is required.
- [ ] Convert compatible regular slices through the same COG validation path. Explicitly defer sensor-specific swath geolocation/orthorectification, HDF4 and arbitrary HDF-EOS conventions rather than relabeling them as generic HDF5 support.
- [ ] Run nested-group and negative fixtures, browser selection/preservation checks and target-runtime checks. Commit `feat: import supported HDF5 raster datasets`.

**Acceptance:** identical dataset names in different groups cannot select the wrong data; unsupported/non-geographic HDF5 is never positioned on a guessed map grid.

## 12. LAS / LAZ / COPC plan

**Acquisition:** support local subsets and already optimized local COPC. Prefer a COPC connection for large hosted point clouds. Do not add automatic whole-survey downloads, mosaicking or EPT conversion in this phase.

**Modify/create:** `conversion/worker/worker.py` point-cloud dispatch; new `conversion/worker/pointcloud.py`, `conversion/tests/test_pointcloud.py`; workspace registry/store; `packages/publisher/src/discover.ts`; `packages/viewer/src/CopcOverlay.tsx` and `.test.tsx` for performance/error regression coverage.

- [ ] Generate small LAS, ordinary LAZ and true COPC fixtures, including a misleading `.copc.laz` name, missing CRS, extra dimensions, colors, classifications and unsupported waveform data.
- [ ] Detect COPC from its header/VLR structure, not suffix alone. Validate and copy suitable COPC unchanged; no PDAL conversion/download should be required solely to retain an already valid map-ready file.
- [ ] Inspect ordinary LAS/LAZ with PDAL. Show point count, CRS, bounds, source attributes and working-space estimate; require an explicit CRS override if absent. Before launching conversion, check original/output/scratch requirements and provide cancellation.
- [ ] Convert to COPC with controlled PDAL options. Verify count, bounds, CRS, point values within encoding precision, classification/RGB and retained extra dimensions. Report any unsupported dimensions/records before proceeding; do not promise universal lossless LAS preservation. Original bytes remain authoritative.
- [ ] Exercise local and remote COPC with the existing dynamic renderer: bounded visible-node requests, cancellation on navigation, point budgets and resource disposal. Reject or explain servers lacking usable byte ranges; do not quietly full-download a multi-GB cloud.
- [ ] Bundle/test PDAL for the target application build before enabling no-setup local LAS/LAZ support. Run native tests, COPC viewer tests and a range-logging browser publication proof. Commit local COPC reuse separately from raw LAS/LAZ conversion.

**Acceptance:** valid COPC imports without conversion, raw LAS/LAZ produces a validated map, and hosted COPC renders by selective requests rather than full download.

## 13. Zarr connection plan

**Acquisition:** connection-first. Explicitly decline generic `.zarr` folder/ZIP upload in this phase; do not auto-convert a connected store into thousands of local COGs. Support is about compatible geographic arrays, not every Zarr store.

**Modify:** `packages/publisher/src/discover.ts` and `.test.ts`, `apps/editor/src/workspaceData.ts`, `DataWorkspace.tsx`, `SourceDetailsEditor.tsx`, `packages/viewer/src/zarrNode.ts`, `ZarrOverlay.tsx`, `packages/story-schema/src/project.ts`, `publication.ts`, `packages/publisher/src/compile.ts`.

**Create:** `apps/editor/src/ZarrConnectionConfiguration.tsx` and tests/Storybook fixtures. Reuse existing source selection fields; add only metadata needed for reproducible selection.

- [ ] Create tiny HTTP fixture stores for supported v2/v3 layouts, consolidated/nonconsolidated metadata, nested/direct array paths, time/level selections, projected GeoZarr metadata, missing geography, unsupported codecs and missing chunks. A server request log must show exactly which metadata/chunks were fetched.
- [ ] Inspect with explicit metadata/request/time budgets. If enumeration cannot discover a variable, allow an explicit array path instead of traversing the entire store. Report supported version/codec/georeferencing compatibility per variable; no blanket v3 or GeoZarr compatibility claim from dependency presence.
- [ ] Adapt CNG Zarr configuration: choose variable and all nonspatial indices, actual available time labels, color range and supported spatial metadata. Replace first-variable/`data` and synthetic first-time defaults with validated selections. Manual georeferencing requires explicit authored provenance.
- [ ] Keep requests tied to the visible extent and selected dimensions; cancel stale work and dispose textures. Distinguish request counts from bytes and enforce bounded caches. Statistics use a declared sample or authored range, not a full-store min/max scan. Oversized chunks and lack of overviews should produce an actionable performance diagnosis.
- [ ] Verify browser CORS, codec and chunk access, not just successful service metadata inspection. The public connection path uses HTTP(S); private credentials/object-store authentication remain a separate design and must not be copied into a static publication. Explain expiring signed URLs when detected.
- [ ] Compile exact variable/indices/time/georeferencing into the publication. Keep remote stores connected with explicit network dependencies; unbounded connected Zarr continues to block verified-offline output. A future bounded snapshot is a separate authored derivative, not a silent whole-store copy.
- [ ] Run discovery, Zarr node/overlay, schema and compiler tests plus browser request-log proofs for preview and publication. Commit connection UX separately from rendering/performance changes.

**Acceptance:** the same selected geographic array/time slice renders in preview and publication; unrelated variables/chunks are never bulk-downloaded; unsupported stores are explained without producing a blank “ready” map.

## 14. Runtime, performance and release work shared by the formats

**Modify as needed:** `pixi.toml`, `pixi.lock`, `apps/desktop/src/bundled-raster.ts`, `apps/desktop/scripts/prepare-resources.mjs`, `apps/desktop/scripts/stage-resources.mjs`, desktop resource notices and platform release guides. Keep runtime environment selection separate from semantic input capability, as PR #63 already does for zipped shapefiles.

- [ ] Record a target-platform driver/backend matrix: CSV, GPKG vector/raster, KML or LIBKML, FlatGeobuf, GPX, PMTiles, NetCDF/HDF5 backends and PDAL COPC reader/writer. Test real fixture operations, not version strings alone.
- [ ] Reuse bundled GDAL for vector preparation wherever it suffices. Extend application-owned bundles for multidimensional/point-cloud conversion only after measuring archive size, installed size, licenses and startup/extraction cost. Prefer installer/release packaging changes over per-import dependency prompts; do not silently enable missing tools.
- [ ] Treat final bundling layout as a measured packaging choice: shared native dependencies may reduce duplication, but adding all tools to one raster archive is not assumed safe. Keep optional environments working in development and show precise availability in diagnostics.
- [ ] Use generated disposable fixtures and representative consented samples. Record input size, prepared size, time to first useful map, peak worker/browser memory, scratch space, request bytes/counts and cancellation cleanup. Establish regression budgets from these measured baselines on named hardware; avoid universal second-based promises.
- [ ] Validate original hash, ready-state gating, invalid-file recovery, restart, deletion protection, narrow UI, keyboard/focus and reduced motion for each new workflow. Stable Storybook fixtures cover configuration, preparing, unsupported, error and ready states.
- [ ] Update `docs/data-preparation.md`, conversion ADR, README capability list, provenance notices and release readiness matrix as each phase ships. Clearly separate implemented input acceptance from target-platform verification and unsupported format variants.

## 15. Delivery sequence and verification gates

The user explicitly authorized implementing the format families together on PR #63. The original sequence below remains an organizational guide, not a requirement for separate PRs.

1. **Foundation + CSV/TSV + GeoJSON optimization.** One complete inspect/configure/prepare lifecycle, original retention and mapped/table-only branches.
2. **Zarr connections.** Can be reviewed independently of local conversion after configuration UI contracts are established; no dependency on a PDAL/multidimensional bundle.
3. **GeoPackage.** Single vector layer first; raster tables and shared-original multi-layer reuse follow with their ownership tests.
4. **FlatGeobuf, KML/KMZ and GPX.** Separate commits/PRs with the driver and semantics gates described above.
5. **NetCDF and HDF5.** Shared slice-selection UI, separate format-native fixtures and explicit unsupported grids.
6. **COPC local reuse, then LAS/LAZ conversion.** Preserve connection-first behavior for large hosted clouds and finish the point-cloud runtime gate.

All relevant tasks use this verification cycle:

```bash
# Run changed TS/React suites first; use the exact task paths above.
yarn typecheck
yarn vitest run --exclude '**/.worktrees/**'
yarn check:independence
yarn check:ui
yarn format:check
yarn build
yarn build:publication
yarn storybook:build
# Whenever compiler, delivery, service asset resolution or runtime changes:
yarn test:publishing:no-git
yarn test:offline-runtime
```

Run native tests inside the matching application-owned environment, with its GDAL/PDAL tools on PATH:

```bash
python -m unittest discover -s conversion/tests -v
```

Keep each native test module's dependency requirements explicit so raster-only runs do not falsely claim PDAL/HDF5 coverage. Package/resource/installed-app smoke tests and macOS/Windows target checks follow the desktop release guide when bundles or desktop interfaces change. An absent CI run is not a pass; record checks as passed, failed or not run with reasons. Existing unrelated formatting failures must be reported separately, never repaired incidentally.

For every format, completion requires: real bytes accepted → required configuration retained → verified representation ready → preview map → saved/reopened story → static publication map → unchanged original download → safe deletion behavior. Unit tests alone do not close that loop.

## 16. Scope review

- Covered every format proposed in the previous comparison: CSV/TSV, GPX, NetCDF, HDF5, LAS/LAZ, large GeoJSON, GeoPackage, KML/KMZ and FlatGeobuf; added the requested Zarr acquisition decision.
- Existing TIFF/shapefile, GeoParquet/PMTiles and COPC paths remain explicit compatibility requirements.
- No new raw NetCDF/HDF5/GeoPackage/KML browser renderer is needed for local import; their prepared assets use established viewer formats.
- Connection-first does not remove viewer work: Zarr and COPC compatibility, bounded reads, configuration and publication need verification.
- Explicit deferrals: whole-Zarr ingestion, bulk catalog conversion, direct remote FlatGeobuf rendering, raw NetCDF/HDF5 network readers, sensor-specific swath processing, private-cloud credential distribution, and full Google Earth scene semantics.
- No deployment or merge is authorized by this implementation.

## Implementation record — December 17, 2026

The shared `DatasetImport` record, configuration endpoint, atomic preparation and
Data dialog now implement all input families above. The native modules are
`tabular.py`, `vector.py`, `gpx.py`, `multidim.py`, `pointcloud.py` and
`import_formats.py`; closely related formats share modules rather than creating
one file per extension. Existing story-only tooling remains compatible; new
workspace imports use this common flow. No CNG runtime dependency was introduced.

- Implemented: CSV/TSV XY/WKT/table-only; one GeoPackage vector layer or raster
  table; KML/KMZ features; FlatGeobuf; static/timed GPX; large GeoJSON preparation;
  regular NetCDF/HDF5 slices with group selection; LAS/LAZ→COPC and unchanged COPC
  reuse; `.geoparquet` alias; original downloads and protected deletion.
- Implemented Zarr: bounded v2/v3 discovery, explicit variable/grid/slice/range,
  bounded coordinate labels retaining units/calendar, direct-array fallback,
  cancellation signals, concurrency/cache limits and oversized-chunk diagnosis.
  Connections retain exact authored configuration in publication.
- Desktop: separate pinned raster/multidim/pointcloud archives, platform guard,
  included-tool diagnostics and local extraction. Development fallback remains.
- Deliberate boundaries: one GPKG selection per import (no shared-original sibling
  action); whole-Zarr upload, bulk archives, swaths, private credential delivery,
  remote raw-file readers and Google Earth scene semantics remain deferred as
  specified above. A 3× original-size disk check is an initial estimate, not a
  continuous scratch-space quota. GPX originals retain all source metadata;
  trajectory output carries the observed path/timestamps.

Verification evidence uses generated disposable data, not author projects:

- Native fixtures cover coordinate/WKT conversion, invalid rows, GPKG vector and
  raster table names, FGB, untimed GPX rejection, KML NetworkLink rejection,
  regular selected slices/descending axes, nested HDF5 and external-link refusal,
  LAS→COPC and byte-identical reuse.
- Real bundled-worker and Chromium proof: CSV/TSV, GPKG vectors, FGB, KML/KMZ,
  static GPX, NetCDF, nested HDF5, LAS and 13 MB GeoJSON; original bytes verified.
  All eleven prepared datasets saved/reopened, exported and rendered in static
  publications with byte-range reads. Preview and narrow-library checks passed.
- Generated Zarr v2 group and v3 direct-array publications each requested exactly
  four chunks from selected time index 1, with no other time slice read.
- Measured preparation examples on this Linux development environment: small
  vectors roughly 1–2 seconds; scientific slices 3–9 seconds; LAS 8 seconds;
  60,000-point/13 MB GeoJSON 57 seconds. These include job polling/extraction and
  are observations, not portable latency guarantees or full memory benchmarks.
- Compressed Linux archives: raster 131 MiB, multidim 159 MiB, pointcloud 238 MiB.

The original detailed checklists above retain uncompleted items rather than
claiming blanket certification. The exhaustive corruption/variant/property
matrix, peak-memory/scratch profiling on named target hardware, signed installed
application checks, macOS/Windows first-use tests and final redistribution review
remain release gates. Generic successful import is not proof of every format
variant. See `docs/data-preparation.md` for the implemented contract and
`docs/release/desktop-release-readiness.md` for release ownership.
