"""Selected, regular geographic array slices; never infer a CRS for generic XY."""
import numpy as np
import xarray as xr

MAX_SLICE_BYTES = 512 * 1024**2


def groups(path):
    import h5py
    if not h5py.is_hdf5(path): return [""]
    names = [""]
    with h5py.File(path, "r") as data:
        def visit(group, prefix=""):
            for name in group:
                link = group.get(name, getlink=True)
                if isinstance(link, (h5py.ExternalLink, h5py.SoftLink)):
                    raise ValueError("HDF5 links are not supported; import a self-contained dataset.")
                node = group[name]
                if isinstance(node, h5py.Group):
                    child = f"{prefix}/{name}".strip("/")
                    names.append(child)
                    if len(names) > 256: raise ValueError("Too many HDF5 groups (limit 256).")
                    visit(node, child)
        visit(data)
    return names


def open_array(path, group):
    return xr.open_dataset(path, group=group or None, decode_times=False)


def spatial_info(dataset, data):
    x = next((d for d in data.dims if d.lower() in ("x", "lon", "longitude", "easting")), None)
    y = next((d for d in data.dims if d.lower() in ("y", "lat", "latitude", "northing")), None)
    if not x or not y or x not in data.coords or y not in data.coords:
        raise ValueError("Requires explicit regular spatial coordinate dimensions.")
    # Swath/curvilinear auxiliary geographic coordinates must not be ignored.
    for coord in data.coords.values():
        if coord.ndim > 1 and coord.attrs.get("standard_name") in ("latitude", "longitude"):
            raise ValueError("Curvilinear/swath geolocation is not supported.")
    coords = []
    for dim in (x,y):
        if data.coords[dim].ndim != 1 or not 2 <= data.sizes[dim] <= 1_000_000:
            raise ValueError("Requires bounded one-dimensional spatial coordinates.")
        values = np.asarray(data.coords[dim].values, dtype="float64")
        diff = np.diff(values)
        if not np.isfinite(values).all() or diff[0] == 0 or not np.allclose(diff, diff[0], rtol=1e-6, atol=1e-9):
            raise ValueError("Spatial coordinates must have regular nonzero spacing.")
        coords.append(values)
    from rasterio.crs import CRS
    crs = None
    mapping = data.attrs.get("grid_mapping")
    attrs = dataset[mapping].attrs if mapping in dataset else {}
    for value in (attrs.get("spatial_ref"),attrs.get("crs_wkt"),data.attrs.get("crs"),dataset.attrs.get("crs")):
        if value:
            crs = CRS.from_user_input(value)
            break
    if crs is None and attrs:
        from pyproj import CRS as ProjCRS
        crs = CRS.from_wkt(ProjCRS.from_cf(attrs).to_wkt())
    if crs is None and x.lower() in ("lon","longitude") and y.lower() in ("lat","latitude"):
        if np.max(np.abs(coords[1])) > 90 or np.max(np.abs(coords[0])) > 360:
            raise ValueError("Invalid longitude/latitude coordinates.")
        crs = CRS.from_epsg(4326)
    if crs is None: raise ValueError("No geographic CRS metadata; generic XY is not assumed to be longitude/latitude.")
    if data.dtype.kind not in "iuf": raise ValueError("Only real numeric arrays can be mapped.")
    # Decoded values may be float64 even when packed on disk.
    if len(coords[0])*len(coords[1])*max(8,data.dtype.itemsize) > MAX_SLICE_BYTES:
        raise ValueError("Selected slice exceeds the 512 MiB decoded limit. Use a subset or Zarr connection.")
    return x,y,coords[0],coords[1],crs


def inspect_array(path):
    variables = []
    for group in groups(path):
        try:
            with open_array(path,group) as dataset:
                for name,data in dataset.data_vars.items():
                    if data.ndim < 2: continue
                    reason = ""
                    try: spatial_info(dataset,data)
                    except Exception as error: reason = str(error)
                    coordinates = {}
                    for dim in data.dims:
                        if dim.lower() in ("x", "y", "lat", "lon", "latitude", "longitude", "easting", "northing") or dim not in data.coords: continue
                        coord = data.coords[dim]
                        # Bound coordinate reads; labels retain CF units/calendar rather than inventing dates.
                        if coord.ndim == 1 and coord.size <= 512:
                            coordinates[dim] = {"labels": [str(value) for value in coord.values], "units": str(coord.attrs.get("units", "")), "calendar": str(coord.attrs.get("calendar", ""))}
                    variables.append({"units":str(data.attrs.get("units", "")),"coordinates":coordinates,"group":group,"name":name,"dimensions":list(data.dims),"shape":list(data.shape),"compatible":not reason,"reason":reason})
                    if len(variables)>512: raise ValueError("Too many variables (limit 512).")
        except (OSError,ValueError) as error:
            if not group: raise ValueError(f"Cannot interpret this scientific file: {error}") from error
            variables.append({"group":group,"name":"(unreadable group)","dimensions":[],"shape":[],"compatible":False,"reason":str(error)})
    if not variables: raise ValueError("No two-dimensional geographic array candidates were found.")
    return {"format":path.suffix[1:],"variables":variables}


def prepare_array(path,output,options):
    import rasterio
    from rasterio.transform import from_origin
    from rio_cogeo.cogeo import cog_translate, cog_validate
    from rio_cogeo.profiles import cog_profiles
    group=options.get("group","")
    if group not in groups(path): raise ValueError("Choose an inspected group.")
    with open_array(path,group) as dataset:
        name=options["variable"]
        if name not in dataset.data_vars: raise ValueError("Choose an inspected variable.")
        data=dataset[name]
        x,y,xs,ys,crs=spatial_info(dataset,data)
        indices=options.get("indices",{})
        if any(d not in data.dims or d in (x,y) for d in indices): raise ValueError("Invalid slice dimensions.")
        selection={d:indices.get(d,0) for d in data.dims if d not in (x,y)}
        if any(not isinstance(i,int) or not 0<=i<data.sizes[d] for d,i in selection.items()): raise ValueError("Slice index is out of range.")
        values=np.asarray(data.isel(selection).transpose(y,x).values)
        if xs[1]<xs[0]: values=values[:,::-1];xs=xs[::-1]
        if ys[1]>ys[0]: values=values[::-1,:];ys=ys[::-1]
        transform=from_origin(float(xs[0]-(xs[1]-xs[0])/2),float(ys[0]+abs(ys[1]-ys[0])/2),float(xs[1]-xs[0]),float(abs(ys[1]-ys[0])))
        nodata=float("nan") if values.dtype.kind=="f" else data.attrs.get("_FillValue")
        scratch=output.with_suffix(".source.tif")
        try:
            with rasterio.open(scratch,"w",driver="GTiff",width=len(xs),height=len(ys),count=1,dtype=values.dtype,crs=crs,transform=transform,nodata=nodata) as dest:
                dest.write(values,1);dest.set_band_description(1,name);dest.update_tags(units=str(data.attrs.get("units","")),selection=str(selection),group=group)
            cog_translate(str(scratch),str(output),cog_profiles.get("deflate"),quiet=True,overview_resampling="nearest")
            if not cog_validate(str(output),strict=True)[0]: raise ValueError("COG validation failed")
            with rasterio.open(output) as prepared:
                if prepared.crs != crs or prepared.transform != transform or not np.array_equal(values,prepared.read(1),equal_nan=True): raise ValueError("Prepared slice failed value/grid validation")
        finally:scratch.unlink(missing_ok=True)
