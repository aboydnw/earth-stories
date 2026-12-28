import sys, tempfile, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"worker"))
import numpy as np
import xarray as xr
import rasterio
from multidim import inspect_array, prepare_array
class MultidimImport(unittest.TestCase):
 def test_selected_slice_preserves_values_and_descending_x(self):
  with tempfile.TemporaryDirectory() as tmp:
   path=Path(tmp)/"cube.nc"
   values=np.arange(24,dtype="float32").reshape(2,3,4)
   values[1,0,0]=np.nan
   ds=xr.Dataset({"temperature":(("time","lat","lon"),values)},coords={"time":[0,1],"lat":[1,2,3],"lon":[4,3,2,1]});ds.to_netcdf(path)
   info=inspect_array(path);self.assertTrue(info["variables"][0]["compatible"])
   output=Path(tmp)/"slice.tif";prepare_array(path,output,{"group":"","variable":"temperature","indices":{"time":1}})
   with rasterio.open(output) as raster: np.testing.assert_equal(raster.read(1),values[1,::-1,::-1])
 def test_irregular_grid_is_rejected(self):
  with tempfile.TemporaryDirectory() as tmp:
   path=Path(tmp)/"cube.nc";xr.Dataset({"value":(("lat","lon"),np.ones((2,3)))},coords={"lat":[1,2],"lon":[1,2,9]}).to_netcdf(path)
   with self.assertRaisesRegex(ValueError,"regular"):
    prepare_array(path,Path(tmp)/"bad.tif",{"group":"","variable":"value","indices":{}})
 def test_hdf5_nested_groups_and_missing_geography(self):
  with tempfile.TemporaryDirectory() as tmp:
   path=Path(tmp)/"arrays.h5"
   xr.Dataset({"value":(("lat","lon"),np.ones((2,3)))},coords={"lat":[1,2],"lon":[1,2,3]}).to_netcdf(path,group="climate",engine="h5netcdf")
   xr.Dataset({"value":(("row","column"),np.ones((2,3)))}).to_netcdf(path,group="nongeographic",mode="a",engine="h5netcdf")
   info=inspect_array(path);self.assertTrue(next(v for v in info["variables"] if v["group"]=="climate")["compatible"]);self.assertFalse(next(v for v in info["variables"] if v["group"]=="nongeographic")["compatible"])
   prepare_array(path,Path(tmp)/"slice.tif",{"group":"climate","variable":"value","indices":{}})
   import h5py
   with h5py.File(path,"a") as data:data["outside"]=h5py.ExternalLink("/etc/passwd","/")
   with self.assertRaisesRegex(ValueError,"links"):
    inspect_array(path)
