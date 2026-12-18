# Third-party notices

Earth Stories includes Electron and its Chromium runtime. The packaged Electron
distribution carries its own `LICENSE` and `LICENSES.chromium.html` files; those
files remain the authoritative notice payload for that runtime.

The installer includes locked raster (GDAL/rasterio/rio-cogeo), scientific
(xarray/NetCDF/HDF5) and point-cloud (PDAL) environments as platform-specific
archives. Package inventories and extracted upstream license notices accompany
each archive under `conversion/{raster,multidim,pointcloud}`. Optional development
capabilities can still use consented Pixi provisioning. Redistribution review and
target-platform release gates remain tracked in the desktop release guide.

Plus Jakarta Sans and DM Mono are the bundled typefaces, sourced from
`@fontsource-variable/plus-jakarta-sans` and `@fontsource/dm-mono`. Their web
font files are compiled into the editor and viewer bundles, so the installer
redistributes the font software itself. Both are licensed under the SIL Open
Font License 1.1, which permits that redistribution but requires the copyright
notice and license to travel with the fonts. Each license is therefore staged
alongside this file as `credits/PLUS_JAKARTA_SANS_LICENSE` and
`credits/DM_MONO_LICENSE`.

The bundled offline DuckDB runtime carries GDAL and its transitive native
libraries. Those are now inventoried component by component in
`docs/release/offline-runtime-sbom.md`, and every component's notice payload
ships beside the runtime in `viewer/credits/runtime/`.

One embedded component is not permissive: GEOS 3.13.0 is LGPL-2.1-only and is
statically linked into the spatial extension. Its full license text ships as
`viewer/credits/runtime/GEOS_LICENSE`. The remaining open item before public
release is the LGPL-2.1 analysis recorded in that SBOM, not the inventory
itself.

## CNG Sandbox import interactions

The dataset picker and staged progress interaction are adapted from CNG Sandbox
commit fd4845c (FileUploader, ProgressTracker, ColumnPicker and VariablePicker interaction semantics). Copyright (c) 2025 Anthony
Boyd. MIT license; the full notice is shipped as CNG_SANDBOX_LICENSE.
