import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { createEnvironmentReadiness } from "./environment-ready.js";
let root: string;
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
});
it("recognizes an existing environment after restart but rejects it when the lock changes", async () => {
  root = await mkdtemp(join(tmpdir(), "earth-ready-"));
  await mkdir(join(root, ".pixi/envs/raster/conda-meta"), { recursive: true });
  await mkdir(join(root, ".pixi/envs/raster/bin"), { recursive: true });
  await writeFile(join(root, "pixi.toml"), "manifest");
  await writeFile(join(root, "pixi.lock"), "locked");
  await writeFile(
    join(root, ".pixi/envs/raster/conda-meta/history"),
    "installed",
  );
  await writeFile(
    join(
      root,
      ".pixi/envs/raster",
      process.platform === "win32" ? "python.exe" : "bin/python",
    ),
    "python",
  );
  // Simulates the locked package audit + import check; no native tools in unit fixtures.
  const probe = async () => {};
  expect(await createEnvironmentReadiness(root, probe)("raster")).toBe(true);
  expect(await createEnvironmentReadiness(root, probe)("raster")).toBe(true);
  await writeFile(join(root, "pixi.lock"), "changed");
  expect(
    await createEnvironmentReadiness(root, async () => {
      throw Error("stale");
    })("raster"),
  ).toBe(false);
});
it("does not accept a partial environment with failed imports", async () => {
  root = await mkdtemp(join(tmpdir(), "earth-ready-"));
  await writeFile(join(root, "pixi.toml"), "manifest");
  await writeFile(join(root, "pixi.lock"), "locked");
  expect(
    await createEnvironmentReadiness(root, async () => {
      throw Error("missing");
    })("raster"),
  ).toBe(false);
});
it.skipIf(process.platform === "win32")(
  "uses the configured Pixi executable for the restart probe",
  async () => {
    root = await mkdtemp(join(tmpdir(), "earth-ready-"));
    await mkdir(join(root, ".pixi/envs/raster/conda-meta"), {
      recursive: true,
    });
    await mkdir(join(root, ".pixi/envs/raster/bin"), { recursive: true });
    await writeFile(join(root, "pixi.toml"), "manifest");
    await writeFile(join(root, "pixi.lock"), "locked");
    await writeFile(
      join(root, ".pixi/envs/raster/conda-meta/history"),
      "installed",
    );
    await writeFile(
      join(
        root,
        ".pixi/envs/raster",
        process.platform === "win32" ? "python.exe" : "bin/python",
      ),
      "python",
    );
    const customPixi = join(root, "custom-pixi");
    await writeFile(customPixi, "#!/bin/sh\nexit 0\n", { mode: 0o755 });
    expect(
      await createEnvironmentReadiness(root, undefined, customPixi)("raster"),
    ).toBe(true);
    expect(await createEnvironmentReadiness(root)("raster")).toBe(false);
  },
);
