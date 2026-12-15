import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { bundleRaster } from "./bundle-raster.mjs";
const bundle = await bundleRaster();
execFileSync(
  process.execPath,
  [
    fileURLToPath(new URL("./stage-resources.mjs", import.meta.url)),
    "--raster-bundle",
    bundle,
  ],
  { stdio: "inherit" },
);
