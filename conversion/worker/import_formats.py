"""Workspace import dispatch. Inputs stay immutable; only staged outputs are written."""
from pathlib import Path


def inspect_input(path):
    ext = path.suffix.lower()
    if ext in (".csv", ".tsv"):
        from tabular import inspect_table
        return inspect_table(path)
    if ext == ".gpx":
        from gpx import inspect_gpx
        return inspect_gpx(path)
    if ext in (".nc", ".nc4", ".netcdf", ".h5", ".hdf5"):
        from multidim import inspect_array
        return inspect_array(path)
    if ext in (".las", ".laz"):
        from pointcloud import inspect_cloud
        return inspect_cloud(path)
    from vector import inspect_vector
    return inspect_vector(path)


def prepare_input(path, output, options):
    kind = options["kind"]
    if kind in ("table", "table-only"):
        from tabular import prepare_table
        if kind == "table-only":
            prepare_table(path, output, options)
        else:
            from vector import prepare_vector_map
            scratch = output.with_suffix(".gpkg")
            try:
                prepare_table(path, scratch, options)
                prepare_vector_map(scratch, output, {"layer": "data"})
            finally:
                scratch.unlink(missing_ok=True)
    elif kind == "gpx":
        from gpx import prepare_gpx
        prepare_gpx(path, output, options)
    elif kind == "array":
        from multidim import prepare_array
        prepare_array(path, output, options)
    elif kind == "pointcloud":
        from pointcloud import prepare_cloud
        prepare_cloud(path, output, options)
    elif kind == "raster-table":
        from vector import inspect_vector
        from osgeo import gdal
        from rio_cogeo.cogeo import cog_translate, cog_validate
        from rio_cogeo.profiles import cog_profiles
        table = options["table"]
        if not any(l["kind"] == "raster" and l["name"] == table for l in inspect_vector(path)["layers"]):
            raise ValueError("Choose an inspected raster table.")
        scratch = output.with_suffix(".source.tif")
        try:
            source = f'GPKG:{path}:{table}'
            data = gdal.Translate(str(scratch), source)
            if not data or not data.GetProjection(): raise ValueError("Raster table has no usable CRS.")
            data = None
            cog_translate(str(scratch), str(output), cog_profiles.get("deflate"), quiet=True, overview_resampling="nearest")
            if not cog_validate(str(output), strict=True)[0]: raise ValueError("COG validation failed")
        finally: scratch.unlink(missing_ok=True)
    elif kind == "vector":
        from vector import prepare_vector_map
        prepare_vector_map(path, output, options)
    else:
        raise ValueError("Unsupported import configuration")
