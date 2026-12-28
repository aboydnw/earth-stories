"""GDAL vector inspection and validated display preparation."""
from pathlib import Path
import zipfile
import xml.etree.ElementTree as ET
from osgeo import ogr, gdal


def vector_path(path):
    if path.suffix.lower() not in (".kml", ".kmz"):
        return str(path), []
    warnings = []
    documents = []
    if path.suffix.lower() == ".kmz":
        from shapefile import MAX_ARCHIVE_ENTRIES, MAX_UNCOMPRESSED_BYTES
        with zipfile.ZipFile(path) as archive:
            entries = archive.infolist()
            if len(entries) > MAX_ARCHIVE_ENTRIES or sum(e.file_size for e in entries) > MAX_UNCOMPRESSED_BYTES:
                raise ValueError("KMZ exceeds archive limits.")
            import stat
            for e in entries:
                name = e.filename
                if name.startswith("/") or ".." in Path(name).parts or "\\" in name or ":" in name or stat.S_ISLNK(e.external_attr >> 16) or e.flag_bits & 1:
                    raise ValueError("Unsafe KMZ archive member.")
                if name.lower().endswith(".kml"):
                    if e.file_size > 64 * 1024**2:
                        raise ValueError("KML document exceeds the 64 MiB inspection limit.")
                    documents.append((name, archive.read(e)))
        if len(documents) != 1:
            raise ValueError("Choose a KMZ with one KML document. Linked scenes are not supported.")
        source = f"/vsizip/{path.resolve().as_posix()}/{documents[0][0]}"
    else:
        if path.stat().st_size > 64 * 1024**2:
            raise ValueError("KML document exceeds the 64 MiB inspection limit.")
        documents = [(path.name, path.read_bytes())]
        source = str(path)
    for _, data in documents:
        if b"<!DOCTYPE" in data.upper() or b"<!ENTITY" in data.upper():
            raise ValueError("External XML declarations are not supported.")
        root = ET.fromstring(data)
        tags = {element.tag.split("}")[-1] for element in root.iter()}
        if "NetworkLink" in tags:
            raise ValueError("KML NetworkLink content is not supported. Import a self-contained vector export.")
        for tag in ("GroundOverlay", "PhotoOverlay", "Model", "Track", "Style", "altitudeMode"):
            if tag in tags:
                warnings.append(f"{tag} scene behavior is not retained in the vector map copy.")
    return source, warnings


def inspect_vector(path):
    ogr.UseExceptions()
    source, warnings = vector_path(path)
    try:
        data = gdal.OpenEx(source, gdal.OF_VECTOR, allowed_drivers=["KML"] if path.suffix.lower() in (".kml", ".kmz") else [])
    except RuntimeError:
        if path.suffix.lower() != ".gpkg": raise
        data = None
    layers = []
    if data:
        for layer in data:
            if layer.GetGeomType() == ogr.wkbNone:
                continue
            spatial = layer.GetSpatialRef()
            layers.append({"name": layer.GetName(), "kind": "vector", "crs": spatial.ExportToWkt() if spatial else None,
                           "description": ogr.GeometryTypeToName(layer.GetGeomType())})
    data = None
    if path.suffix.lower() == ".gpkg":
        import sqlite3
        with sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True) as connection:
            for table, description in connection.execute("SELECT table_name, identifier FROM gpkg_contents WHERE data_type IN ('tiles', '2d-gridded-coverage') LIMIT 512"):
                layers.append({"name": table, "kind": "raster", "crs": None, "description": description or "Raster tiles"})
    if not layers:
        raise ValueError("No supported geographic layers were found.")
    return {"format": path.suffix[1:], "layers": layers, "warnings": warnings}


def prepare_vector_map(path, output, options):
    ogr.UseExceptions()
    source, _ = vector_path(path)
    data = gdal.OpenEx(source, gdal.OF_VECTOR, allowed_drivers=["KML"] if path.suffix.lower() in (".kml", ".kmz") else [])
    if not data:
        raise ValueError("Cannot open vector input.")
    name = options.get("layer")
    layer = data.GetLayerByName(name) if name else (data.GetLayer(0) if data.GetLayerCount() == 1 else None)
    if layer is None:
        raise ValueError("Choose a valid vector layer.")
    if not layer.GetSpatialRef() and not options.get("crsOverride"):
        raise ValueError("This layer has no CRS. Specify its source CRS.")
    if layer.GetNextFeature() is None:
        raise ValueError("The selected layer has no features.")
    layer.ResetReading()
    name = layer.GetName()
    args = ["-f", "PMTiles", "-nln", "data", "-dsco", "MINZOOM=0", "-dsco", "MAXZOOM=14"]
    if options.get("crsOverride"):
        args += ["-s_srs", options["crsOverride"]]
    converted = gdal.VectorTranslate(str(output), data, options=gdal.VectorTranslateOptions(options=args, layers=[name]))
    if converted is None:
        raise ValueError("Vector conversion failed.")
    converted = None
    validate_pmtiles(output)


def validate_pmtiles(output):
    data = ogr.Open(str(output), 0)
    if not data or data.GetLayerCount() != 1 or data.GetLayer(0).GetNextFeature() is None:
        raise ValueError("The prepared PMTiles has no displayable features.")
    data = None
