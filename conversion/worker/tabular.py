"""Bounded previews and streaming geometry construction for CSV/TSV."""
import csv
import math
from pathlib import Path


def rows(path):
    stream = path.open(encoding="utf-8-sig", newline="")
    reader = csv.DictReader(stream, delimiter="\t" if path.suffix.lower() == ".tsv" else ",", strict=True)
    columns = reader.fieldnames or []
    if not columns or len(set(columns)) != len(columns) or any(not c for c in columns):
        stream.close()
        raise ValueError("The table needs unique nonempty column names.")
    return stream, reader, columns


def inspect_table(path):
    stream, reader, columns = rows(path)
    try:
        from itertools import islice
        preview = list(islice(reader, 5))
        if any(None in row for row in preview):
            raise ValueError("A table row has more values than column names.")
        return {"format": path.suffix[1:], "columns": columns, "preview": preview}
    finally:
        stream.close()


def prepare_table(path, output, options):
    from osgeo import ogr, osr
    ogr.UseExceptions()
    stream, reader, columns = rows(path)
    data = None
    try:
        if options["kind"] == "table-only":
            with output.open("w", encoding="utf-8", newline="") as dest:
                writer = csv.DictWriter(dest, fieldnames=columns)
                writer.writeheader()
                for row in reader:
                    writer.writerow(row)
            return
        mapping = options["geometry"]
        selected = [mapping["column"]] if mapping["mode"] == "wkt" else [mapping["xColumn"], mapping["yColumn"]]
        if any(name not in columns for name in selected) or len(selected) != len(set(selected)):
            raise ValueError("Choose valid, distinct geometry columns.")
        spatial = osr.SpatialReference()
        spatial.SetFromUserInput(mapping["crs"])
        spatial.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
        data = ogr.GetDriverByName("GPKG").CreateDataSource(str(output))
        layer = data.CreateLayer("data", spatial, ogr.wkbUnknown)
        # Text attributes preserve identifiers and decimal strings exactly.
        for name in columns:
            layer.CreateField(ogr.FieldDefn(name, ogr.OFTString))
        layer.StartTransaction()
        count = 0
        for index, row in enumerate(reader, 2):
            try:
                if None in row or any(value is None for value in row.values()):
                    raise ValueError("Wrong number of columns")
                if mapping["mode"] == "wkt":
                    geometry = ogr.CreateGeometryFromWkt(row[mapping["column"]])
                else:
                    x, y = float(row[selected[0]]), float(row[selected[1]])
                    if not math.isfinite(x) or not math.isfinite(y):
                        raise ValueError("Nonfinite coordinate")
                    if spatial.IsGeographic() and (not -180 <= x <= 180 or not -90 <= y <= 90):
                        raise ValueError("Coordinate outside longitude/latitude bounds")
                    geometry = ogr.Geometry(ogr.wkbPoint)
                    geometry.AddPoint_2D(x, y)
                if geometry is None or geometry.IsEmpty() or not geometry.IsValid():
                    raise ValueError("Missing or invalid geometry")
                feature = ogr.Feature(layer.GetLayerDefn())
                for name in columns:
                    feature.SetField(name, row[name])
                feature.SetGeometry(geometry)
                layer.CreateFeature(feature)
                count += 1
            except Exception as error:
                raise ValueError(f"Invalid geometry or values at row {index}: {error}") from error
        layer.CommitTransaction()
        data = None
        if count == 0:
            raise ValueError("The table has no geometry rows.")
    finally:
        data = None
        stream.close()
