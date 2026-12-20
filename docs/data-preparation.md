# Data preparation

Earth Stories copies local inputs into the managed workspace library, retains the
unchanged original for **Download original**, and prepares a separate display
asset. Nothing is uploaded to a hosted conversion service. A dataset becomes
available to stories only after preparation and validation succeed. Failed or
cancelled imports retain their original and configuration for retry.

Packaged desktop builds include the pinned raster, multidimensional and
point-cloud runtimes. First use extracts these application resources locally;
it does not download packages or ask authors to install GDAL/PDAL. Development
checkouts may still need the existing consented environment setup. Installed-app
and target-platform validation remain separate release gates.

| Local input                                      | Choice and prepared representation                                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------- |
| GeoTIFF                                          | Automatic validated COG                                                         |
| Zipped shapefile                                 | One complete shapefile with CRS → PMTiles                                       |
| CSV / TSV                                        | Explicit XY or WKT columns and CRS → PMTiles; table-only → CSV for charts       |
| GeoJSON / JSON                                   | Below 8 MiB uses existing direct import; larger feature collections → PMTiles   |
| GeoPackage                                       | Select one vector layer → PMTiles or supported raster table → COG               |
| KML / KMZ                                        | Select vector features → PMTiles; one KML document per KMZ                      |
| FlatGeobuf                                       | Geographic features → PMTiles                                                   |
| GPX                                              | Static tracks/routes/waypoints → PMTiles, or observed timed tracks → trajectory |
| NetCDF (`.nc`, `.nc4`, `.netcdf`)                | Select variable and nonspatial indices → COG                                    |
| HDF5 (`.h5`, `.hdf5`)                            | Select group, compatible variable and indices → COG                             |
| LAS / LAZ                                        | COPC; an already-valid COPC is checked and reused unchanged                     |
| PMTiles / GeoParquet (`.parquet`, `.geoparquet`) | Existing prepared-file path                                                     |

These are display derivatives. PMTiles uses zoom levels 0–14 and quantized tile
geometry; the unchanged original remains the analytical/download source. Table
attributes are retained as strings to avoid rounding large identifiers. Coordinate
rows with blank, invalid or out-of-range geometry fail with the offending row;
there is no silent drop policy. Table-only CSV is for charts, not map viewing.

A GeoPackage import selects one layer/table. Importing another selection currently
requires another import; shared-original ownership across multiple datasets is
not implemented. KML scene styles, overlays, models, altitude behavior and timed
tracks are disclosed as unsupported; NetworkLinks and XML entities are rejected.
GPX timed playback requires increasing, timezone-qualified timestamps on every
track point and preserves segment boundaries. Routes and waypoints use static
maps. No timestamps are invented.

Scientific conversion supports regular, georeferenced, real-valued 2D slices.
Generic XY arrays need CRS metadata; curvilinear/swath grids, arbitrary HDF5
containers, external HDF5 links and slices above 512 MiB decoded are rejected.
Coordinate labels retain their units and calendar; they are not silently converted
to Gregorian dates. Other variables and timesteps remain in the original.
LAS waveform formats are unsupported; COPC conversion checks point count, bounds
and CRS, while the original remains authoritative for all metadata.

Imports stream to disk under the service upload limit. Preparation checks free
space against three times the original size, stages output, and promotes it only
after validation. This is a conservative initial estimate, not an exact scratch
space prediction. Native parsing also bounds archives, metadata and decoded
array sizes. Cancelling terminates the worker process group and removes staging.
Deletion in Data and dataset details remains blocked while stories reference the
dataset; pending imports also support original download and deletion.

## Connected Zarr

Use **Add connection**, choose Zarr, and inspect the store. Consolidated v2/v3
metadata and direct array URLs can be inspected without enumerating a whole
store. Nonconsolidated groups require a direct array URL. Choose the variable,
spatial dimensions, CRS/affine grid, nonspatial indices and color range. Supplied
spatial metadata must be reviewed; manual overrides are recorded in provenance.
The app does not scan the cube for statistics.

Small time coordinates (at most 512 values, 12 requests and 1 MiB) can supply
labels with original units/calendar. Otherwise the selected index is labeled
explicitly. Browser CORS, codec and chunk errors are shown by the shared map
viewer. Tile requests pass cancellation signals, use at most six concurrent
requests and a 128 MiB tile cache; native chunks above a conservative 64 MiB
decoded estimate are rejected with a rechunking recommendation. These limits do
not claim universal Zarr/GeoZarr compatibility or an exact total GPU-memory cap.

Zarr remains connected in publications with its exact selection and geography.
It requires network access and does not become verified offline. Whole-store
folder/ZIP upload, bulk scientific archives, sensor-specific swath processing,
private credential distribution and remote raw NetCDF/HDF5/FGB readers remain
outside this implementation. Prefer hosted COG/Zarr/COPC for very large sources.

Raster preparation also inspects the finished COG for a colour table, a raster
attribute table, or an integer band with no more than thirty distinct values.
When one of those matches, the new source starts with a colour per class and a
display range spanning the class values, so a land-cover or classification
raster is legible before any manual styling. Authors edit or clear those colours
under **Filtering and legend**.

For multidimensional inputs, inspection lists variables and dimensions. The
author chooses a variable and indices for non-spatial dimensions; this release
stores and prepares that selected 2D slice. Time-series authoring can build on
the same selection contract later.

Workspace raw vector imports use PMTiles for tiled delivery. Older story-data
preparation also offers GeoParquet as a reusable feature target. GDAL's native PMTiles
driver is the v1 implementation, avoiding a mandatory tippecanoe installation.
See [ADR 0001](adr/0001-conversion-runtime.md) for the tradeoffs.

Source-development lock data is committed for macOS, Linux, and Windows x64.
Pixi's checksum-verified Windows bootstrap uses the same lazy environments, so
authors do not install GDAL, PDAL, or another system package. CI is intentionally
absent in the current phase, and the installed desktop application has not
completed the target-machine conversion matrix on any platform. Windows ARM
remains outside the target matrix. See the
[desktop application guide](desktop-application.md) for the precise support
boundary.

The desktop workspace settings show a separate **Offline authoring readiness**
list for all five pinned capability environments. Installed environments show
their measured apparent size. An author can select any missing environments,
review the combined estimated footprint, and choose **Prepare this computer for
offline work** while connected. Preparation uses the same locked manifests and
application-owned Pixi cache as conversion jobs, skips environments that are
already installed, and removes an incomplete environment after failure so a
retry starts from a safe state. This is optional and does not change whether an
offline publication is verified.

## Automatic preparation for workspace TIFFs

Adding a TIFF in **Data** starts local preparation automatically. The dataset
appears once, with its original name and stable ID. Opening it while preparation
is pending shows progress, tool-install approval, cancellation, or retry instead
of sending the unprepared TIFF to the map. Pending datasets cannot be added to
stories. When preparation succeeds, the map and future story selections use the
prepared representation automatically.

After failed or cancelled preparation, **Use original as-is** explicitly makes
that TIFF available to maps and stories without optimization. Large originals
can be slow and unsupported TIFFs may still fail to display. The choice persists
across restarts, keeps **Download original** and original metadata intact, and
allows a later preparation attempt. Retrying optimization on a previously usable
TIFF does not block it if the attempt fails. Active preparation must stop before
switching to the original.

The raster worker checks CRS, COG layout, and overview coverage. A suitable COG
is copied byte-for-byte into the map representation without re-encoding it.
Other TIFFs become strictly validated COGs with lossless DEFLATE compression,
512-pixel tiles, and nearest-neighbor overviews. Small valid COGs do not need
unnecessary overviews. Preparation preserves full-resolution samples, masks,
source grid, CRS, nodata, and embedded palettes. Numeric class rasters without
palettes receive categorical presentation defaults only when no presentation
has been authored.

The exact uploaded bytes remain separate from the map representation.
**Download original** in the Data list or dataset details returns a file
attachment with the original upload name. There is no original-versus-prepared
map toggle. Existing stories retain their saved source paths and presentation.

Packaged desktop raster preparation uses bundled tools offline. Source-development
mode discloses setup only when its locked raster environment is missing or
unusable; existing tools are checked across service restarts. Optional
capabilities retain explicit one-time setup approval.
Closing the panel or returning to Data leaves preparation running. The service
must remain running; jobs are not durable across restarts. Opening Data after a
restart rechecks pending imports and can start preparation again. Cancelled and
failed jobs remain retryable while the service is running.

**Delete** in the Data list and **Delete dataset** in Edit details open a
confirmation. Deletion removes the managed original, prepared file, and library
record. Connected datasets remove only the local connection record. The service
blocks deletion during active preparation/saving and when saved or archived
stories still reference the dataset; its error names those stories. Older
prepared datasets that depend on an original also prevent deletion of that
original. A failed usage check blocks deletion rather than assuming the dataset
is unused. Removing a dataset does not delete a remote provider's data.

The workspace store commits preparation by atomically replacing the source
record after the output is validated. Original paths remain intact. Failed
preparation leaves the original downloadable and does not publish a partial map.
A workspace reference lock serializes managed-file story saves and library
attachment against deletion. Hidden staging files from abrupt termination are
not listed as datasets.

Connected remote sources are not automatically downloaded or converted by this
flow. Other raw formats continue to use their existing story-data preparation
flows.

## Import interaction

The Data picker accepts a dropped file or keyboard file selection. Copying shows
bytes transferred separately from preparation, validation and readiness. A
completed raster reports original and prepared sizes. Transfer cancellation,
preparation cancellation and retry remain separate operations. The CNG Sandbox
picker/progress interaction is adapted to shared Earth Stories controls and the
local service; it adds no CNG runtime dependency. Workspace formats include TIFF, zipped shapefiles,
GeoJSON, PMTiles and GeoParquet. Story-specific variable/column selection for
other raw formats retains its existing flow.

## Pilot workflow

1. Create a story and open **Story data**.
2. Import a raw file. Review the detected format, fields, CRS, variables, or
   coordinate-column choices.
3. Start preparation and allow the disclosed capability download if this is the
   first use. Follow progress through provision, prepare, and verify.
4. Add the prepared source to one or more map chapters. Set attribution,
   delivery policy, styling, filters, and format-specific controls.
5. Review the story using the same renderer that will ship in the publication.
6. Open **Publish**, resolve preflight findings, then build a folder, ZIP,
   archival HTML, embed, attributed PNGs, or animated capture.
7. Open the built publication and confirm connected resources work from the
   intended host. The dependency and verification reports document exceptions.

### Raster regression checks

Run `python -m unittest discover -s conversion/tests -v` in an environment
with the raster capability installed (`rasterio`, `numpy`, `rio-cogeo`, and
`rio` on PATH). These checks include strict COG validation and preservation
of pixels, masks, palettes, nodata, and the source grid on generated fixtures.
The editor and local-service Vitest suites cover preparation progress,
installation approval, retries, cancellation, atomic publication, and returning
to Data while a preparation runs.

### Import progress and raster controls

TIFF import reports **Copy file → Convert to COG → Validate COG → Ready**.
Already suitable COGs are copied without re-encoding. Validation is a worker
stage, not an animated estimate; quick jobs can finish between progress polls.
The open dialog retains completed stages and an **Open map** action. Closing
the dialog lets completion continue in the background.

The Data map's color-ramp selector is available only when the renderer uses a
continuous rescale-and-color-ramp pipeline. Embedded palettes, RGB imagery and
explicit category colors do not expose an ineffective ramp selector. This is
determined from the opened raster, including older and connected datasets,
rather than guessing from its filename.

### Zipped shapefiles in the workspace library

**Data → Add data** accepts a ZIP containing one shapefile. Include its matching
`.shp`, `.shx`, `.dbf` and `.prj` files in the same folder; nested folders
and optional encoding companions are supported. Missing or unusable CRS,
multiple shapefiles, empty data and unsafe archive paths produce actionable
errors. Archives are read in place with GDAL's ZIP filesystem, never extracted.
The worker limits archive entry count and uncompressed size.

The import creates a PMTiles map copy with one `data` layer and an explicit
zoom 0–14 profile. This is a tiled display representation; the original ZIP
remains the source of full-resolution data. Validation must succeed before the
same dataset ID becomes available in the viewer or for story attachment.
Failed/cancelled conversions remain downloadable and retryable, but the raw ZIP
cannot be used as a map. Deletion uses the same story-reference protection as
other library datasets.

Progress reports **Copy file → Convert to PMTiles → Validate PMTiles → Ready**.
The original ZIP is preserved unchanged for **Download original**. This GDAL-only
conversion reuses the existing raster tool environment, including the desktop
bundle, without adding a vector-tool download. Other vector operations retain
their existing capability environments. Native target-platform release gates
remain separate from local validation.

### Uploading several files

The Data library and story map/guided-tour upload pickers accept multiple files
or a multi-file drop. Each file remains a separate dataset. Unsupported and empty
files are identified by name while valid selections are retained. Remove an
individual selection before starting, or cancel/retry an individual queued copy.
Completed files are not uploaded again when another file fails.

Files copy sequentially, with separate progress and results. TIFFs and zipped
shapefiles prepare automatically; CSV, container and scientific formats keep their
per-file configuration steps. Open a file's preparation details to review errors,
retry or cancel conversion, or respond to a tool disclosure. The service runs one
conversion worker at a time across uploads and retries to bound memory and CPU
use. A job awaiting tool approval releases its slot so other conversions can
continue. Once approved, it rejoins the queue behind work already running;
installation and worker execution remain serialized.

In the Data library, **Add data** submits one batch. File selection, source-type
switching and the Add data button then disappear. The same panel shows upload,
preparation and any required configuration, with **Cancel** at the bottom. It
closes automatically when all files are ready. Errors remain visible for retry.

Cancel, the header X and Escape request confirmation. Confirming stops the batch,
waits for its workers to release files, and removes every new dataset in the
batch, including ready files and retained workspace originals. The original
files selected on the author's computer and existing library datasets are never
removed. Service-owned batch tracking covers files committed before their upload
response reaches the browser. Cleanup errors keep the panel available for retry;
story-reference deletion checks remain authoritative. Reopening Add data starts
fresh. Batch tracking lasts for the service session. Idle open sessions with no
active uploads expire after an hour; copy start and completion refresh the idle
time. Expiry only drops tracking, never library files. Active copies and failed
cleanup sessions stay tracked. After expiry or a service restart, review retained
files in Data rather than assuming cancellation succeeded.

Multiple shapefile
components still need to be packaged as one ZIP; a batch does not combine files,
infer annual labels or ingest Zarr folders.

### Uploading from a story map or guided tour

The chapter's Add layer upload uses the shared Data library uploader, format
inspection/configuration, and preparation dialogs. TIFF and zipped-shapefile
preparation starts automatically; configurable formats use the same choices as
the Data workspace. Only the ready representation is attached to the selected
chapter or tour stop. The first successfully attached file fills the requested
primary or overlay slot; additional ready files become overlays. A failed file
does not overwrite a successful primary. The chapter target remains open until
the author closes it. Originals remain in the library with Download original. Closing the
story target aborts a file copy; already-started preparation remains in the Data
library. Image and chart-specific upload controls retain their existing behavior.

## Classified rasters and annual comparisons

Prepared categorical rasters retain class labels from conversion metadata. In
source details, authors can edit numeric values, labels and colors separately,
and choose automatic, categorical or continuous rendering. Chapter layer settings
can override these defaults. Unknown class values use the fill color; NoData stays
transparent. Categories use exact source values and nearest texture sampling.

For a map chapter or guided-tour stop with a prepared COG, **Raster timeline**
combines 2–64 existing raster sources. Add explicit year labels, order frames and
choose the starting frame. Filenames do not supply inferred dates. Set either
class colors or a shared minimum/maximum first: every frame uses the starting
raster's band, colors and scale. Changing the primary dataset outside timeline
settings clears the timeline. Disabling a timeline retains its datasets.

Readers can select a year, play the sequence, or compare two years using a swipe
divider. Playback waits for loaded imagery. A failed load retains the previous
frame with a retry action. Swipe uses one camera and canvas, including snapshots;
archival captions identify the authored left/right pair. Independently
georeferenced inputs are not silently aligned or resampled, so this is a visual
comparison, not a pixel-level change calculation. All frame sources participate
in publication, provenance and dataset usage checks, including offline delivery.

**Scientific evidence** in source details accepts author-supplied model/version,
imagery, observation period, output meaning, threshold, CRS, resolution, training
and validation methods/counts, and limitations. Unknown fields remain blank;
zero counts remain zero. Reader provenance and archival HTML include the supplied
information without treating it as independent validation.

These optional capabilities save as project v7 and publication v6. The store
preserves the prior project bytes before upgrading. Older readers must reject
these feature versions rather than silently lose class meaning or timeline frames.
