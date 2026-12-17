import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { BundledRaster } from "./bundled-raster.js";
let root: string;
const unpackName =
  process.platform === "win32" ? "pixi-unpack.exe" : "pixi-unpack";
const pythonName = process.platform === "win32" ? "python.exe" : "bin/python";
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
});
async function fixture(platform = `${process.platform}-${process.arch}`) {
  root = await mkdtemp(join(tmpdir(), "earth-bundle-"));
  const resources = join(root, "resources");
  await mkdir(resources);
  await writeFile(join(resources, "environment.tar"), "archive");
  await writeFile(join(resources, unpackName), "unpacker");
  await writeFile(
    join(resources, "bundle.json"),
    JSON.stringify({
      version: 1,
      platform,
      lockSha256: "a".repeat(64),
      files: {
        "environment.tar": createHash("sha256").update("archive").digest("hex"),
        [unpackName]: createHash("sha256").update("unpacker").digest("hex"),
      },
    }),
  );
  return resources;
}
it("prepares bundled bytes once and reuses the completed environment after restart", async () => {
  const resources = await fixture();
  const run = async (executable: string, args: string[]) => {
    if (executable.endsWith(unpackName)) {
      const output = args[args.indexOf("--output-directory") + 1];
      await mkdir(join(output, "env/bin"), { recursive: true });
      await writeFile(join(output, "env", pythonName), "python");
    }
  };
  const options = { resources, tools: join(root, "tools"), run };
  const prefix = await new BundledRaster(options).prepare();
  expect(await readFile(join(prefix, pythonName), "utf8")).toBe("python");
  expect(
    await new BundledRaster({
      ...options,
      run: async () => {
        throw Error("must not unpack again");
      },
    }).prepare(),
  ).toBe(prefix);
});
it("rejects a damaged archive before running any bundled code", async () => {
  const resources = await fixture();
  await writeFile(join(resources, "environment.tar"), "damaged");
  await expect(
    new BundledRaster({
      resources,
      tools: join(root, "tools"),
      run: async () => {
        throw Error("executed");
      },
    }).prepare(),
  ).rejects.toThrow(/digest/);
});
it("rejects a bundle built for another platform", async () => {
  const resources = await fixture("other-platform");
  await expect(
    new BundledRaster({ resources, tools: join(root, "tools") }).prepare(),
  ).rejects.toThrow(/platform/);
});
it("does not mark interrupted unpacking ready and allows a later retry", async () => {
  const resources = await fixture();
  const tools = join(root, "tools");
  await expect(
    new BundledRaster({
      resources,
      tools,
      run: async () => {
        throw Error("interrupted");
      },
    }).prepare(),
  ).rejects.toThrow("interrupted");
  await expect(
    new BundledRaster({
      resources,
      tools,
      run: async (executable, args) => {
        if (executable.endsWith(unpackName)) {
          const output = args[args.indexOf("--output-directory") + 1];
          await mkdir(join(output, "env/bin"), { recursive: true });
          await writeFile(join(output, "env", pythonName), "python");
        }
      },
    }).prepare(),
  ).resolves.toContain("env");
});
it("cancels tracked extraction and removes its partial environment", async () => {
  const resources = await fixture();
  const tools = join(root, "tools");
  const controller = new AbortController();
  const bundle = new BundledRaster({ resources, tools });
  await expect(
    bundle.prepare(controller.signal, async () => {
      controller.abort();
      controller.signal.throwIfAborted();
    }),
  ).rejects.toThrow();
  const { readdir } = await import("node:fs/promises");
  expect(await readdir(tools)).toEqual([]);
});
it.each(["stale", "fresh", "live"])(
  "handles a %s raster setup lock safely",
  async (kind) => {
    const resources = await fixture();
    const tools = join(root, "tools");
    await mkdir(tools);
    const key = createHash("sha256").update("archive").digest("hex");
    const lock = join(tools, `.bundled-raster-${key}.lock`);
    await writeFile(lock, kind === "live" ? String(process.pid) : "");
    if (kind !== "fresh") {
      const { utimes } = await import("node:fs/promises");
      await utimes(lock, new Date(0), new Date(0));
    }
    const bundle = new BundledRaster({
      resources,
      tools,
      run: async (executable, args) => {
        if (executable.endsWith(unpackName)) {
          const output = args[args.indexOf("--output-directory") + 1];
          await mkdir(join(output, "env/bin"), { recursive: true });
          await writeFile(join(output, "env", pythonName), "python");
        }
      },
    });
    if (kind === "stale")
      await expect(bundle.prepare()).resolves.toContain("env");
    else await expect(bundle.prepare()).rejects.toThrow(/another app window/);
  },
);
it("validates point-cloud bundles using their own runtime instead of raster imports", async () => {
  const resources = await fixture();
  const file = join(resources, "bundle.json");
  const manifest = JSON.parse(await readFile(file, "utf8"));
  manifest.capability = "pointcloud";
  await writeFile(file, JSON.stringify(manifest));
  const commands: string[][] = [];
  await new BundledRaster({
    resources,
    tools: join(root, "tools"),
    run: async (executable, args) => {
      commands.push(args);
      if (executable.endsWith(unpackName)) {
        const output = args[args.indexOf("--output-directory") + 1];
        await mkdir(join(output, "env/bin"), { recursive: true });
        await writeFile(join(output, "env", pythonName), "python");
      }
    },
  }).prepare();
  expect(
    commands.some(
      (args) => args[0] === "-c" && args[1].includes("import pdal"),
    ),
  ).toBe(true);
});
