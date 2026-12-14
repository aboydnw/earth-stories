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
