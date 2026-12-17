import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  chmod,
  copyFile,
  mkdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const execute = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const pins = JSON.parse(
  await readFile(new URL("./pixi-pack-assets.json", import.meta.url), "utf8"),
);
const targets = {
  "linux-64": ["linux-x64", "x86_64-unknown-linux-musl"],
  "osx-64": ["darwin-x64", "x86_64-apple-darwin"],
  "osx-arm64": ["darwin-arm64", "aarch64-apple-darwin"],
  "win-64": ["win32-x64", "x86_64-pc-windows-msvc.exe"],
};
export async function hashFile(file) {
  const hash = createHash("sha256");
  for await (const part of createReadStream(file)) hash.update(part);
  return hash.digest("hex");
}
export async function bundleRaster(
  platform = process.env.EARTH_STORIES_RASTER_PLATFORM ??
    Object.keys(targets).find(
      (k) => targets[k][0] === `${process.platform}-${process.arch}`,
    ),
  capability = "raster",
) {
  if (!targets[platform])
    throw Error(`Unsupported raster bundle platform: ${platform}`);
  const host = Object.values(targets).find(
    (v) => v[0] === `${process.platform}-${process.arch}`,
  );
  if (!host) throw Error("Unsupported raster bundler host");
  if (!["raster", "multidim", "pointcloud"].includes(capability))
    throw Error("Unsupported bundle capability");
  const output = join(root, `apps/desktop/build/${capability}`, platform);
  const cache = join(root, "apps/desktop/build/raster-cache");
  await mkdir(cache, { recursive: true });
  async function binary(name) {
    const pin = pins.assets[name];
    const file = join(cache, name);
    if ((await hashFile(file).catch(() => null)) !== pin.sha256) {
      const response = await fetch(pin.url);
      if (!response.ok)
        throw Error(`Cannot download ${name}: ${response.status}`);
      const data = Buffer.from(await response.arrayBuffer());
      if (createHash("sha256").update(data).digest("hex") !== pin.sha256)
        throw Error(`Checksum mismatch: ${name}`);
      await writeFile(file, data);
    }
    await chmod(file, 0o755);
    return file;
  }
  const pack = await binary(`pixi-pack-${host[1]}`);
  const unpack = await binary(`pixi-unpack-${targets[platform][1]}`);
  const lockSha256 = await hashFile(join(root, "pixi.lock"));
  const manifestSha256 = await hashFile(join(root, "pixi.toml"));
  try {
    const old = JSON.parse(await readFile(join(output, "bundle.json"), "utf8"));
    if (
      old.packVersion === pins.version &&
      (await hashFile(
        join(output, platform === "win-64" ? "pixi-unpack.exe" : "pixi-unpack"),
      )) === (await hashFile(unpack)) &&
      old.lockSha256 === lockSha256 &&
      old.manifestSha256 === manifestSha256 &&
      old.platform === targets[platform][0] &&
      (await hashFile(join(output, "environment.tar"))) ===
        old.files["environment.tar"]
    )
      return output;
  } catch {}
  const temporary = `${output}.tmp`;
  await rm(temporary, { recursive: true, force: true });
  await mkdir(temporary, { recursive: true });
  try {
    await execute(
      pack,
      [
        "--environment",
        capability,
        "--platform",
        platform,
        "--output-file",
        join(temporary, "environment.tar"),
        "--use-cache",
        join(cache, "packages"),
        join(root, "pixi.toml"),
      ],
      { maxBuffer: 8 * 1024 * 1024, timeout: 600_000 },
    );
    if ((await hashFile(join(root, "pixi.lock"))) !== lockSha256)
      throw Error("Raster pack changed the locked environment");
    const unpackName =
      platform === "win-64" ? "pixi-unpack.exe" : "pixi-unpack";
    await copyFile(unpack, join(temporary, unpackName));
    await chmod(join(temporary, unpackName), 0o755);
    const files = {};
    for (const name of ["environment.tar", unpackName])
      files[name] = await hashFile(join(temporary, name));
    await writeFile(
      join(temporary, "bundle.json"),
      JSON.stringify(
        {
          version: 1,
          capability,
          platform: targets[platform][0],
          lockSha256,
          manifestSha256,
          packVersion: pins.version,
          files,
        },
        null,
        2,
      ) + "\n",
    );
    await writeFile(
      join(temporary, "NOTICES.txt"),
      `${capability} environment packages are pinned in the adjacent pixi.lock. The archive retains the original conda packages, including their info/licenses and package metadata.\nPixi-pack and pixi-unpack: BSD-3-Clause, Copyright (c) QuantCo contributors. See PIXI_PACK_LICENSE.\n`,
    );
    const licenseResponse = await fetch(
      "https://raw.githubusercontent.com/Quantco/pixi-pack/v0.7.12/LICENSE",
    );
    if (!licenseResponse.ok) throw Error("Missing pixi-pack license");
    await writeFile(
      join(temporary, "PIXI_PACK_LICENSE"),
      await licenseResponse.text(),
    );
    await rm(output, { recursive: true, force: true });
    await rename(temporary, output);
    return output;
  } catch (cause) {
    await rm(temporary, { recursive: true, force: true });
    throw cause;
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  console.log(await bundleRaster());
