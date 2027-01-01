# When the water moves: evidence and maintenance

The Great Salt Lake example follows eight themes: birds, shoreline change,
habitats, food web, salinity, upstream water, exposed shore, and recovery.
It uses existing image, chart, guided-tour and raster-comparison contracts in
both preview and publication. The original NLCD source IDs and comparisons
remain intact.

## Opening the updated example

Choose **When the water moves** in a fresh workspace. Existing editable copies
are deliberately not overwritten by an application update. To compare the new
template without losing authored work, use a separate workspace. The template's
stable ID is `example-great-salt-lake`.

All evidence files are included locally; the default CARTO basemap still needs
network access. This is not an offline-publication claim. The publication
compiler and verifier remain authoritative.

## Bundled evidence

Exact URLs, original-response hashes, output hashes, dates and transformations
are in `apps/local-service/src/example-assets/example-great-salt-lake/evidence.json`.
`greatSaltLakeEvidence.ts` is generated metadata for source provenance.

| Evidence                                              | Treatment and limits                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| USGS Annual NLCD 1986, 2022, 2025                     | Existing categorical COGs and comparisons retained; class changes are not measurements of depth or precise exposed lakebed area.                                                                                                                                                                                                                                                                                      |
| FWS pelican photograph; USGS shore and Landsat images | Published public-domain images, credited individually. The pelican is resized proportionally to 2000 × 1333 with Lanczos and JPEG quality 85 (about 358 KB); other images are copied unchanged. Photographs are not georeferenced quantitative layers. Pelicans are fish eaters; the text distinguishes them from shrimp-dependent birds.                                                                             |
| USGS gauge 10010000, parameter 62614                  | Annual observed lows and highs, 1984–2025, plotted relative to 4,200 ft NGVD 1929 (42 rows). Sparse early observations remain, including the 1986 high. Absolute elevations and observed-day counts are retained. Sampling frequency varies; these are observed ranges, not guaranteed annual extrema. The plotting reference is not a recovery target.                                                               |
| National Wetlands Inventory                           | All polygons intersecting a small Bear River delta window, fetched by object-ID batches to avoid truncation. WGS84 geometry generalized by the service at 0.00015 degrees. Mixed-date classification, not current inundation; original ACRES is not clipped area.                                                                                                                                                     |
| Ramsey et al. 2025 field workbook                     | Original dated chlorophyll-a measurements (µg/L), individual sample coordinates, station medians, and three coordinate-based summary windows with counts. Unequal sampling is not a controlled spatial comparison. No interpolation or model output. Factual values extracted; no license invented for the research repository.                                                                                       |
| Utah DWR 2025–26 shrimp sampling                      | Complete numerical rows from the completed sampling season, including cysts and life stages per liter. Notice-only rows omitted. No harvest-poundage data substituted for population measurements.                                                                                                                                                                                                                    |
| NOAA/NSIDC SNODAS April 1, 2022 and 2023              | Product 11034 snow water equivalent, native 30-arcsecond grid. Stored meters/1000 interpreted as millimeters. Regional crop [-113.5, 39.5, -110, 43], not a watershed mask. Lossless COGs retain nodata. Year toggling shows the same location in both frames; no initial swipe split between desert and mountains. Shared display scale 0–1,000 mm saturates higher values. Not snow depth or predicted lake inflow. |

Salinity, causeway management and dust sections link to primary evidence and
state what the imagery cannot establish. No causal link is inferred from
noncontemporaneous chlorophyll, shrimp, snow and land-cover data.

## Chlorophyll grouping

Assign each observation using its original coordinates: Farmington Bay window
(longitude -112.23 to -111.98, latitude 40.88 to 41.10), Bear River Bay window
(longitude -112.42 to -112.05, latitude 41.25 to 41.45), and all other locations.
These are illustrative rectangular windows, not official bay polygons or
station-prefix assignments. The groups contain 24, 16 and 94 observations,
respectively, with medians 138.45, 116.2 and 13.287 µg/L. Those unequal samples
span different dates; pooling them does not yield an area-weighted bay estimate.
Counts shown in the story come from the generated metadata. Per-observation
map properties retain the group assignment; original station summaries remain
available separately.

## Conditional elements not bundled

- **eBird seasonal distributions:** obtain and review access/redistribution
  permission before adding rasters. No fabricated migration routes.
- **OpenET:** account/API access is needed for a reproducible extract; no water-use
  attribution is inferred from land cover.
- **Gridded chlorophyll:** the repository's daily station workbook labels its
  output `GPP (mgO2/Ld)`, despite descriptions referring to chlorophyll. Resolve
  units and obtain a validated spatial product before mapping model results.
- **Salinity time series and dust events:** add quality-controlled local data
  with compatible dates and defensible attribution before adding quantitative
  charts or exposure claims.

These are source-specific gates, not missing renderer features or promises of
live updates. The example is a dated snapshot, not a monitoring dashboard.

## Rebuilding the evidence

Use Python with `requests`, `pandas`, `openpyxl`, `beautifulsoup4`, `numpy` and
`rasterio` (GDAL COG support), and `Pillow`. These are maintainer-only dependencies, never
requirements for desktop users. Run from the repository root:

```sh
python scripts/prepare-great-salt-lake.py --cache /tmp/gsl-source-cache --accessed 2027-01-01
```

The cache retains original responses keyed by URL. Reusing it preserves the
input snapshot; a fresh cache may receive changed upstream content. Review
input/output hashes, source terms, numerical ranges and story wording after
refreshing. Format the generated TypeScript and JSON with the repository's
Prettier version. The script does not regenerate the existing NLCD rasters.

Tests cover source copying, evidence hashes, chart columns, all eight themes,
focused preview compilation and whole-story compilation. Integration tests also
pass every chart CSV through the shared viewer’s `tablePoints`, assert the full
record reaches the chart, preserve known historical extremes, and recompute
coordinate-based sample counts and medians. Desktop visual
validation remains a separate check from those tests.

## Original land-cover evidence and reproduction

The bundled example includes three selected USGS Annual NLCD land-cover years (1986, 2022 and 2025) on a shared EPSG:5070 grid. The raster frames are bundled locally; the connected preview uses CARTO for context. Earth Stories’ offline publication profile can substitute its neutral basemap. The three-frame player does not imply even time spacing or continuous annual coverage. The 1986–2022 and 2022–2025 maps use the same categories and colors.

These are modeled land-cover classes, not a surveyed shoreline, lake-area estimate, volume measurement, or analysis of causes. Open water includes water elsewhere in the crop. USGS's [Collection 1.2 release](https://doi.org/10.5066/P94UXNTS) matches the live service's advertised time range, but the service does not embed a collection version in its responses.

## Reproduce the display derivatives

Retrieve the [public-domain USGS data](https://www.usgs.gov/centers/eros/science/annual-nlcd-data-access) via the exact WCS requests listed below. Confirm the original TIFFs are Byte with a palette, 5854 × 6910 on the source 30 m EPSG:5070 grid. The northwest origin does not change; trimming the final column/row makes both dimensions divisible by three. Nearest neighbor preserves class values but loses small features. Results are for display, not analysis.

```sh
for year in 1986 2022 2025; do
  gdal_translate -of COG -ovr NONE -srcwin 0 0 5853 6909 -outsize 1951 2303 \
    -r nearest -co COMPRESS=DEFLATE -co OVERVIEW_RESAMPLING=NEAREST \
    "native-${year}.tif" "nlcd_${year}.tif"
done
```

Captured source URLs and bundled SHA-256 checksums (GDAL versions can change output bytes):

- [1986 original coverage request](https://dmsdata.cr.usgs.gov/geoserver/mrlc_Land-Cover-Native_conus_year_data/wcs?service=WCS&version=1.0.0&request=GetCoverage&coverage=mrlc_Land-Cover-Native_conus_year_data%3ALand-Cover-Native_conus_year_data&BBOX=-1465365%2C2035815%2C-1289745%2C2243115&CRS=EPSG%3A5070&time=1986-01-01T00%3A00%3A00.000Z&resx=30&resy=30&format=GeoTIFF&format_options=compression%3ADEFLATE): `e13dbd922c84e4a38e5d259ef5682f5918fb2b739abe8c449b0afd3661bf3e30`.
- [2022 original coverage request](https://dmsdata.cr.usgs.gov/geoserver/mrlc_Land-Cover-Native_conus_year_data/wcs?service=WCS&version=1.0.0&request=GetCoverage&coverage=mrlc_Land-Cover-Native_conus_year_data%3ALand-Cover-Native_conus_year_data&BBOX=-1465365%2C2035815%2C-1289745%2C2243115&CRS=EPSG%3A5070&time=2022-01-01T00%3A00%3A00.000Z&resx=30&resy=30&format=GeoTIFF): `304a17933f6240782c2b9a447eab6d0608f96af7c8d2656414c1a7e5f79a5412`.
- [2025 original coverage request](https://dmsdata.cr.usgs.gov/geoserver/mrlc_Land-Cover-Native_conus_year_data/wcs?service=WCS&version=1.0.0&request=GetCoverage&coverage=mrlc_Land-Cover-Native_conus_year_data%3ALand-Cover-Native_conus_year_data&BBOX=-1465365%2C2035815%2C-1289745%2C2243115&CRS=EPSG%3A5070&time=2025-01-01T00%3A00%3A00.000Z&resx=30&resy=30&format=GeoTIFF): `ca5931f142258032b0779673eb22b1b5946f26287e8bef8e03aaa941f1ed8c2c`.
