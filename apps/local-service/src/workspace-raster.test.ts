import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import {
  ProjectStore,
  WorkspaceDataStore,
  resolveProjectAsset,
} from "@earth-stories/project-store";
import {
  CONVERSION_PROTOCOL_VERSION,
  type ConversionJobEvent,
} from "@earth-stories/story-schema";
import { ConversionJobs } from "./conversion-jobs.js";
import type { ConversionRuntime } from "./conversion-runtime.js";

const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0))
    await rm(root, { recursive: true, force: true });
});
async function fixture(
  execute: ConversionRuntime["execute"],
  filename = "classes.tif",
) {
  const root = await mkdtemp(join(tmpdir(), "workspace-raster-"));
  roots.push(root);
  const store = new ProjectStore(root);
  const library = new WorkspaceDataStore(root);
  const source = await library.importFile(
    filename,
    (async function* () {
      yield Buffer.from("original");
    })(),
    1024,
  );
  const jobs = new ConversionJobs(store, { execute } as ConversionRuntime);
  return { root, store, library, source, jobs };
}
function result(
  request: any,
  output: Record<string, unknown>,
): ConversionJobEvent {
  return {
    protocol: CONVERSION_PROTOCOL_VERSION,
    requestId: request.requestId,
    type: "result",
    status: "succeeded",
    output,
    tools: [{ name: "rio-cogeo", version: "test" }],
    warnings: [],
  };
}
it("publishes a prepared workspace copy only after worker success, preserving original and provenance", async () => {
  const f = await fixture(async (raw, emit) => {
    const request = raw as any;
    expect(request).toMatchObject({
      operation: "prepare",
      capability: "raster",
    });
    expect(await readFile(request.input.path, "utf8")).toBe("original");
    await writeFile(request.options.outputPath, "optimized");
    emit(
      result(request, {
        path: request.options.outputPath,
        categories: [
          { value: 0, color: "#440154" },
          { value: 1, color: "#fde725" },
        ],
      }),
    );
    expect((await f.library.list()).sources).toHaveLength(1);
  });
  const job = await f.jobs.createWorkspaceRaster(f.source.id);
  await f.jobs.whenIdle();
  expect(job.status).toBe("succeeded");
  const terminal = job.events.at(-1);
  expect(terminal?.type).toBe("result");
  if (terminal?.type !== "result") throw Error("missing result");
  const prepared = terminal.output.source as any;
  expect(prepared).toMatchObject({
    kind: "cog",
    sizeBytes: 9,
    provenance: { transformations: [expect.stringContaining("rio-cogeo")] },
    presentation: {
      rescale: [0, 1],
      categoryColors: { "0": "#440154", "1": "#fde725" },
    },
  });
  expect(prepared.id).toBe(f.source.id);
  expect(JSON.stringify(job)).not.toContain(f.root);
  expect(
    await readFile((await f.library.original(f.source.id)).path, "utf8"),
  ).toBe("original");
  expect(
    await readFile(
      await resolveProjectAsset(join(f.root, "preview"), prepared.locator),
      "utf8",
    ),
  ).toBe("optimized");
  expect((await f.library.list()).sources).toHaveLength(1);
  expect(
    (await readdir(join(f.root, ".data-library"))).filter((x) =>
      x.startsWith(".pending"),
    ),
  ).toEqual([]);
});
it.each(["failure", "missing-result", "wrong-path"])(
  "does not publish %s and can retry",
  async (mode) => {
    let fail = true;
    const f = await fixture(async (raw, emit) => {
      const request = raw as any;
      await writeFile(request.options.outputPath, "partial");
      if (fail && mode === "failure") throw Error("worker failed");
      if (fail && mode === "missing-result") return;
      emit(
        result(request, {
          path: fail ? "/tmp/not-the-output" : request.options.outputPath,
        }),
      );
    });
    const job = await f.jobs.createWorkspaceRaster(f.source.id);
    await f.jobs.whenIdle();
    expect(job.status).toBe("failed");
    expect((await f.library.list()).sources).toEqual([f.source]);
    expect(
      (await readdir(join(f.root, ".data-library"))).filter((x) =>
        x.startsWith(".pending"),
      ),
    ).toEqual([]);
    fail = false;
    expect(f.jobs.retry(job.id)).not.toBeNull();
    await f.jobs.whenIdle();
    expect(job.status).toBe("succeeded");
  },
);
it("cancels a running workspace preparation without publishing partial data", async () => {
  let entered!: () => void;
  const started = new Promise<void>((r) => (entered = r));
  const f = await fixture(async (raw, emit, signal) => {
    entered();
    await new Promise<void>((r) =>
      signal!.addEventListener("abort", () => r(), { once: true }),
    );
    const request = raw as any;
    await writeFile(request.options.outputPath, "partial");
    emit(result(request, { path: request.options.outputPath }));
  });
  const job = await f.jobs.createWorkspaceRaster(f.source.id);
  await started;
  expect(f.jobs.cancel(job.id)).toBe(true);
  await f.jobs.whenIdle();
  expect(job.status).toBe("cancelled");
  expect((await f.library.list()).sources).toEqual([f.source]);
});
it("rejects remote sources and refuses workspace jobs during shutdown", async () => {
  const f = await fixture(async () => {});
  const remote = await f.library.connect({
    id: "remote",
    kind: "cog",
    label: "Remote",
    locator: "https://example.org/file.tif",
    delivery: "connected",
  });
  await expect(f.jobs.createWorkspaceRaster(remote.id)).rejects.toThrow(
    /uploaded/i,
  );
  f.jobs.refuseNewJobs();
  await expect(f.jobs.createWorkspaceRaster(f.source.id)).rejects.toThrow(
    /shutting down/i,
  );
  expect(f.jobs.activity()).toBe(0);
});

it("reattaches successfully if automatic preparation finished before the editor opened progress", async () => {
  let executions = 0;
  const f = await fixture(async (raw, emit) => {
    executions++;
    const request = raw as any;
    await writeFile(request.options.outputPath, "ready");
    emit(result(request, { path: request.options.outputPath }));
  });
  await f.jobs.createWorkspaceRaster(f.source.id);
  await f.jobs.whenIdle();
  const reopened = await f.jobs.createWorkspaceRaster(f.source.id);
  await f.jobs.whenIdle();
  expect(reopened.status).toBe("succeeded");
  expect(executions).toBe(1);
  expect((await f.library.list()).sources).toHaveLength(1);
});

it("converts a workspace shapefile ZIP to one PMTiles source and retains its original", async () => {
  const f = await fixture(async (raw, emit) => {
    const request = raw as any;
    expect(request).toMatchObject({
      capability: "vector",
      options: { target: "pmtiles" },
    });
    expect(await f.library.pendingPreparationIds()).toEqual([f.source.id]);
    await writeFile(request.options.outputPath, "validated PMTiles");
    emit(result(request, { path: request.options.outputPath }));
  }, "places.zip");
  const job = await f.jobs.createWorkspacePreparation(f.source.id);
  await f.jobs.whenIdle();
  expect(job.status).toBe("succeeded");
  const ready = await f.library.read(f.source.id);
  expect(ready).toMatchObject({
    kind: "pmtiles",
    tileType: "vector",
    locator: `workspace-data/${f.source.id}/prepared.pmtiles`,
  });
  expect(await f.library.pendingPreparationIds()).toEqual([]);
  const original = await f.library.original(f.source.id);
  expect(original.filename).toBe("places.zip");
  expect(await readFile(original.path, "utf8")).toBe("original");
  expect((await f.library.list()).sources).toHaveLength(1);
});

it("keeps failed shapefile conversions pending and never allows use-original as a map", async () => {
  const f = await fixture(async () => {
    throw Error("Missing .prj");
  }, "places.zip");
  const job = await f.jobs.createWorkspacePreparation(f.source.id);
  await f.jobs.whenIdle();
  expect(job.status).toBe("failed");
  expect(await f.library.pendingPreparationIds()).toEqual([f.source.id]);
  await expect(f.library.useOriginalRaster(f.source.id)).rejects.toThrow(
    "TIFF",
  );
  expect(
    await readFile((await f.library.original(f.source.id)).path, "utf8"),
  ).toBe("original");
});
it("inspects and configures a raw workspace import before exposing its map source", async () => {
  const { WorkspaceImports } = await import("@earth-stories/project-store");
  const root = await mkdtemp(join(tmpdir(), "workspace-import-job-"));
  roots.push(root);
  const imports = new WorkspaceImports(root);
  const library = new WorkspaceDataStore(root);
  const item = await imports.importFile(
    "points.csv",
    (async function* () {
      yield Buffer.from("x,y\n1,2\n");
    })(),
    1024,
  );
  const jobs = new ConversionJobs(new ProjectStore(root), {
    execute: async (raw: any, emit: (event: ConversionJobEvent) => void) => {
      if (raw.operation === "inspect")
        emit(result(raw, { format: "csv", columns: ["x", "y"] }));
      else {
        expect(raw.options.configuration.geometry).toEqual({
          mode: "xy",
          xColumn: "x",
          yColumn: "y",
          crs: "EPSG:4326",
        });
        await writeFile(raw.options.outputPath, "PMTiles");
        emit(result(raw, { path: raw.options.outputPath }));
      }
    },
  } as ConversionRuntime);
  const inspected = await jobs.createWorkspaceImport(item.id, "inspect");
  await jobs.whenIdle();
  expect(inspected.status).toBe("succeeded");
  expect((await imports.read(item.id)).inspection?.columns).toEqual(["x", "y"]);
  expect((await library.list()).sources).toEqual([]);
  const prepared = await jobs.createWorkspaceImport(item.id, "prepare", {
    kind: "table",
    geometry: { mode: "xy", xColumn: "x", yColumn: "y", crs: "EPSG:4326" },
  });
  await jobs.whenIdle();
  expect(prepared.status).toBe("succeeded");
  expect((await library.list()).sources[0].kind).toBe("pmtiles");
  expect((await library.original(item.id)).filename).toBe("points.csv");
});

it("waits for preparation to release files before discarding and blocks retries", async () => {
  let stop!: () => void;
  let running!: () => void;
  const started = new Promise<void>((resolve) => {
    running = resolve;
  });
  const f = await fixture(async (_request, _emit, signal) => {
    running();
    await new Promise<void>((resolve) => {
      signal?.addEventListener(
        "abort",
        () => {
          stop = resolve;
        },
        { once: true },
      );
    });
  });
  const job = await f.jobs.createWorkspaceRaster(f.source.id);
  await started;
  let settled = false;
  const discard = f.jobs.discardWorkspaceSource(f.source.id).then(() => {
    settled = true;
  });
  expect(job.status).toBe("cancelled");
  expect(settled).toBe(false);
  expect(f.jobs.retry(job.id)).toBeNull();
  stop();
  await discard;
  expect(settled).toBe(true);
  await expect(f.jobs.createWorkspaceRaster(f.source.id)).rejects.toThrow(
    /being removed/,
  );
  await f.library.remove(f.source.id, async () => []);
  expect((await f.library.list()).sources).toEqual([]);
});

it("discards queued preparation immediately without letting later jobs overtake the active worker", async () => {
  let finish!: () => void;
  let started!: () => void;
  const firstStarted = new Promise<void>((resolve) => {
    started = resolve;
  });
  const executions: string[] = [];
  const f = await fixture(async (raw) => {
    const request = raw as any;
    executions.push(request.input.path);
    if (executions.length === 1) {
      started();
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
    }
  });
  const input = async function* () {
    yield Buffer.from("original");
  };
  const queued = await f.library.importFile("queued.tif", input(), 1024);
  const last = await f.library.importFile("last.tif", input(), 1024);
  await f.jobs.createWorkspaceRaster(f.source.id);
  await firstStarted;
  await f.jobs.createWorkspaceRaster(queued.id);
  await f.jobs.discardWorkspaceSource(queued.id);
  expect(f.jobs.activity()).toBe(1);
  const later = await f.jobs.createWorkspaceRaster(last.id);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(later.status).toBe("queued");
  expect(executions).toHaveLength(1);
  finish();
  await f.jobs.whenIdle();
  expect(executions).toHaveLength(2);
});
