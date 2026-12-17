# ADR 0001: Local conversion runtime

- Status: Accepted
- Date: 2026-08-05

## Context

Earth Stories must prepare legacy and scientific geospatial inputs locally without recreating CNG Sandbox's hosted ingestion stack or requiring authors to install native tools. The runtime must support macOS, Linux, and Windows x64, avoid a monolithic first-run download, and expose a stable boundary to the Node service.

A spike compared GDAL 3.13's PMTiles writer with tippecanoe 2.79 on 4,000 mixed GeoJSON features, 150,000 Shapefile lines, and 60,000 attribute-heavy CSV points. GDAL handled all inputs directly and preserved attributes, but its fixed 0–5 defaults need explicit profiles and its zoom-14 runs were slower. Tippecanoe generalized more aggressively and was faster, but required Shapefile normalization, failed its normal configuration on the attribute-heavy CSV, and has no conda-forge Windows build.

DuckDB Spatial wrote GeoParquet with `geo` metadata from all three inputs substantially faster than the Python dataframe stack. It discovers CRS metadata, supports explicit transforms and geometry repair, but its reader failed a valid CP1252 Shapefile that GDAL/OGR decoded correctly.

## Decision

Use a pinned Pixi/conda-forge runtime. Bootstrap Pixi at an exact version only after verifying its published SHA-256 digest, commit locks for each supported platform, and validate them in CI.

Use GDAL PMTiles generation for v1 with tested, data-driven zoom, simplification, feature-density, attribute-selection, and tile-size profiles. Do not include tippecanoe in the v1 runtime; reconsider it later as an optional macOS/Linux enhancement.

Use DuckDB Spatial as the primary Shapefile, GeoJSON, and CSV to GeoParquet engine. Use GDAL/OGR as the compatibility fallback for encodings, drivers, and CRS cases DuckDB cannot safely normalize. Do not require GeoPandas initially.

Provision capability environments lazily: `core`, `vector`, `raster` (GDAL, rasterio, rio-cogeo), `multidim` (xarray, NetCDF/HDF5, Zarr), and `pointcloud` (PDAL). Provisioning is a first-class job stage with size disclosure, progress, cache reuse, retry, and actionable failures. GeoTIFF conversion uses rio-cogeo and its validator, and credits rio-cogeo to authors.

Define the versioned inspect/configure/prepare/verify worker protocol in JSON Schema and generate TypeScript and Pydantic models with contract tests.

Support Apple Silicon and Intel macOS, Linux x64, and Windows x64. Commit and validate lock data for each; bootstrap Pixi's native Windows executable with its published checksum and load every native capability in Windows CI. Windows ARM remains deferred.

## Consequences

Authors receive reproducible, local conversion without a monolithic install on all supported desktop operating systems. Avoiding tippecanoe keeps the Windows toolchain equivalent to macOS and Linux. Multiple environments and GDAL fallback add orchestration and CI work. Pixi's cache makes failed provisioning retryable, but true byte-range continuation is not guaranteed; if required, packaged runtime archives will need a resumable downloader. PMTiles profiles require viewer-based golden tests because neither tool's defaults are acceptable across all datasets.

## Amendment: included desktop raster capability (2026-12-15)

Packaged desktop builds include the locked `raster` environment as a verified,
platform-specific archive. First use unpacks it locally without downloading
packages or asking authors to install tools. Other capabilities retain lazy,
consented provisioning. Development checkouts reuse installed environments after
a non-mutating readiness probe; an initial missing environment still requires
setup. The worker protocol and local service remain authoritative. See
[the desktop ADR](0002-desktop-shell.md) for packaging and release constraints.

## Amendment: reuse included GDAL for zipped shapefiles (2026-12-16)

The workspace ZIP-to-PMTiles path uses only GDAL, so it executes in the existing
raster environment while keeping a vector worker request. This reuses the
packaged desktop GDAL and installed development environment without downloading
DuckDB or PyArrow. Other vector conversions keep the vector environment.
The ZIP contains one complete shapefile with CRS; conversion uses an explicit
zoom 0–14 profile and validates PMTiles before atomically promoting the map copy.
The unchanged ZIP remains a downloadable original, never a viewer fallback.

## Amendment: included scientific and point-cloud tools (2026-12-17)

Packaged desktop resources now include separate locked `raster`, `multidim` and
`pointcloud` archives. Workspace imports reuse GDAL for CSV/TSV, GeoPackage,
KML/KMZ, FlatGeobuf, GPX static maps and large GeoJSON; xarray prepares selected
regular scientific slices and PDAL prepares COPC. All three capabilities unpack
locally without a per-import package download. Development provisioning remains
available. The target guard checks every archive's platform before packaging.
Linux archives measured approximately 131, 159 and 238 MiB compressed respectively;
this duplication is explicit, pending a separately measured consolidation design.
Package-specific notices travel with each archive. Target-machine and licensing
release gates remain authoritative; Linux development proofs do not establish
macOS/Windows installed-app support.
