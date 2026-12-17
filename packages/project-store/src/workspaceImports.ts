import { randomUUID } from "node:crypto";
import {
  mkdir,
  open,
  readFile,
  readdir,
  realpath,
  rename,
  rm,
  lstat,
  statfs,
} from "node:fs/promises";
import { join, relative, isAbsolute } from "node:path";
import {
  datasetImportSchema,
  datasetImportOptionsSchema,
  datasetInspectionSchema,
  rawDatasetFormat,
  createDefaultSourceProvenance,
  projectSourceSchema,
  type DatasetImport,
  type ProjectSource,
} from "@earth-stories/story-schema";
import { acquireWriteLock } from "./writeLock.js";

function contained(root: string, path: string) {
  const r = relative(root, path);
  if (!r || r.startsWith("..") || isAbsolute(r))
    throw Error("Import points outside the library");
  return path;
}
/** Durable raw inputs are not ProjectSources until a verified representation is committed. */
export class WorkspaceImports {
  constructor(readonly root: string) {}
  private async library() {
    await mkdir(this.root, { recursive: true });
    const root = await realpath(this.root);
    const dir = join(root, ".data-library");
    await mkdir(dir, { recursive: true });
    return contained(root, await realpath(dir));
  }
  private async directory(id: string) {
    if (!/^[a-f0-9-]{36}$/.test(id)) throw Error("Invalid import ID");
    const root = await this.library();
    return contained(root, await realpath(join(root, id)));
  }
  private async json(dir: string, name: string, value: unknown) {
    const temp = join(dir, `.record-${randomUUID()}`);
    try {
      const f = await open(temp, "wx", 0o600);
      try {
        await f.writeFile(JSON.stringify(value));
        await f.sync();
      } finally {
        await f.close();
      }
      await rename(temp, join(dir, name));
    } finally {
      await rm(temp, { force: true });
    }
  }
  async read(id: string): Promise<DatasetImport> {
    const dir = await this.directory(id);
    const path = contained(dir, await realpath(join(dir, "import.json")));
    const item = datasetImportSchema.parse(
      JSON.parse(await readFile(path, "utf8")),
    );
    if (item.id !== id) throw Error("Import ID mismatch");
    return item;
  }
  async exists(id: string) {
    try {
      await this.read(id);
      return true;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw e;
    }
  }
  /** Check one dataset without scanning the library on every tile request. */
  async isPending(id: string): Promise<boolean> {
    if (!(await this.exists(id))) return false;
    const dir = await this.directory(id);
    try {
      await lstat(join(dir, "source.json"));
      return false;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return true;
      throw error;
    }
  }
  async list() {
    const dir = await this.library();
    const items: DatasetImport[] = [];
    for (const e of await readdir(dir)) {
      if (!/^[a-f0-9-]{36}$/.test(e)) continue;
      try {
        if (await this.exists(e)) {
          const d = await this.directory(e);
          try {
            await lstat(join(d, "source.json"));
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
            items.push(await this.read(e));
          }
        }
      } catch {
        /* Invalid entries are reported by WorkspaceDataStore.list, never exposed as maps. */
      }
    }
    return items;
  }
  async importFile(
    filename: string,
    chunks: AsyncIterable<Uint8Array>,
    maxBytes: number,
  ) {
    const format = rawDatasetFormat(filename, Number.MAX_SAFE_INTEGER);
    if (!format) throw Error("Unsupported raw format");
    const library = await this.library();
    const id = randomUUID();
    const dir = join(library, `.pending-${id}`);
    await mkdir(dir);
    try {
      const originalFile = `original.${format}`;
      const f = await open(join(dir, originalFile), "wx", 0o600);
      let sizeBytes = 0;
      try {
        for await (const chunk of chunks) {
          sizeBytes += chunk.byteLength;
          if (sizeBytes > maxBytes)
            throw Error("Dataset exceeds the local import limit");
          await f.writeFile(chunk);
        }
        await f.sync();
      } finally {
        await f.close();
      }
      const item = datasetImportSchema.parse({
        version: 1,
        kind: "dataset-import",
        id,
        label: filename,
        format,
        sizeBytes,
        originalFile,
      });
      await this.json(dir, "import.json", item);
      await rename(dir, join(library, id));
      return item;
    } catch (e) {
      await rm(dir, { recursive: true, force: true });
      throw e;
    }
  }
  private async locked<T>(id: string, work: (dir: string) => Promise<T>) {
    const dir = await this.directory(id);
    const lockPath = join(dir, ".write.lock");
    const lock = await acquireWriteLock(lockPath, {
      recoverDeadOwner: true,
      busyMessage: "This dataset is busy. Wait for preparation to stop.",
      invalidMessage: "Invalid import lock",
    });
    try {
      return await work(dir);
    } finally {
      await lock.close();
      await rm(lockPath, { force: true });
    }
  }
  async inspect(id: string, value: unknown) {
    return this.locked(id, async (dir) => {
      const item = await this.read(id);
      item.inspection = datasetInspectionSchema.parse(value);
      await this.json(dir, "import.json", item);
      return item;
    });
  }
  async configure(id: string, value: unknown) {
    return this.locked(id, async (dir) => {
      const item = await this.read(id);
      const options = datasetImportOptionsSchema.parse(value);
      const formats: Record<string, string[]> = {
        table: ["csv", "tsv"],
        "table-only": ["csv", "tsv"],
        vector: ["gpkg", "kml", "kmz", "fgb", "geojson", "json"],
        "raster-table": ["gpkg"],
        gpx: ["gpx"],
        array: ["nc", "nc4", "netcdf", "h5", "hdf5"],
        pointcloud: ["las", "laz"],
      };
      if (!formats[options.kind].includes(item.format))
        throw Error("Configuration does not match this input");
      item.options = options;
      await this.json(dir, "import.json", item);
      return item;
    });
  }
  async original(id: string) {
    const item = await this.read(id);
    const dir = await this.directory(id);
    return {
      path: contained(dir, await realpath(join(dir, item.originalFile))),
      filename: item.label,
    };
  }
  async prepare(
    id: string,
    target: "pmtiles" | "cog" | "copc" | "trajectory" | "csv",
    convert: (input: string, output: string) => Promise<string>,
    signal: AbortSignal,
  ): Promise<ProjectSource> {
    return this.locked(id, async (dir) => {
      // A dead worker can leave a staging directory; only remove it while owning the dataset lock.
      for (const entry of await readdir(dir)) {
        if (/^\.pending-[a-f0-9-]{36}$/.test(entry))
          await rm(join(dir, entry), { recursive: true, force: true });
      }
      const item = await this.read(id);
      const ready = join(dir, "source.json");
      try {
        return projectSourceSchema.parse(
          JSON.parse(
            await readFile(contained(dir, await realpath(ready)), "utf8"),
          ),
        );
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      }
      const space = await statfs(dir);
      if (space.bavail * space.bsize < item.sizeBytes * 3)
        throw Error(
          "Not enough working disk space. Allow at least three times the original size for preparation.",
        );
      const extension = {
        pmtiles: "pmtiles",
        cog: "tif",
        copc: "laz",
        trajectory: "json",
        csv: "csv",
      }[target];
      const filename = `prepared.${extension}`;
      const stage = join(dir, `.pending-${randomUUID()}`);
      await mkdir(stage);
      try {
        signal.throwIfAborted();
        const output = join(stage, filename);
        const transformation = await convert(
          (await this.original(id)).path,
          output,
        );
        signal.throwIfAborted();
        const info = await lstat(output);
        if (!info.isFile() || info.isSymbolicLink() || info.size === 0)
          throw Error("Prepared output is missing or invalid");
        const locator = `workspace-data/${id}/${filename}`;
        const source = projectSourceSchema.parse({
          id,
          label: item.label,
          kind: target,
          sizeBytes: info.size,
          delivery: "included",
          attribution: null,
          provenance: {
            ...createDefaultSourceProvenance(),
            transformations: [transformation],
          },
          ...(target === "csv" ? { path: locator } : { locator }),
          ...(target === "pmtiles" ? { tileType: "vector" } : {}),
          ...(target === "trajectory" ? { trailLength: 600 } : {}),
          ...(target === "copc"
            ? { colorMode: "elevation", pointSize: 2 }
            : {}),
        });
        await this.json(stage, "source.json", source);
        await rename(output, join(dir, filename));
        await rename(join(stage, "source.json"), ready);
        return source;
      } finally {
        await rm(stage, { recursive: true, force: true });
      }
    });
  }
  async removePending(
    id: string,
    usage: () => Promise<string[]> = async () => [],
  ) {
    let trash: string | undefined;
    await this.locked(id, async (dir) => {
      try {
        await lstat(join(dir, "source.json"));
        throw Error("Use dataset deletion for prepared data");
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      }
      const { acquireLibraryReferenceLock } =
        await import("./workspaceData.js");
      const release = await acquireLibraryReferenceLock(this.root);
      try {
        const names = await usage();
        if (names.length)
          throw Error(
            `Remove this dataset from these stories before deleting it: ${names.join(", ")}.`,
          );
        trash = join(await this.library(), `.deleted-${randomUUID()}`);
        await rename(dir, trash);
      } finally {
        await release();
      }
    });
    if (trash) await rm(trash, { recursive: true, force: true });
  }
}
