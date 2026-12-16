# Data preparation

Earth Stories prepares raw geospatial data locally and keeps both the input and
prepared output inside the author's project. Nothing is uploaded. Desktop TIFF preparation uses the included raster tools without an installation
prompt. ZIP-to-PMTiles conversion reuses GDAL from those same tools. Other capabilities disclose their estimated installed size and provision
a pinned Pixi environment on first use; later jobs reuse the environment. A failed provision or conversion is
visible, retryable, and never turns a partial output into a project source.

| Input                | Prepared output                    | Primary tools                               |
| -------------------- | ---------------------------------- | ------------------------------------------- |
| GeoTIFF              | validated COG                      | rio-cogeo, rasterio, GDAL                   |
| Shapefile / GeoJSON  | GeoParquet or PMTiles              | DuckDB Spatial, GDAL PMTiles; GDAL fallback |
| CSV with coordinates | GeoParquet or PMTiles              | DuckDB Spatial, GDAL PMTiles                |
| NetCDF / HDF5        | selected 2D slice as validated COG | xarray, rasterio, rio-cogeo, GDAL           |
| LAS / LAZ            | COPC                               | PDAL                                        |
| GPX                  | trajectory sidecar JSON            | Earth Stories local worker                  |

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

Prepared vector output is selected automatically. GeoParquet is the reusable
feature target; PMTiles is selected for tiled delivery. GDAL's native PMTiles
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
