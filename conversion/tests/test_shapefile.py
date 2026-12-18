import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "worker"))
from shapefile import shapefile_member
from worker import prepare_vector
from osgeo import ogr, osr


class ShapefileTests(unittest.TestCase):
    def test_nested_shapefile_converts_and_validates_without_changing_zip(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            spatial = osr.SpatialReference()
            spatial.ImportFromEPSG(4326)
            data = ogr.GetDriverByName("ESRI Shapefile").CreateDataSource(str(root / "places.shp"))
            layer = data.CreateLayer("places", spatial, ogr.wkbPoint)
            layer.CreateField(ogr.FieldDefn("name", ogr.OFTString))
            feature = ogr.Feature(layer.GetLayerDefn())
            feature.SetField("name", "Sample place")
            point = ogr.Geometry(ogr.wkbPoint)
            point.AddPoint(-121.5, 45.5)
            feature.SetGeometry(point)
            layer.CreateFeature(feature)
            data = None
            archive = root / "places.zip"
            with zipfile.ZipFile(archive, "w") as target:
                for path in root.glob("places.*"):
                    if path.suffix != ".zip":
                        target.write(path, "nested/" + path.name)
            original = archive.read_bytes()
            stages = []
            output = root / "prepared.pmtiles"
            prepare_vector(archive, output, {"target": "pmtiles"},
                           on_verifying=lambda: stages.append("verifying"))
            self.assertEqual(stages, ["verifying"])
            self.assertEqual(archive.read_bytes(), original)
            self.assertEqual(output.read_bytes()[:7], b"PMTiles")
            result = ogr.Open(str(output))
            feature = result.GetLayer(0).GetNextFeature()
            self.assertEqual(feature.GetField("name"), "Sample place")

    def test_rejects_missing_companions_multiple_layers_and_unsafe_paths(self):
        cases = [
            (["map.shp", "map.shx", "map.dbf"], ".prj"),
            (["a.shp", "b.shp"], "multiple shapefiles"),
            (["../map.shp"], "unsafe"),
            (["map.shp", "MAP.SHP"], "duplicate"),
            (["readme.txt"], "does not contain"),
        ]
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory) / "input.zip"
            for names, message in cases:
                with self.subTest(names=names):
                    with zipfile.ZipFile(archive, "w") as target:
                        for name in names:
                            target.writestr(name, b"x")
                    with self.assertRaisesRegex(ValueError, message):
                        shapefile_member(archive)


if __name__ == "__main__":
    unittest.main()
