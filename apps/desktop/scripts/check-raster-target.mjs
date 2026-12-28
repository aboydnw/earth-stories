import { readFile } from "node:fs/promises";
import { join } from "node:path";
/** Fail packaging instead of silently shipping native code for another CPU. */
export default async function checkRasterTarget(context) {
  const arch = { 0: "ia32", 1: "x64", 2: "armv7l", 3: "arm64", 4: "universal" }[
    context.arch
  ];
  for (const capability of ["raster", "multidim", "pointcloud"]) {
    const manifest = JSON.parse(
      await readFile(
        join(
          context.packager.projectDir,
          `build/resources/conversion/${capability}/bundle.json`,
        ),
        "utf8",
      ),
    );
    if (manifest.platform !== `${context.electronPlatformName}-${arch}`)
      throw Error(
        `${capability} bundle ${manifest.platform} does not match ${context.electronPlatformName}-${arch}. Set EARTH_STORIES_RASTER_PLATFORM to the matching conda platform and rebuild resources.`,
      );
  }
}
