import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { bundleRaster } from "./bundle-raster.mjs";
const bundle = await bundleRaster();
const multidim = await bundleRaster(undefined, "multidim");
const pointcloud = await bundleRaster(undefined, "pointcloud");
execFileSync(
  process.execPath,
  [
    fileURLToPath(new URL("./stage-resources.mjs", import.meta.url)),
    "--raster-bundle",
    bundle,
    "--multidim-bundle",
    multidim,
    "--pointcloud-bundle",
    pointcloud,
  ],
  { stdio: "inherit" },
);
