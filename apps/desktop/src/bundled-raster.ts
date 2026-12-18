import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  access,
  lstat,
  mkdir,
  open,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
const execute = promisify(execFile);
async function hashFile(path: string) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}
export function rasterEnvironment(prefix: string): Record<string, string> {
  const windows = process.platform === "win32";
  return {
    CONDA_PREFIX: prefix,
    PYTHONNOUSERSITE: "1",
    PYTHONDONTWRITEBYTECODE: "1",
    GDAL_DATA: join(prefix, windows ? "Library/share/gdal" : "share/gdal"),
    PROJ_DATA: join(prefix, windows ? "Library/share/proj" : "share/proj"),
    PATH: [
      ...(windows
        ? [prefix, join(prefix, "Library/bin"), join(prefix, "Scripts")]
        : [join(prefix, "bin")]),
      process.env.PATH ?? "",
    ].join(windows ? ";" : ":"),
  };
}
/** An app-owned archive is unpacked offline to a stable, versioned prefix. */
export class BundledRaster {
  #pending: Promise<string> | null = null;
  constructor(
    private options: {
      resources: string;
      tools: string;
      lockSha256?: string;
      run?: (
        executable: string,
        args: string[],
        env?: Record<string, string>,
      ) => Promise<unknown>;
    },
  ) {}
  async prepare(
    signal?: AbortSignal,
    trackedRun?: NonNullable<BundledRaster["options"]["run"]>,
  ): Promise<string> {
    signal?.throwIfAborted();
    if (!this.#pending)
      this.#pending = this.#prepare(signal, trackedRun).catch((cause) => {
        this.#pending = null;
        throw cause;
      });
    return this.#pending;
  }
  async #prepare(
    signal?: AbortSignal,
    trackedRun?: NonNullable<BundledRaster["options"]["run"]>,
  ): Promise<string> {
    const { resources, tools } = this.options;
    const manifest = JSON.parse(
      await readFile(join(resources, "bundle.json"), "utf8"),
    );
    if (
      manifest.version !== 1 ||
      manifest.platform !== `${process.platform}-${process.arch}`
    )
      throw Error("Bundled raster platform does not match this application.");
    if (
      this.options.lockSha256 &&
      manifest.lockSha256 !== this.options.lockSha256
    )
      throw Error("Bundled raster lock digest mismatch.");
    const unpacker =
      process.platform === "win32" ? "pixi-unpack.exe" : "pixi-unpack";
    for (const name of ["environment.tar", unpacker]) {
      const file = join(resources, name);
      const info = await lstat(file);
      if (
        !info.isFile() ||
        info.isSymbolicLink() ||
        (await hashFile(file)) !== manifest.files?.[name]
      )
        throw Error(`Bundled raster digest mismatch: ${name}`);
    }
    const key = manifest.files["environment.tar"];
    const directory = join(tools, `bundled-raster-${key}`);
    await mkdir(tools, { recursive: true });
    const directoryInfo = await lstat(directory).catch(() => null);
    if (directoryInfo?.isSymbolicLink())
      throw Error("Invalid bundled raster directory.");
    const prefix = join(directory, "env");
    const python = join(
      prefix,
      process.platform === "win32" ? "python.exe" : "bin/python",
    );
    try {
      if ((await readFile(join(directory, ".ready"), "utf8")) === key) {
        await access(python);
        return prefix;
      }
    } catch {}
    const lockPath = join(tools, `.bundled-raster-${key}.lock`);
    // A partial lock may be left by a crash before the PID write. Never
    // reclaim a fresh unknown owner or a live PID based on age alone.
    try {
      const info = await lstat(lockPath);
      if (!info.isFile() || info.isSymbolicLink())
        throw Error("Invalid raster setup lock.");
      const pid = Number(await readFile(lockPath, "utf8"));
      const knownOwner = Number.isInteger(pid) && pid > 0;
      let dead = false;
      if (knownOwner) {
        try {
          process.kill(pid, 0);
        } catch (cause) {
          dead = (cause as NodeJS.ErrnoException).code === "ESRCH";
        }
      }
      if (dead || (!knownOwner && Date.now() - info.mtimeMs > 120_000))
        await rm(lockPath);
    } catch (cause) {
      if ((cause as NodeJS.ErrnoException).code !== "ENOENT") throw cause;
    }
    const lock = await open(lockPath, "wx").catch(() => {
      throw Error(
        "Raster tools are being prepared in another app window. Try again shortly.",
      );
    });
    try {
      await lock.writeFile(String(process.pid));
      await rm(directory, { recursive: true, force: true });
      await mkdir(directory);
      const run: (
        exe: string,
        args: string[],
        env?: Record<string, string>,
      ) => Promise<unknown> =
        trackedRun ??
        this.options.run ??
        ((exe, args, env) =>
          execute(exe, args, {
            env: { ...process.env, ...env },
            signal,
            timeout: 300_000,
            maxBuffer: 4 * 1024 * 1024,
          }));
      signal?.throwIfAborted();
      await run(join(resources, unpacker), [
        "--output-directory",
        directory,
        join(resources, "environment.tar"),
      ]);
      await access(python);
      await run(
        python,
        [
          "-c",
          manifest.capability === "pointcloud"
            ? "import pdal, pydantic"
            : manifest.capability === "multidim"
              ? "import xarray, h5netcdf, netCDF4, rasterio, rio_cogeo, pydantic"
              : "import rasterio, rio_cogeo, pydantic; from osgeo import gdal",
        ],
        rasterEnvironment(prefix),
      );
      signal?.throwIfAborted();
      await writeFile(join(directory, ".ready"), key);
      return prefix;
    } catch (cause) {
      await rm(directory, { recursive: true, force: true });
      throw cause;
    } finally {
      await lock.close();
      await rm(lockPath, { force: true });
    }
  }
}
