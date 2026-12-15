# Data preparation

Earth Stories prepares raw geospatial data locally and keeps both the input and
prepared output inside the author's project. Nothing is uploaded. The first use
of a capability shows its estimated download size and provisions a pinned Pixi
environment; later jobs reuse Pixi's cache. A failed provision or conversion is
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

## Faster maps for workspace TIFFs

In **Data**, open an uploaded TIFF and choose **Prepare faster map copy**.
The existing local raster tool runtime creates a separate validated COG with
lossless DEFLATE compression, 512-pixel tiles, and nearest-neighbor overviews.
Overviews let the shared viewer read a small image when zoomed out instead of
fetching hundreds of full-resolution tiles. No renderer-library upgrade is
required for this improvement.

Preparation preserves the source grid, CRS, full-resolution samples, nodata and
embedded palette. Numeric class rasters without palettes receive the existing
categorical presentation defaults when no presentation has been authored.
First use discloses the raster tool download and waits for **Install tools and
continue**. Progress, cancellation and retry use the ordinary conversion jobs.
Closing the panel or returning to the Data list leaves preparation running;
the completed copy appears in the library.
The service must remain running; preparation jobs do not survive a service restart.

The original remains available. When its original dataset is still open,
successful preparation opens the new dataset with **(prepared)** in its name;
choose that copy for story layers to get the faster loading.
Existing story sources are not replaced. The copy records its original dataset
as its provenance parent and the preparation tools as a transformation. Failed or
cancelled work is not added to the library. Abrupt termination may leave hidden
staging files under the existing `.pending-*` retention policy.

Workspace TIFF upload remains a direct import, not a COG certification. The `cog`
source kind denotes the TIFF reader path; use preparation for ordinary TIFFs or
files without overviews. Already optimized COGs can be used directly. Connected
remote datasets are not downloaded or rewritten by this action.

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
