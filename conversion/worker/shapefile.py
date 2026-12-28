"""Local ZIP-to-PMTiles conversion; archives are read in place, never extracted."""
from pathlib import Path, PurePosixPath
import stat
import zipfile

MAX_ARCHIVE_ENTRIES = 10_000
MAX_UNCOMPRESSED_BYTES = 5 * 1024**3


def shapefile_member(path: Path) -> str:
    with zipfile.ZipFile(path) as archive:
        entries = archive.infolist()
        if len(entries) > MAX_ARCHIVE_ENTRIES:
            raise ValueError("The ZIP contains too many files.")
        if sum(entry.file_size for entry in entries) > MAX_UNCOMPRESSED_BYTES:
            raise ValueError("The uncompressed ZIP exceeds the 5 GB import limit.")
        files = {}
        for entry in entries:
            name = entry.filename
            parts = PurePosixPath(name).parts
            if (name.startswith("/") or "\\" in name or ":" in name
                    or ".." in parts or stat.S_ISLNK(entry.external_attr >> 16)
                    or entry.flag_bits & 1):
                raise ValueError("The ZIP contains unsafe paths, links, or encrypted files.")
            if entry.is_dir():
                continue
            key = name.casefold()
            if key in files:
                raise ValueError("The ZIP contains duplicate filenames.")
            files[key] = name
        shapes = [name for name in files if name.endswith(".shp")
                  and not name.startswith("__macosx/")]
        if not shapes:
            raise ValueError("The ZIP does not contain a shapefile (.shp).")
        if len(shapes) != 1:
            raise ValueError("The ZIP contains multiple shapefiles. Upload a ZIP containing one shapefile and its companion files.")
        shape = shapes[0]
        for extension in (".shx", ".dbf", ".prj"):
            if shape[:-4] + extension not in files:
                raise ValueError(f"The shapefile is missing its {extension} companion. Include .shp, .shx, .dbf and .prj files in the same folder.")
        # GDAL's virtual ZIP filesystem preserves optional encoding/index companions.
        return f"/vsizip/{path.resolve().as_posix()}/{files[shape]}"


def prepare_shapefile(path, output, run_tool, on_verifying):
    from osgeo import ogr
    ogr.UseExceptions()
    source = shapefile_member(path)
    dataset = ogr.Open(source, 0)
    if dataset is None or dataset.GetLayerCount() != 1:
        raise ValueError("The shapefile could not be opened.")
    layer = dataset.GetLayer(0)
    if layer.GetSpatialRef() is None:
        raise ValueError("The shapefile has no usable CRS. Include a valid .prj file.")
    if layer.GetNextFeature() is None:
        raise ValueError("The shapefile contains no features.")
    dataset = None
    # Explicit delivery profile, rather than GDAL's coarse zoom-5 default.
    run_tool([
        "ogr2ogr", "-f", "PMTiles", str(output), source,
        "-nln", "data", "-dsco", "MINZOOM=0", "-dsco", "MAXZOOM=14",
    ])
    if on_verifying:
        on_verifying()
    prepared = ogr.Open(str(output), 0)
    if prepared is None or prepared.GetLayerCount() != 1:
        raise ValueError("The converted PMTiles could not be validated.")
    if prepared.GetLayer(0).GetNextFeature() is None:
        raise ValueError("The converted PMTiles contains no displayable features.")
    prepared = None
