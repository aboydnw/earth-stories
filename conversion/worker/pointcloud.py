"""Bounded point-cloud metadata, COPC detection and staged PDAL conversion."""
import json
import shutil
import struct
import subprocess


def summary(path, copc=False):
    result=subprocess.run(["pdal","info","--summary", "--driver", "readers.copc" if copc else "readers.las", str(path)],capture_output=True,text=True,check=True,timeout=120)
    if len(result.stdout)>8*1024**2:raise ValueError("Point-cloud metadata exceeds 8 MiB.")
    return json.loads(result.stdout)["summary"]


def is_copc(path):
    with path.open("rb") as stream:
        header=stream.read(375)
        if len(header)<227 or header[:4]!=b"LASF":raise ValueError("Not a LAS/LAZ file.")
        point_format=header[104]&63
        if point_format in (4,5,9,10):raise ValueError("Waveform point records are not supported by COPC conversion.")
        size=struct.unpack_from("<H",header,94)[0]
        count=struct.unpack_from("<I",header,100)[0]
        if count>10000:raise ValueError("Too many point-cloud metadata records.")
        stream.seek(size)
        vlr=stream.read(54)
        return bool(count and len(vlr)==54 and vlr[2:18].rstrip(b"\0")==b"copc" and struct.unpack_from("<H",vlr,18)[0]==1 and struct.unpack_from("<H",vlr,20)[0]==160)


def inspect_cloud(path):
    copc=is_copc(path)
    info=summary(path, copc)
    return {"format":path.suffix[1:],"copc":copc,"warnings":[f"{info.get('num_points','Unknown')} points. Conversion retains supported dimensions; the original remains authoritative."]}


def prepare_cloud(path,output,options):
    copc=is_copc(path)
    before=summary(path, copc)
    srs=before.get("srs",{})
    if not srs.get("wkt") and not srs.get("compoundwkt") and not options.get("crsOverride"):
        raise ValueError("Point cloud has no CRS. Supply its source CRS.")
    if copc and not options.get("crsOverride"):
        shutil.copyfile(path,output)
    else:
        reader={"type":"readers.las","filename":str(path)}
        if options.get("crsOverride"):reader["override_srs"]=options["crsOverride"]
        pipeline={"pipeline":[reader,{"type":"writers.copc","filename":str(output),"forward":"all","extra_dims":"all"}]}
        subprocess.run(["pdal","pipeline","--stdin"],input=json.dumps(pipeline),text=True,check=True,capture_output=True)
    if not is_copc(output):raise ValueError("Prepared file has no valid COPC header.")
    after=summary(output, True)
    if before.get("num_points")!=after.get("num_points"):raise ValueError("Point count changed during conversion.")
    # The spatial index may reorder points, but bounds must remain within LAS quantization.
    for axis in ("X", "Y", "Z"):
        a = before.get("bounds", {})
        b = after.get("bounds", {})
        for bound in ("min", "max"):
            key = f"{bound}{axis.lower()}"
            av = a.get(key, a.get(axis, {}).get(bound))
            bv = b.get(key, b.get(axis, {}).get(bound))
            if av is None or bv is None or abs(av - bv) > 0.01:
                raise ValueError("Point-cloud bounds changed or could not be verified.")
    if not options.get("crsOverride") and before.get("srs", {}).get("wkt") != after.get("srs", {}).get("wkt"):
        from pyproj import CRS
        if CRS.from_wkt(before["srs"]["wkt"]) != CRS.from_wkt(after["srs"]["wkt"]):
            raise ValueError("Point-cloud CRS changed during conversion.")
