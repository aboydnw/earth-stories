import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import type { ConversionCapability } from "@earth-stories/story-schema";
const execute = promisify(execFile);
const imports: Record<ConversionCapability, string> = {
  core: "import pydantic",
  vector: "import duckdb, pyarrow; from osgeo import gdal",
  raster: "import rasterio, rio_cogeo; from osgeo import gdal",
  multidim: "import xarray, rasterio, netCDF4, h5netcdf, zarr",
  pointcloud: "import pdal",
};
/** Probe installed tools without allowing Pixi to install or change the lock. */
export function createEnvironmentReadiness(
  root: string,
  probe: (capability: ConversionCapability) => Promise<unknown> = (
    capability,
  ) =>
    execute(
      pixiExecutable,
      [
        "run",
        "--manifest-path",
        join(root, "pixi.toml"),
        "--locked",
        "--no-install",
        "-e",
        capability,
        "python",
        "-c",
        imports[capability],
      ],
      { cwd: root, timeout: 60_000, maxBuffer: 1024 * 1024 },
    ),
  pixiExecutable = join(
    root,
    ".earth-stories/bin",
    process.platform === "win32" ? "pixi.exe" : "pixi",
  ),
) {
  const verified = new Map<ConversionCapability, string>();
  return async (capability: ConversionCapability): Promise<boolean> => {
    try {
      const prefix = join(root, ".pixi/envs", capability);
      const [manifest, lock, history, python] = await Promise.all([
        readFile(join(root, "pixi.toml")),
        readFile(join(root, "pixi.lock")),
        stat(join(prefix, "conda-meta/history")),
        stat(
          join(
            prefix,
            process.platform === "win32" ? "python.exe" : "bin/python",
          ),
        ),
      ]);
      if (!history.isFile() || !python.isFile()) return false;
      const signature = createHash("sha256")
        .update(manifest)
        .update(lock)
        .update(`${history.mtimeMs}:${python.mtimeMs}`)
        .digest("hex");
      if (verified.get(capability) === signature) return true;
      await probe(capability);
      verified.set(capability, signature);
      return true;
    } catch {
      verified.delete(capability);
      return false;
    }
  };
}
