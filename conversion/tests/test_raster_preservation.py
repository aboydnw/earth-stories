"""Native raster regression: run in an environment with the raster capability."""
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
import rasterio
from rasterio.transform import from_origin
from rio_cogeo.cogeo import cog_validate

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "worker"))
from worker import prepare_raster, raster_is_map_ready


class RasterPreservationTests(unittest.TestCase):
    def test_thematic_pixels_masks_palette_and_grid_survive_preparation(self):
        for dtype, nodata in [("uint8", None), ("uint16", 256)]:
            with self.subTest(dtype=dtype), tempfile.TemporaryDirectory() as directory:
                source = Path(directory) / "source.tif"
                output = Path(directory) / "prepared.tif"
                data = (np.indices((1024, 1024)).sum(axis=0) % 2).astype(dtype)
                if nodata is not None:
                    data[:50, :50] = nodata
                with rasterio.open(source, "w", driver="GTiff", width=1024,
                                   height=1024, count=1, dtype=dtype, nodata=nodata,
                                   crs="EPSG:32610", transform=from_origin(600000, 5000000, 30, 30),
                                   tiled=True, blockxsize=128, blockysize=128) as dst:
                    dst.write(data, 1)
                    if dtype == "uint8":
                        dst.write_colormap(1, {0: (20, 80, 180, 255), 1: (220, 100, 20, 255)})
                self.assertFalse(raster_is_map_ready(source))
                prepare_raster(source, output)
                self.assertTrue(raster_is_map_ready(output))
                reused = Path(directory) / "already-ready.tif"
                prepare_raster(output, reused, optimize_if_needed=True)
                self.assertEqual(output.read_bytes(), reused.read_bytes())
                self.assertTrue(cog_validate(str(output), strict=True)[0])
                with rasterio.open(source) as before, rasterio.open(output) as after:
                    self.assertEqual(before.profile["dtype"], after.profile["dtype"])
                    self.assertEqual(before.crs, after.crs)
                    self.assertEqual(before.transform, after.transform)
                    self.assertEqual(before.nodata, after.nodata)
                    np.testing.assert_array_equal(before.read(), after.read())
                    np.testing.assert_array_equal(before.read_masks(), after.read_masks())
                    self.assertEqual(after.block_shapes, [(512, 512)])
                    self.assertTrue(after.overviews(1))
                    if dtype == "uint8":
                        self.assertEqual(before.colormap(1), after.colormap(1))
                    overview = after.read(1, out_shape=(128, 128))
                    self.assertTrue(set(np.unique(overview)) <= {0, 1, nodata})


if __name__ == "__main__":
    unittest.main()
