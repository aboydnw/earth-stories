import {
  mkdtemp,
  readFile,
  rm,
  writeFile,
  mkdir,
  stat,
  symlink,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { WorkspaceImports } from "./workspaceImports.js";
import { WorkspaceDataStore } from "./workspaceData.js";
let root: string;
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
});
it("persists configured raw imports separately from map sources and promotes atomically", async () => {
  root = await mkdtemp(join(tmpdir(), "format-import-"));
  const imports = new WorkspaceImports(root);
  const bytes = Buffer.from("x,y\n1,2\n");
  const item = await imports.importFile(
    "points.csv",
    (async function* () {
      yield bytes;
    })(),
    1024,
  );
  expect(await imports.isPending(item.id)).toBe(true);
  expect((await new WorkspaceDataStore(root).list()).sources).toEqual([]);
  await imports.configure(item.id, {
    kind: "table",
    geometry: { mode: "xy", xColumn: "x", yColumn: "y", crs: "EPSG:4326" },
  });
  const reopened = await new WorkspaceImports(root).read(item.id);
  expect(reopened.options?.kind).toBe("table");
  await expect(
    imports.prepare(
      item.id,
      "pmtiles",
      async () => {
        throw Error("interrupted");
      },
      new AbortController().signal,
    ),
  ).rejects.toThrow("interrupted");
  expect(await imports.isPending(item.id)).toBe(true);
  expect((await new WorkspaceDataStore(root).list()).sources).toEqual([]);
  const abandoned = join(
    root,
    ".data-library",
    item.id,
    ".pending-00000000-0000-0000-0000-000000000000",
  );
  await mkdir(abandoned);
  await writeFile(join(abandoned, "partial.tif"), "partial");
  const source = await imports.prepare(
    item.id,
    "pmtiles",
    async (_input, output) => {
      await writeFile(output, "PMTiles fixture");
      return "Test conversion";
    },
    new AbortController().signal,
  );
  await expect(stat(abandoned)).rejects.toMatchObject({ code: "ENOENT" });
  expect(source.id).toBe(item.id);
  expect(await imports.isPending(item.id)).toBe(false);
  expect(await imports.exists(item.id)).toBe(true);
  expect(await imports.list()).toEqual([]);
  expect(await readFile((await imports.original(item.id)).path)).toEqual(bytes);
  expect((await new WorkspaceDataStore(root).list()).sources).toEqual([source]);
});
it("rejects unvalidated options and paths", async () => {
  root = await mkdtemp(join(tmpdir(), "format-import-"));
  const imports = new WorkspaceImports(root);
  await expect(imports.read("../secret")).rejects.toThrow();
  const item = await imports.importFile(
    "points.tsv",
    (async function* () {
      yield Buffer.from("a\tb\n");
    })(),
    1024,
  );
  await expect(
    imports.configure(item.id, {
      kind: "table",
      geometry: { mode: "xy", xColumn: "a", yColumn: "a", crs: "EPSG:4326" },
    }),
  ).rejects.toThrow();
  await expect(
    imports.configure(item.id, { kind: "vector", layer: "../../secret" }),
  ).rejects.toThrow();
});
it("blocks pending deletion when a story references the import", async () => {
  root = await mkdtemp(join(tmpdir(), "format-import-"));
  const imports = new WorkspaceImports(root);
  const item = await imports.importFile(
    "points.csv",
    (async function* () {
      yield Buffer.from("x,y\n");
    })(),
    1024,
  );
  await expect(
    imports.removePending(item.id, async () => ["Example story"]),
  ).rejects.toThrow("Example story");
  expect((await imports.read(item.id)).id).toBe(item.id);
});

it("checks only the requested import while preserving path and record validation", async () => {
  root = await mkdtemp(join(tmpdir(), "format-import-"));
  const imports = new WorkspaceImports(root);
  const id = "00000000-0000-0000-0000-000000000000";
  expect(await imports.isPending(id)).toBe(false);
  await expect(imports.isPending("../secret")).rejects.toThrow(
    "Invalid import ID",
  );
  const dir = join(root, ".data-library", id);
  await mkdir(dir);
  expect(await imports.isPending(id)).toBe(false);
  await writeFile(join(dir, "import.json"), "invalid json");
  await expect(imports.isPending(id)).rejects.toThrow();
  await rm(dir, { recursive: true });
  await symlink(root, dir);
  await expect(imports.isPending(id)).rejects.toThrow("outside the library");
});
