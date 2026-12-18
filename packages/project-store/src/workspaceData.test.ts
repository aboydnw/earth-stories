import {
  mkdtemp,
  readdir,
  utimes,
  readFile,
  rm,
  symlink,
  mkdir,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { WorkspaceDataStore, resolveProjectAsset } from "./workspaceData.js";
import { ProjectStore } from "./store.js";
let root: string;
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
});
it("imports without a story and reuses one file from two stories after restart", async () => {
  root = await mkdtemp(join(tmpdir(), "workspace-data-"));
  const library = new WorkspaceDataStore(root);
  const source = await library.importFile(
    "places.geojson",
    (async function* () {
      yield Buffer.from('{"type":"FeatureCollection","features":[]}');
    })(),
    1024,
  );
  expect(await new WorkspaceDataStore(root).list()).toEqual({
    sources: [source],
    invalidEntries: [],
  });
  const store = new ProjectStore(root);
  const one = await store.create({ title: "One" });
  const two = await store.create({ title: "Two" });
  await store.addSource(one.id, source);
  await store.addSource(two.id, source);
  const locator = "path" in source ? source.path : "";
  const a = await resolveProjectAsset(store.projectPath(one.id), locator);
  const b = await resolveProjectAsset(store.projectPath(two.id), locator);
  expect(a).toBe(b);
  expect(await readFile(a, "utf8")).toContain("FeatureCollection");
  expect((await store.read(one.id)).sources).toEqual([source]);
  await store.archive(one.id);
  expect(await library.list()).toEqual({
    sources: [source],
    invalidEntries: [],
  });
});
it("rejects oversized uploads and does not list partial entries", async () => {
  root = await mkdtemp(join(tmpdir(), "workspace-data-"));
  const library = new WorkspaceDataStore(root);
  await expect(
    library.importFile(
      "test.geojson",
      (async function* () {
        yield Buffer.alloc(10);
      })(),
      2,
    ),
  ).rejects.toThrow(/limit/);
  expect(await library.list()).toEqual({ sources: [], invalidEntries: [] });
});
it("rejects traversal and library symlinks outside the workspace", async () => {
  root = await mkdtemp(join(tmpdir(), "workspace-data-"));
  const project = join(root, "story");
  await mkdir(project);
  await expect(
    resolveProjectAsset(project, "workspace-data/../secret"),
  ).rejects.toThrow();
  await symlink(tmpdir(), join(root, ".data-library"));
  await expect(
    resolveProjectAsset(
      project,
      "workspace-data/12345678-1234-1234-1234-123456789012/data.geojson",
    ),
  ).rejects.toThrow();
});

it("keeps valid sources visible beside a corrupt dataset record", async () => {
  root = await mkdtemp(join(tmpdir(), "workspace-data-"));
  const library = new WorkspaceDataStore(root);
  const source = await library.importFile(
    "good.json",
    (async function* () {
      yield Buffer.from("{}");
    })(),
    1024,
  );
  const broken = "12345678-1234-1234-1234-123456789012";
  await mkdir(join(root, ".data-library", broken));
  await writeFile(join(root, ".data-library", broken, "source.json"), "{");
  expect(await library.list()).toEqual({
    sources: [source],
    invalidEntries: [
      { id: broken, reason: expect.stringContaining("invalid") },
    ],
  });
});

it("validates connections before storing them and preserves valid connections after restart", async () => {
  root = await mkdtemp(join(tmpdir(), "workspace-data-"));
  const library = new WorkspaceDataStore(root);
  const base = {
    id: "test",
    label: "Remote",
    kind: "cog",
    locator: "https://example.com/map.tif",
    delivery: "connected",
  };
  for (const changes of [
    { locator: "https://user:password@example.com/map.tif" },
    { locator: "ftp://example.com/map.tif" },
    { delivery: "included" },
    { kind: "local-geojson", path: "assets/map.geojson" },
  ]) {
    await expect(library.connect({ ...base, ...changes })).rejects.toThrow(
      "Use a public HTTP(S) connection without credentials.",
    );
  }
  expect((await library.list()).sources).toEqual([]);
  const source = await library.connect(base);
  expect((await new WorkspaceDataStore(root).list()).sources).toEqual([source]);
});

it("updates metadata durably while preserving uploaded bytes and existing story settings", async () => {
  root = await mkdtemp(join(tmpdir(), "workspace-data-"));
  const library = new WorkspaceDataStore(root);
  const source = await library.importFile(
    "places.json",
    (async function* () {
      yield Buffer.from("{}");
    })(),
    1024,
  );
  const store = new ProjectStore(root);
  const story = await store.create({ title: "Existing" });
  await store.addSource(story.id, source);
  const next = { ...source, label: "Places", attribution: "Survey team" };
  expect(await library.update(source.id, next)).toEqual(next);
  expect(await new WorkspaceDataStore(root).read(source.id)).toEqual(next);
  expect((await store.read(story.id)).sources[0]).toEqual(source);
  for (const patch of [
    { id: "different" },
    { path: "../../secret" },
    { sizeBytes: 100 },
  ]) {
    await expect(
      library.update(source.id, { ...next, ...patch }),
    ).rejects.toThrow();
    expect(await library.read(source.id)).toEqual(next);
  }
  const asset = await resolveProjectAsset(
    store.projectPath(story.id),
    "path" in source ? source.path : "",
  );
  expect(await readFile(asset, "utf8")).toBe("{}");
});

async function connectedDataset() {
  root = await mkdtemp(join(tmpdir(), "workspace-data-"));
  const library = new WorkspaceDataStore(root);
  const source = await library.connect({
    id: "remote",
    label: "Remote",
    kind: "cog",
    locator: "https://example.com/map.tif",
    delivery: "connected",
  });
  return { library, source, directory: join(root, ".data-library", source.id) };
}

it("recovers a dataset save lock left by a dead process", async () => {
  const { library, source, directory } = await connectedDataset();
  await writeFile(
    join(directory, ".write.lock"),
    JSON.stringify({ pid: 123456789 }),
  );
  const kill = vi.spyOn(process, "kill").mockImplementation(() => {
    throw Object.assign(new Error("no process"), { code: "ESRCH" });
  });
  try {
    const next = { ...source, label: "Recovered" };
    expect(await library.update(source.id, next)).toEqual(next);
    expect(await library.read(source.id)).toEqual(next);
  } finally {
    kill.mockRestore();
  }
  expect(await readdir(directory)).not.toContain(".write.lock");
});

it("keeps a live owner's lock and explains how to retry", async () => {
  const { library, source, directory } = await connectedDataset();
  const lock = join(directory, ".write.lock");
  await writeFile(lock, JSON.stringify({ pid: process.pid }));
  await utimes(lock, 0, 0);
  await expect(
    library.update(source.id, { ...source, label: "Blocked" }),
  ).rejects.toThrow(
    "This dataset is already being saved. Wait a moment and try again.",
  );
  expect(await library.read(source.id)).toEqual(source);
  expect(JSON.parse(await readFile(lock, "utf8")).pid).toBe(process.pid);
});

it("recovers old ownerless locks but leaves fresh partial locks alone", async () => {
  const { library, source, directory } = await connectedDataset();
  const lock = join(directory, ".write.lock");
  await writeFile(lock, "");
  await expect(library.update(source.id, source)).rejects.toThrow(
    /already being saved/,
  );
  await utimes(lock, 0, 0);
  await expect(library.update(source.id, source)).resolves.toEqual(source);
});

it("rejects symlink locks without changing their target", async () => {
  const { library, source, directory } = await connectedDataset();
  const target = join(root, "lock-target");
  await writeFile(target, "untouched");
  await symlink(target, join(directory, ".write.lock"));
  await expect(library.update(source.id, source)).rejects.toThrow(
    "Invalid dataset save lock.",
  );
  expect(await readFile(target, "utf8")).toBe("untouched");
});

it("retains only the previous metadata revision and replaces backup symlinks safely", async () => {
  const { library, source, directory } = await connectedDataset();
  const target = join(root, "backup-target");
  await writeFile(target, "untouched");
  await symlink(target, join(directory, ".backup.json"));
  let previous = source;
  for (let i = 0; i < 4; i++) {
    const next = { ...source, label: `Revision ${i}` };
    await library.update(source.id, next);
    expect(
      JSON.parse(await readFile(join(directory, ".backup.json"), "utf8")),
    ).toEqual(previous);
    previous = next;
  }
  expect(await readFile(target, "utf8")).toBe("untouched");
  expect((await readdir(directory)).sort()).toEqual([
    ".backup.json",
    "source.json",
  ]);
});

it.each([
  "not a URL",
  "ftp://example.com/map.tif",
  "https://user:password@example.com/map.tif",
])(
  "uses the same friendly connection error for create and update: %s",
  async (locator) => {
    const { library, source } = await connectedDataset();
    const invalid = { ...source, locator };
    const message = "Use a public HTTP(S) connection without credentials.";
    await expect(library.connect(invalid)).rejects.toThrow(message);
    await expect(library.update(source.id, invalid)).rejects.toThrow(message);
    expect(await library.read(source.id)).toEqual(source);
  },
);

it("prepares one dataset without changing its ID or original download, and persists readiness", async () => {
  root = await mkdtemp(join(tmpdir(), "workspace-raster-"));
  const library = new WorkspaceDataStore(root);
  const source = await library.importFile(
    "survey.tif",
    (async function* () {
      yield Buffer.from("original bytes");
    })(),
    1024,
  );
  expect(await library.pendingRasterIds()).toEqual([source.id]);
  const prepared = await library.prepareRasterCopy(
    source.id,
    async (input, output) => {
      expect(await readFile(input, "utf8")).toBe("original bytes");
      await writeFile(output, "prepared bytes");
      return { transformation: "Optimized" };
    },
    new AbortController().signal,
  );
  expect(prepared.id).toBe(source.id);
  expect(prepared.label).toBe("survey.tif");
  expect((await library.list()).sources).toEqual([prepared]);
  expect(await library.pendingRasterIds()).toEqual([]);
  const original = await new WorkspaceDataStore(root).original(source.id);
  expect(original.filename).toBe("survey.tif");
  expect(await readFile(original.path, "utf8")).toBe("original bytes");
  expect(
    await readFile(
      await resolveProjectAsset(
        join(root, "preview"),
        "locator" in prepared ? prepared.locator : prepared.path,
      ),
      "utf8",
    ),
  ).toBe("prepared bytes");
});

it("deletes unused datasets and refuses deletion while a saved story refers to them", async () => {
  root = await mkdtemp(join(tmpdir(), "workspace-delete-"));
  const store = new ProjectStore(root);
  const library = new WorkspaceDataStore(root);
  const source = await library.importFile(
    "places.json",
    (async function* () {
      yield Buffer.from("{}");
    })(),
    1024,
  );
  const story = await store.create({ title: "Uses places" });
  await store.addSource(story.id, source);
  await expect(
    library.remove(source.id, () => store.workspaceDataUsage(source.id)),
  ).rejects.toThrow(/Uses places/);
  expect(await library.read(source.id)).toEqual(source);
  const current = await store.read(story.id);
  await store.save(story.id, { ...current, sources: [] });
  await library.remove(source.id, () => store.workspaceDataUsage(source.id));
  expect((await library.list()).sources).toEqual([]);
  await expect(store.addSource(story.id, source)).rejects.toThrow();
});

it("serializes connected-dataset attachment against deletion and rejects stale attachment", async () => {
  root = await mkdtemp(join(tmpdir(), "workspace-delete-race-"));
  const store = new ProjectStore(root);
  const library = new WorkspaceDataStore(root);
  const source = await library.connect({
    id: "remote",
    label: "Remote COG",
    kind: "cog",
    locator: "https://example.org/a.tif",
    delivery: "connected",
  });
  const story = await store.create({ title: "Connection" });
  let entered!: () => void;
  let proceed!: () => void;
  const insideCheck = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const hold = new Promise<void>((resolve) => {
    proceed = resolve;
  });
  const deleting = library.remove(source.id, async () => {
    entered();
    await hold;
    return [];
  });
  await insideCheck;
  await expect(store.addSource(story.id, source, source.id)).rejects.toThrow(
    /being updated/,
  );
  // An independent draft without library references remains saveable.
  await expect(store.save(story.id, story)).resolves.toMatchObject({
    sources: [],
  });
  proceed();
  await deleting;
  await expect(store.addSource(story.id, source, source.id)).rejects.toThrow();
  expect((await store.read(story.id)).sources).toEqual([]);
});

it("uses the captured source record to decide readiness during promotion", async () => {
  root = await mkdtemp(join(tmpdir(), "workspace-ready-race-"));
  const library = new WorkspaceDataStore(root);
  const source = await library.importFile(
    "raster.tif",
    (async function* () {
      yield Buffer.from("raw");
    })(),
    1024,
  );
  const prepared = await library.prepareRasterCopy(
    source.id,
    async (_input, output) => {
      await writeFile(output, "ready");
      return { transformation: "prepared" };
    },
    new AbortController().signal,
  );
  expect(await library.pendingRasterIds([source])).toEqual([source.id]);
  expect(await library.pendingRasterIds([prepared])).toEqual([]);
});

it("keeps an original TIFF usable after opting out, restart, and a failed retry", async () => {
  root = await mkdtemp(join(tmpdir(), "workspace-fallback-"));
  const library = new WorkspaceDataStore(root);
  const source = await library.importFile(
    "survey.tif",
    (async function* () {
      yield Buffer.from("pixels");
    })(),
    1024,
  );
  await library.useOriginalRaster(source.id);
  expect(await new WorkspaceDataStore(root).pendingRasterIds()).toEqual([]);
  await expect(
    library.prepareRasterCopy(
      source.id,
      async () => {
        throw Error("bad raster");
      },
      new AbortController().signal,
    ),
  ).rejects.toThrow("bad raster");
  expect(await library.pendingRasterIds()).toEqual([]);
  expect(await readFile((await library.original(source.id)).path, "utf8")).toBe(
    "pixels",
  );
  expect(
    await readFile(
      join(root, ".data-library", source.id, "original.json"),
      "utf8",
    ),
  ).toContain(source.id);
});
it("does not block a legacy TIFF when preparation fails", async () => {
  root = await mkdtemp(join(tmpdir(), "workspace-legacy-"));
  const library = new WorkspaceDataStore(root);
  const source = await library.importFile(
    "survey.tif",
    (async function* () {
      yield Buffer.from("pixels");
    })(),
    1024,
  );
  await rm(join(root, ".data-library", source.id, "original.json"));
  await expect(
    library.prepareRasterCopy(
      source.id,
      async () => {
        throw Error("bad raster");
      },
      new AbortController().signal,
    ),
  ).rejects.toThrow("bad raster");
  expect(await library.pendingRasterIds()).toEqual([]);
});
it("saves unrelated stories during a library operation and waits briefly for shared references", async () => {
  root = await mkdtemp(join(tmpdir(), "workspace-lock-wait-"));
  const store = new ProjectStore(root);
  const one = await store.create({ title: "One" });
  const two = await store.create({ title: "Two" });
  const library = new WorkspaceDataStore(root);
  const source = await library.importFile(
    "survey.tif",
    (async function* () {
      yield Buffer.from("pixels");
    })(),
    1024,
  );
  const { acquireLibraryReferenceLock } = await import("./workspaceData.js");
  const release = await acquireLibraryReferenceLock(root);
  try {
    await Promise.all([store.save(one.id, one), store.save(two.id, two)]);
    const adding = store.addSource(one.id, source, source.id);
    await new Promise((resolve) => setTimeout(resolve, 100));
    await release();
    expect((await adding).sources).toHaveLength(1);
  } catch (cause) {
    await release();
    throw cause;
  }
});
