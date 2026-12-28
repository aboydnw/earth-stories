"""GPX geography without fabricated observed timestamps."""
import json
import math
import xml.etree.ElementTree as ET
from datetime import datetime


def read_gpx(path):
    if path.stat().st_size > 128 * 1024**2:
        raise ValueError("GPX exceeds the 128 MiB parsing limit.")
    text = path.read_bytes()
    if b"<!DOCTYPE" in text.upper() or b"<!ENTITY" in text.upper():
        raise ValueError("XML declarations are not supported.")
    root = ET.fromstring(text)
    def tag(e): return e.tag.split("}")[-1]
    def point(e):
        x, y = float(e.attrib["lon"]), float(e.attrib["lat"])
        if not math.isfinite(x) or not math.isfinite(y) or not -180 <= x <= 180 or not -90 <= y <= 90:
            raise ValueError("Invalid GPX coordinate")
        values = {tag(child): child.text for child in e}
        return [x, y], values
    parents = {child: parent for parent in root.iter() for child in parent}
    features, tracks = [], []
    for element in root.iter():
        kind = tag(element)
        if kind not in ("trkseg", "rte", "wpt"):
            continue
        points = [point(element)] if kind == "wpt" else [point(child) for child in element if tag(child) in ("trkpt", "rtept")]
        if not points: continue
        coords = [p[0] for p in points]
        owner = parents.get(element) if kind == "trkseg" else element
        metadata = {tag(child): child.text for child in owner if tag(child) in ("name", "desc", "cmt", "type", "number", "sym")}
        props = {**metadata, "point_metadata": json.dumps([p[1] for p in points]), "content": kind, "elevations": json.dumps([p[1].get("ele") for p in points])}
        geometry = {"type": "Point", "coordinates": coords[0]} if len(coords) == 1 else {"type": "LineString", "coordinates": coords}
        features.append({"type": "Feature", "geometry": geometry, "properties": props})
        if kind == "trkseg" and len(coords) >= 2:
            times = []
            try:
                for _, values in points:
                    parsed = datetime.fromisoformat(values.get("time", "").replace("Z", "+00:00"))
                    if parsed.tzinfo is None: raise ValueError("Missing timezone")
                    times.append(parsed.timestamp())
                if any(b <= a for a, b in zip(times, times[1:])): raise ValueError("Non-increasing timestamps")
            except (ValueError, TypeError):
                times = []
            tracks.append({"path": coords, "timestamps": times})
    if not features: raise ValueError("GPX contains no tracks, routes or waypoints.")
    return features, tracks


def inspect_gpx(path):
    features, tracks = read_gpx(path)
    timed = bool(tracks) and all(track["timestamps"] for track in tracks)
    return {"format": "gpx", "timed": timed, "warnings": ["Timed playback includes track segments only; routes and waypoints remain available in the static map."] if timed else ["Use a static map: not all track points have valid increasing timestamps."]}


def prepare_gpx(path, output, options):
    features, tracks = read_gpx(path)
    if options["mode"] == "timed":
        if not tracks or not all(t["timestamps"] for t in tracks):
            raise ValueError("Timed playback requires valid increasing timestamps for every track point.")
        output.write_text(json.dumps({"tracks": tracks}))
    else:
        from vector import prepare_vector_map
        scratch = output.with_suffix(".geojson")
        try:
            scratch.write_text(json.dumps({"type": "FeatureCollection", "features": features}))
            prepare_vector_map(scratch, output, {})
        finally:
            scratch.unlink(missing_ok=True)
