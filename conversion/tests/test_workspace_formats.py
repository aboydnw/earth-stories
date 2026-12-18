import sys, tempfile, unittest, json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"worker"))
from import_formats import inspect_input, prepare_input
from osgeo import ogr, osr

class WorkspaceFormats(unittest.TestCase):
 def test_tabular_mapping_and_exact_original(self):
  with tempfile.TemporaryDirectory() as tmp:
   path=Path(tmp)/"points.tsv"; original=b"east\tnorth\tname\n1\t2\tTest\n";path.write_bytes(original)
   self.assertEqual(inspect_input(path)["columns"],["east","north","name"])
   output=Path(tmp)/"map.pmtiles"
   prepare_input(path,output,{"kind":"table","geometry":{"mode":"xy","xColumn":"east","yColumn":"north","crs":"EPSG:4326"}})
   self.assertEqual(output.read_bytes()[:7],b"PMTiles");self.assertEqual(path.read_bytes(),original)
   prepare_input(path,Path(tmp)/"table.csv",{"kind":"table-only"})
   self.assertEqual((Path(tmp)/"table.csv").read_text(),"east,north,name\n1,2,Test\n")
   path.write_text("east\tnorth\ninvalid\t2\n")
   with self.assertRaisesRegex(ValueError,"row 2"):
    prepare_input(path,Path(tmp)/"bad.pmtiles",{"kind":"table","geometry":{"mode":"xy","xColumn":"east","yColumn":"north","crs":"EPSG:4326"}})
 def test_layer_selection_and_flatgeobuf(self):
  with tempfile.TemporaryDirectory() as tmp:
   for ext,driver in [("gpkg","GPKG"),("fgb","FlatGeobuf")]:
    path=Path(tmp)/("sample."+ext);ds=ogr.GetDriverByName(driver).CreateDataSource(str(path));crs=osr.SpatialReference();crs.ImportFromEPSG(4326)
    layer=ds.CreateLayer("places",crs,ogr.wkbPoint);feature=ogr.Feature(layer.GetLayerDefn());geometry=ogr.CreateGeometryFromWkt("POINT (1 2)");feature.SetGeometry(geometry);layer.CreateFeature(feature);ds=None
    info=inspect_input(path);self.assertEqual(info["layers"][0]["name"],"places")
    output=Path(tmp)/(ext+".pmtiles");prepare_input(path,output,{"kind":"vector","layer":"places"});self.assertTrue(output.is_file())
    with self.assertRaisesRegex(ValueError,"layer"):
     prepare_input(path,Path(tmp)/"invalid.pmtiles",{"kind":"vector","layer":"absent"})
 def test_gpx_never_invents_observed_time(self):
  with tempfile.TemporaryDirectory() as tmp:
   path=Path(tmp)/"route.gpx";path.write_text('<gpx version="1.1" creator="test"><trk><trkseg><trkpt lat="2" lon="1"/><trkpt lat="3" lon="2"/></trkseg></trk></gpx>')
   self.assertFalse(inspect_input(path)["timed"])
   with self.assertRaisesRegex(ValueError,"timestamp"):
    prepare_input(path,Path(tmp)/"track.json",{"kind":"gpx","mode":"timed"})
   prepare_input(path,Path(tmp)/"track.pmtiles",{"kind":"gpx","mode":"static"})
   path.write_text('<gpx version="1.1" creator="test"><trk><name>Observed walk</name><trkseg><trkpt lat="2" lon="1"><time>2026-01-01T00:00:00Z</time></trkpt><trkpt lat="3" lon="2"><time>2026-01-01T00:01:00Z</time></trkpt></trkseg></trk></gpx>')
   self.assertTrue(inspect_input(path)["timed"])
   prepare_input(path,Path(tmp)/"track.json",{"kind":"gpx","mode":"timed"})
   track=json.loads((Path(tmp)/"track.json").read_text())["tracks"][0]
   self.assertEqual(track["timestamps"][1]-track["timestamps"][0],60)
   self.assertEqual(track["path"],[[1,2],[2,3]])
 def test_kml_does_not_follow_network_links(self):
  with tempfile.TemporaryDirectory() as tmp:
   path=Path(tmp)/"remote.kml";path.write_text('<kml><NetworkLink><Link><href>http://127.0.0.1/secret</href></Link></NetworkLink></kml>')
   with self.assertRaisesRegex(ValueError,"NetworkLink"):
    inspect_input(path)
if __name__=="__main__":unittest.main()

class RasterGeoPackage(unittest.TestCase):
 def test_uses_raster_table_name_not_display_identifier(self):
  from osgeo import gdal
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp);raster=gdal.GetDriverByName("MEM").Create("",4,4,1,gdal.GDT_Byte)
   raster.SetGeoTransform([-121.6,.1,0,45.6,0,-.1]);srs=osr.SpatialReference();srs.ImportFromEPSG(4326);raster.SetProjection(srs.ExportToWkt());raster.GetRasterBand(1).Fill(42)
   path=root/"imagery.gpkg";ds=gdal.Translate(str(path),raster,format="GPKG",creationOptions=["RASTER_TABLE=pixels","TILE_FORMAT=PNG"]);ds=None
   import sqlite3
   with sqlite3.connect(path) as connection:connection.execute("UPDATE gpkg_contents SET identifier = ?",("Friendly name",))
   info=inspect_input(path);self.assertIn("pixels",[layer["name"] for layer in info["layers"]])
   prepare_input(path,root/"prepared.tif",{"kind":"raster-table","table":"pixels"})
   self.assertTrue((root/"prepared.tif").is_file())
