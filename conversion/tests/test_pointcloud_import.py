import sys,tempfile,unittest,subprocess,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"worker"))
from pointcloud import inspect_cloud,prepare_cloud
class PointcloudImport(unittest.TestCase):
 def test_las_to_copc_and_byte_identical_reuse(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp);source=root/"points.las"
   pipeline={"pipeline":[{"type":"readers.faux","bounds":"([0,10],[0,10],[0,10])","count":100,"mode":"ramp"},{"type":"writers.las","filename":str(source),"a_srs":"EPSG:3857","minor_version":4,"dataformat_id":6}]}
   subprocess.run(["pdal","pipeline","--stdin"],input=json.dumps(pipeline),text=True,check=True,capture_output=True)
   self.assertFalse(inspect_cloud(source)["copc"])
   output=root/"map.laz";prepare_cloud(source,output,{"kind":"pointcloud"})
   self.assertTrue(inspect_cloud(output)["copc"])
   copied=root/"copy.laz";prepare_cloud(output,copied,{"kind":"pointcloud"});self.assertEqual(output.read_bytes(),copied.read_bytes())
