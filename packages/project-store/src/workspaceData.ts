import { WorkspaceImports } from "./workspaceImports.js";
import { acquireWriteLock } from "./writeLock.js";
import { constants } from "node:fs";
import { randomUUID } from "node:crypto";
import {
  mkdir,
  copyFile,
  open,
  readFile,
  writeFile,
  readdir,
  realpath,
  rename,
  lstat,
  rm,
} from "node:fs/promises";
import {
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
  extname,
} from "node:path";
import {
  createDefaultSourceProvenance,
  projectSourceSchema,
  type ProjectSource,
} from "@earth-stories/story-schema";

const ID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
function inside(root: string, target: string) {
  const path = relative(root, target);
  return path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path);
}
export function workspaceDataLocator(source: ProjectSource): string {
  return "path" in source ? source.path : source.locator;
}
const CONNECTION_MESSAGE =
  "Use a public HTTP(S) connection without credentials.";
function assertPublicHttpLocator(locator: string): void {
  let url: URL;
  try {
    url = new URL(locator);
  } catch {
    throw new Error(CONNECTION_MESSAGE);
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw new Error(CONNECTION_MESSAGE);
}
/** Serializes library deletion against project reference commits. */
export async function acquireLibraryReferenceLock(
  root: string,
): Promise<() => Promise<void>> {
  const path = join(root, ".data-references.lock");
  const busyMessage = "Workspace data is being updated. Try again in a moment.";
  const deadline = Date.now() + 1500;
  let lock;
  for (;;) {
    try {
      lock = await acquireWriteLock(path, {
        recoverDeadOwner: true,
        busyMessage,
        invalidMessage: "Invalid workspace data lock.",
      });
      break;
    } catch (cause) {
      if (
        Date.now() >= deadline ||
        !(cause instanceof Error) ||
        (cause.message !== busyMessage &&
          (cause as NodeJS.ErrnoException).code !== "ENOENT")
      )
        throw cause;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }
  return async () => {
    await lock.close();
    await rm(path, { force: true });
  };
}

/** Resolve only local project files or the explicit managed library namespace. */
export async function resolveProjectAsset(
  projectDirectory: string,
  locator: string,
  message = "Asset points outside the project workspace",
): Promise<string> {
  let root = resolve(projectDirectory);
  let path = locator;
  if (locator.startsWith("workspace-data/")) {
    const parts = locator.split("/");
    if (
      parts.length !== 3 ||
      !ID.test(parts[1]) ||
      !/^(data\.(geojson|json|tif|tiff|pmtiles|parquet|zip)|prepared\.(tif|pmtiles|laz|json|csv))$/.test(
        parts[2],
      )
    )
      throw new Error("Invalid workspace data reference");
    const workspace = await realpath(dirname(root));
    root = await realpath(join(workspace, ".data-library"));
    if (!inside(workspace, root)) throw new Error(message);
    path = `${parts[1]}/${parts[2]}`;
  }
  const candidate = resolve(root, path);
  if (!inside(root, candidate) || candidate === root) throw new Error(message);
  const [canonicalRoot, canonicalFile] = await Promise.all([
    realpath(root),
    realpath(candidate),
  ]);
  if (!inside(canonicalRoot, canonicalFile)) throw new Error(message);
  return canonicalFile;
}

/** Immutable files with validated, atomically replaced source metadata. */
export class WorkspaceDataStore {
  readonly root: string;
  constructor(workspace: string) {
    this.root = resolve(workspace);
  }
  private async directory() {
    await mkdir(this.root, { recursive: true });
    const root = await realpath(this.root);
    const library = join(root, ".data-library");
    await mkdir(library, { recursive: true });
    if (!inside(root, await realpath(library)))
      throw new Error("Data library points outside the workspace");
    return library;
  }
  async list(): Promise<{
    sources: ProjectSource[];
    invalidEntries: { id: string; reason: string }[];
  }> {
    const directory = await this.directory();
    const entries = await readdir(directory, { withFileTypes: true });
    const pendingImports = new Set(
      (await new WorkspaceImports(this.root).list()).map((item) => item.id),
    );
    const ids = entries
      .filter((e) => ID.test(e.name) && !pendingImports.has(e.name))
      .map((e) => e.name)
      .sort();
    const results = await Promise.allSettled(ids.map((id) => this.read(id)));
    const sources: ProjectSource[] = [];
    const invalidEntries: { id: string; reason: string }[] = [];
    results.forEach((result, index) => {
      if (result.status === "fulfilled") sources.push(result.value);
      else
        invalidEntries.push({
          id: ids[index],
          reason:
            "Dataset record is missing, invalid, or outside the workspace.",
        });
    });
    return { sources, invalidEntries };
  }

  async read(id: string): Promise<ProjectSource> {
    if (!ID.test(id)) throw new Error("Invalid dataset ID");
    const directory = await this.directory();
    const file = await realpath(join(directory, id, "source.json"));
    if (!inside(directory, file))
      throw new Error("Dataset points outside the library");
    const source = projectSourceSchema.parse(
      JSON.parse(await readFile(file, "utf8")),
    );
    if (source.id !== id) throw new Error("Dataset ID mismatch");
    return source;
  }
  async update(id: string, value: unknown): Promise<ProjectSource> {
    if (!ID.test(id)) throw new Error("Invalid dataset ID");
    const library = await this.directory();
    const directory = await realpath(join(library, id));
    if (!inside(library, directory))
      throw new Error("Dataset points outside the library");
    const lockPath = join(directory, ".write.lock");
    const lock = await acquireWriteLock(lockPath, {
      recoverDeadOwner: true,
      busyMessage:
        "This dataset is already being saved. Wait a moment and try again.",
      invalidMessage: "Invalid dataset save lock.",
    });
    const temporary = join(directory, `.source-${randomUUID()}.json`);
    const backup = join(directory, `.backup-${randomUUID()}.json`);
    try {
      const current = await this.read(id);
      const next = projectSourceSchema.parse(value);
      if (
        next.id !== id ||
        next.kind !== current.kind ||
        next.sizeBytes !== current.sizeBytes
      )
        throw new Error("Dataset identity and file size cannot be changed");
      const locator = workspaceDataLocator(next);
      if (workspaceDataLocator(current).startsWith("workspace-data/")) {
        if (locator !== workspaceDataLocator(current))
          throw new Error("Uploaded dataset file cannot be changed");
      } else {
        assertPublicHttpLocator(locator);
      }
      const handle = await open(temporary, "wx", 0o600);
      try {
        await handle.writeFile(JSON.stringify(next, null, 2));
        await handle.sync();
      } finally {
        await handle.close();
      }
      // Stage exclusively, then replace the latest backup without following symlinks.
      await copyFile(
        join(directory, "source.json"),
        backup,
        constants.COPYFILE_EXCL,
      );
      await rename(backup, join(directory, ".backup.json"));
      await rename(temporary, join(directory, "source.json"));
      return next;
    } finally {
      await rm(temporary, { force: true });
      await rm(backup, { force: true });
      await lock.close();
      await rm(lockPath, { force: true });
    }
  }
  async importFile(
    filename: string,
    chunks: AsyncIterable<Uint8Array>,
    maxBytes: number,
  ): Promise<ProjectSource> {
    const suffix = extname(filename).toLowerCase();
    const extension = suffix === ".geoparquet" ? ".parquet" : suffix;
    if (
      ![
        ".geojson",
        ".json",
        ".tif",
        ".tiff",
        ".pmtiles",
        ".parquet",
        ".zip",
      ].includes(extension)
    )
      throw new Error(
        "Choose GeoJSON, GeoTIFF, PMTiles, GeoParquet, or a zipped shapefile.",
      );
    const id = randomUUID();
    const directory = await this.directory();
    const staging = join(directory, `.pending-${id}`);
    await mkdir(staging);
    try {
      const handle = await open(join(staging, `data${extension}`), "wx", 0o600);
      let sizeBytes = 0;
      try {
        for await (const chunk of chunks) {
          sizeBytes += chunk.byteLength;
          if (sizeBytes > maxBytes)
            throw new Error("Dataset exceeds the local import limit");
          await handle.writeFile(chunk);
        }
        await handle.sync();
      } finally {
        await handle.close();
      }
      const common = {
        id,
        label: filename,
        attribution: null,
        sizeBytes,
        delivery: "included",
        provenance: createDefaultSourceProvenance(),
      };
      const locator = `workspace-data/${id}/data${extension}`;
      const source = projectSourceSchema.parse(
        extension === ".geojson" || extension === ".json"
          ? { ...common, kind: "local-geojson", path: locator }
          : extension === ".pmtiles" || extension === ".zip"
            ? { ...common, kind: "pmtiles", locator, tileType: "vector" }
            : {
                ...common,
                kind: extension === ".parquet" ? "geoparquet" : "cog",
                locator,
              },
      );
      await this.writeRecord(staging, source);
      await copyFile(
        join(staging, "source.json"),
        join(staging, "original.json"),
        constants.COPYFILE_EXCL,
      );
      await rename(staging, join(directory, id));
      return source;
    } catch (cause) {
      await rm(staging, { recursive: true, force: true });
      throw cause;
    }
  }
  /** The original is an attachment, never an alternate map layer. */
  async original(
    id: string,
    visited = new Set<string>(),
  ): Promise<{ path: string; filename: string }> {
    if (await new WorkspaceImports(this.root).exists(id))
      return new WorkspaceImports(this.root).original(id);
    if (visited.has(id)) throw new Error("Invalid original dataset chain");
    visited.add(id);
    const source = await this.read(id);
    const directory = await this.directory();
    let original = source;
    try {
      const file = await realpath(join(directory, id, "original.json"));
      if (!inside(directory, file))
        throw new Error("Original record points outside the library");
      original = projectSourceSchema.parse(
        JSON.parse(await readFile(file, "utf8")),
      );
      if (original.id !== id) throw new Error("Original dataset ID mismatch");
    } catch (cause) {
      if ((cause as NodeJS.ErrnoException).code !== "ENOENT") throw cause;
      if (
        source.provenance.parentSourceId &&
        workspaceDataLocator(source).startsWith(`workspace-data/${id}/`)
      )
        return this.original(source.provenance.parentSourceId, visited);
    }
    const locator = workspaceDataLocator(original);
    if (!locator.startsWith(`workspace-data/${id}/`))
      throw new Error("This dataset has no locally uploaded original.");
    return {
      path: await resolveProjectAsset(join(this.root, "preview"), locator),
      filename: original.label,
    };
  }

  async pendingRasterIds(snapshot?: ProjectSource[]): Promise<string[]> {
    const sources = snapshot ?? (await this.list()).sources;
    return this.pendingPreparationIds(
      sources.filter((source) => source.kind === "cog"),
    );
  }

  async pendingPreparationIds(snapshot?: ProjectSource[]): Promise<string[]> {
    const sources = snapshot ?? (await this.list()).sources;
    const directory = await this.directory();
    const pending = await Promise.all(
      sources.map(async (source) => {
        if (
          source.kind === "pmtiles" &&
          source.locator === `workspace-data/${source.id}/data.zip`
        )
          return source.id;
        if (
          source.kind !== "cog" ||
          !/^workspace-data\/[^/]+\/data\.tiff?$/.test(source.locator)
        )
          return null;
        try {
          await lstat(join(directory, source.id, "original.json"));
          const skipped = await lstat(
            join(directory, source.id, "raster-preparation-skipped.json"),
          ).catch((cause: NodeJS.ErrnoException) => {
            if (cause.code === "ENOENT") return null;
            throw cause;
          });
          if (skipped && (!skipped.isFile() || skipped.isSymbolicLink()))
            throw new Error("Invalid raster preparation state.");
          return skipped ? null : source.id;
        } catch (cause) {
          if ((cause as NodeJS.ErrnoException).code === "ENOENT") return null;
          throw cause;
        }
      }),
    );
    return pending.filter((id): id is string => id !== null);
  }

  /** Explicit opt-out: retain original metadata/downloads and permit the raw map. */
  async useOriginalRaster(id: string): Promise<ProjectSource> {
    const library = await this.directory();
    await this.read(id);
    const directory = await realpath(join(library, id));
    if (!inside(library, directory))
      throw new Error("Dataset points outside the library");
    const lockPath = join(directory, ".write.lock");
    const lock = await acquireWriteLock(lockPath, {
      recoverDeadOwner: true,
      busyMessage: "Wait for preparation to stop before using the original.",
      invalidMessage: "Invalid dataset lock.",
    });
    const temporary = join(directory, `.skip-${randomUUID()}`);
    try {
      const source = await this.read(id);
      if (
        source.kind !== "cog" ||
        !/^workspace-data\/[^/]+\/data\.tiff?$/.test(source.locator)
      )
        throw new Error("Choose an unprepared uploaded TIFF.");
      await writeFile(temporary, JSON.stringify({ version: 1, skipped: true }));
      await rename(
        temporary,
        join(directory, "raster-preparation-skipped.json"),
      );
      return source;
    } finally {
      await rm(temporary, { force: true });
      await lock.close();
      await rm(lockPath, { force: true });
    }
  }

  /** Promote a validated map representation while preserving the uploaded bytes. */
  async prepareMapCopy(
    id: string,
    prepare: (
      input: string,
      output: string,
    ) => Promise<{
      presentation?: ProjectSource["presentation"];
      transformation: string;
    }>,
    signal: AbortSignal,
  ): Promise<ProjectSource> {
    const library = await this.directory();
    const current = await this.read(id);
    if (
      !("locator" in current) ||
      !current.locator.startsWith(`workspace-data/${id}/`) ||
      !(
        current.kind === "cog" ||
        (current.kind === "pmtiles" &&
          /\/(data\.zip|prepared\.pmtiles)$/.test(current.locator))
      )
    )
      throw new Error(
        "Choose an uploaded workspace TIFF or zipped shapefile to prepare.",
      );
    const directory = await realpath(join(library, id));
    if (!inside(library, directory))
      throw new Error("Dataset points outside the library");
    const lockPath = join(directory, ".write.lock");
    const lock = await acquireWriteLock(lockPath, {
      recoverDeadOwner: true,
      busyMessage:
        "This dataset is busy. Wait for preparation or saving to finish.",
      invalidMessage: "Invalid dataset lock.",
    });
    const staging = join(directory, `.pending-${randomUUID()}`);
    let createdOriginal = false;
    let committed = false;
    try {
      const original = await this.read(id);
      if (original.kind !== "cog" && original.kind !== "pmtiles")
        throw new Error("Choose a TIFF or zipped shapefile to prepare.");
      const preparedName =
        original.kind === "cog" ? "prepared.tif" : "prepared.pmtiles";
      if (original.locator.endsWith("/" + preparedName)) return original;
      signal.throwIfAborted();
      const input = await resolveProjectAsset(
        join(this.root, "preview"),
        original.locator,
      );
      await mkdir(staging);
      const output = join(staging, preparedName);
      const metadata = await prepare(input, output);
      signal.throwIfAborted();
      const info = await lstat(output);
      if (
        !info.isFile() ||
        info.size === 0 ||
        !inside(await realpath(staging), await realpath(output))
      )
        throw new Error(
          "Prepared dataset is missing, empty, or outside its staging directory.",
        );
      const source = projectSourceSchema.parse({
        ...original,
        locator: `workspace-data/${id}/${preparedName}`,
        sizeBytes: info.size,
        presentation: original.presentation ?? metadata.presentation,
        provenance: {
          ...original.provenance,
          transformations: [
            ...original.provenance.transformations,
            metadata.transformation,
          ],
        },
      });
      await this.writeRecord(staging, source);
      signal.throwIfAborted();
      // Older uploads did not snapshot original metadata at import time.
      try {
        await copyFile(
          join(directory, "source.json"),
          join(directory, "original.json"),
          constants.COPYFILE_EXCL,
        );
        createdOriginal = true;
      } catch (cause) {
        if ((cause as NodeJS.ErrnoException).code !== "EEXIST") throw cause;
      }
      await rename(output, join(directory, preparedName));
      // The record is the commit point. Original paths remain valid for older stories.
      await rename(
        join(staging, "source.json"),
        join(directory, "source.json"),
      );
      committed = true;
      return source;
    } finally {
      if (createdOriginal && !committed)
        await rm(join(directory, "original.json"), { force: true });
      await rm(staging, { recursive: true, force: true });
      await lock.close();
      await rm(lockPath, { force: true });
    }
  }
  // Compatibility for existing raster-only callers.
  prepareRasterCopy(...args: Parameters<WorkspaceDataStore["prepareMapCopy"]>) {
    return this.prepareMapCopy(...args);
  }
  async remove(id: string, usage: () => Promise<string[]>): Promise<void> {
    await this.read(id);
    const library = await this.directory();
    const directory = join(library, id);
    if (
      (await lstat(directory)).isSymbolicLink() ||
      !inside(library, await realpath(directory))
    )
      throw new Error("Dataset points outside the library");
    const lockPath = join(directory, ".write.lock");
    const lock = await acquireWriteLock(lockPath, {
      recoverDeadOwner: true,
      busyMessage:
        "This dataset is busy. Wait for preparation or saving to finish.",
      invalidMessage: "Invalid dataset lock.",
    });
    let release: (() => Promise<void>) | undefined;
    let removed = false;
    const trash = join(library, `.deleted-${randomUUID()}`);
    try {
      release = await acquireLibraryReferenceLock(this.root);
      const stories = await usage();
      if (stories.length)
        throw new Error(
          `Remove this dataset from these stories before deleting it: ${stories.join(", ")}.`,
        );
      await rename(directory, trash);
      removed = true;
    } finally {
      await release?.();
      await lock.close();
      if (!removed) await rm(lockPath, { force: true });
    }
    // Only an unreferenced managed directory can reach this point.
    await rm(trash, { recursive: true, force: true });
  }

  async connect(value: unknown): Promise<ProjectSource> {
    const source = projectSourceSchema.parse(value);
    if (source.delivery !== "connected" || "path" in source)
      throw new Error(CONNECTION_MESSAGE);
    assertPublicHttpLocator(workspaceDataLocator(source));
    const next = { ...source, id: randomUUID() };
    const directory = await this.directory();
    const staging = join(directory, `.pending-${next.id}`);
    await mkdir(staging);
    try {
      await this.writeRecord(staging, next);
      await rename(staging, join(directory, next.id));
      return next;
    } catch (cause) {
      await rm(staging, { recursive: true, force: true });
      throw cause;
    }
  }
  private async writeRecord(directory: string, source: ProjectSource) {
    const handle = await open(join(directory, "source.json"), "wx", 0o600);
    try {
      await handle.writeFile(JSON.stringify(source, null, 2));
      await handle.sync();
    } finally {
      await handle.close();
    }
  }
}
