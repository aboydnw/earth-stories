# Great Salt Lake example: When the water moves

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
