# Synthetic scientific rasters

`first.tif` and `last.tif` are small generated COGs for renderer tests, not observations. Both have a 256 × 256 EPSG:4326 grid covering longitude/latitude −10 to 10. Four vertical stripes contain exact Int16 values 0, 1, 4 and 10000 (reversed in `last.tif`); the first 16 rows are NoData −9999. DEFLATE compression, 128-pixel tiles, nearest-neighbor overviews. No class meaning, model performance or scientific claim is implied.

Generated with NumPy and Rasterio's COG writer. These fixtures are original Earth Stories test data.
