import { execFile } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);
const packageDirectory = resolve(import.meta.dirname, "..");
const stageScript = join(packageDirectory, "scripts/stage-resources.mjs");
const verifyScript = join(packageDirectory, "scripts/verify-resources.mjs");

const fixtureFiles: Record<string, string> = {
  "apps/local-service/dist/node_modules/@napi-rs/canvas/package.json":
    '{"name":"@napi-rs/canvas"}\n',
  "apps/local-service/dist/example-assets/example-edge-of-ice/kronebreen-monthly.csv":
    "month,area\n2015-01,10\n",
  "apps/local-service/dist/service.js": "export const service = true;\n",
  "apps/local-service/dist/service.js.LICENSE.txt":
    "Bundled service licenses\n",
  "dist/editor/index.html": "<main>editor</main>\n",
  "dist/viewer/index.html": "<main>viewer</main>\n",
  "dist/viewer/review.html": '<div id="root"></div>\n',
  "pixi.toml": "[workspace]\nname = 'fixture'\n",
  "pixi.lock": "version: 6\n",
  "conversion/worker/models.py": "class Job: pass\n",
  "conversion/worker/worker.py": "print('worker')\n",
  "conversion/schema/conversion-v1.schema.json": "{}\n",
  "scripts/install-pixi.mjs": "export {};\n",
  LICENSE: "Fixture license\n",
  "docs/provenance/cng-sandbox-MIT.txt": "MIT License fixture\n",
  "apps/desktop/resources/credits/THIRD_PARTY_NOTICES.md":
    "# Third-party notices\n",
  "node_modules/@fontsource-variable/plus-jakarta-sans/LICENSE":
    "SIL Open Font License 1.1 — Plus Jakarta Sans\n",
  "node_modules/@fontsource/dm-mono/LICENSE":
    "SIL Open Font License 1.1 — DM Mono\n",
};

const expectedFiles = [
  "service/example-assets/example-edge-of-ice/kronebreen-monthly.csv",
  "service/node_modules/@napi-rs/canvas/package.json",
  "credits/EARTH_STORIES_LICENSE",
  "credits/CNG_SANDBOX_LICENSE",
  "credits/THIRD_PARTY_NOTICES.md",
  "credits/PLUS_JAKARTA_SANS_LICENSE",
  "credits/DM_MONO_LICENSE",
  "editor/index.html",
  "resource-manifest.json",
  "service/service.js",
  "service/service.js.LICENSE.txt",
  "viewer/index.html",
  "viewer/review.html",
  "conversion/contract/conversion-v1.schema.json",
  "conversion/install-pixi.mjs",
  "conversion/pixi.lock",
  "conversion/pixi.toml",
  "conversion/worker/models.py",
  "conversion/worker/worker.py",
].sort();

async function createFixture(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "earth-stories-resources-"));
  for (const [relativePath, contents] of Object.entries(fixtureFiles)) {
    const path = join(root, relativePath);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, contents);
  }
  return root;
}

async function listFiles(root: string, directory = root): Promise<string[]> {
  const { readdir } = await import("node:fs/promises");
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(root, path)));
    else files.push(path.slice(root.length + 1).replaceAll("\\", "/"));
  }
  return files.sort();
}

describe("packaged desktop resources", () => {
  it("stages the read-only runtime contract and records every shipped file", async () => {
    const repository = await createFixture();
    const output = join(repository, "build", "resources");

    await execFileAsync(process.execPath, [
      stageScript,
      "--repository",
      repository,
      "--output",
      output,
    ]);

    expect(await listFiles(output)).toEqual(expectedFiles);
    expect(
      await readFile(
        join(
          output,
          "service/example-assets/example-edge-of-ice/kronebreen-monthly.csv",
        ),
        "utf8",
      ),
    ).toBe("month,area\n2015-01,10\n");
    const manifest = JSON.parse(
      await readFile(join(output, "resource-manifest.json"), "utf8"),
    ) as { files: Array<{ path: string; sha256: string }> };
    expect(manifest.files.map((entry) => entry.path).sort()).toEqual(
      expectedFiles.filter((path) => path !== "resource-manifest.json"),
    );
    expect(
      manifest.files.every((entry) => /^[a-f0-9]{64}$/.test(entry.sha256)),
    ).toBe(true);
  });

  it("ships the open font licenses next to the fonts they cover", async () => {
    const repository = await createFixture();
    const output = join(repository, "build", "resources");

    await execFileAsync(process.execPath, [
      stageScript,
      "--repository",
      repository,
      "--output",
      output,
    ]);

    expect(
      await readFile(join(output, "credits/PLUS_JAKARTA_SANS_LICENSE"), "utf8"),
    ).toContain("SIL Open Font License");
    expect(
      await readFile(join(output, "credits/DM_MONO_LICENSE"), "utf8"),
    ).toContain("SIL Open Font License");

    const { rm } = await import("node:fs/promises");
    await rm(join(repository, "node_modules/@fontsource/dm-mono/LICENSE"));
    const error = await execFileAsync(process.execPath, [
      stageScript,
      "--repository",
      repository,
      "--output",
      output,
    ]).catch((cause: unknown) => cause as { message: string; stderr: string });
    expect(`${error.message}\n${error.stderr}`).toContain(
      "Missing required resource: node_modules/@fontsource/dm-mono/LICENSE",
    );
  });

  it("fails before replacing staged resources when a required input is absent", async () => {
    const repository = await createFixture();
    const output = join(repository, "build", "resources");
    await mkdir(output, { recursive: true });
    await writeFile(join(output, "keep.txt"), "previous staging output\n");
    const { rm } = await import("node:fs/promises");
    await rm(join(repository, "pixi.lock"));

    const error = await execFileAsync(process.execPath, [
      stageScript,
      "--repository",
      repository,
      "--output",
      output,
    ]).catch((cause: unknown) => cause as { message: string; stderr: string });

    expect(`${error.message}\n${error.stderr}`).toContain(
      "Missing required resource: pixi.lock",
    );
    expect(await readFile(join(output, "keep.txt"), "utf8")).toBe(
      "previous staging output\n",
    );
  });

  it.each(["linux-unpacked", "win-unpacked"])(
    "verifies the %s package and detects resource drift",
    async (outputDirectory) => {
      const repository = await createFixture();
      const staged = join(repository, "build", "resources");
      const packaged = join(
        repository,
        "build/artifacts",
        outputDirectory,
        "resources",
      );
      await execFileAsync(process.execPath, [
        stageScript,
        "--repository",
        repository,
        "--output",
        staged,
      ]);
      await cp(staged, packaged, { recursive: true });
      await writeFile(join(packaged, "app.asar"), "packaged application\n");
      const targetArgs =
        outputDirectory === "win-unpacked" ? ["--target", "nsis"] : [];
      if (targetArgs.length)
        await writeFile(join(packaged, "elevate.exe"), "NSIS helper\n");

      await expect(
        execFileAsync(process.execPath, [
          verifyScript,
          ...targetArgs,
          "--resources",
          packaged,
          "--manifest",
          join(staged, "resource-manifest.json"),
        ]),
      ).resolves.toMatchObject({ stderr: "" });

      if (targetArgs.length) {
        await rm(join(packaged, "elevate.exe"));
        await expect(
          execFileAsync(process.execPath, [
            verifyScript,
            ...targetArgs,
            "--resources",
            packaged,
            "--manifest",
            join(staged, "resource-manifest.json"),
          ]),
        ).rejects.toMatchObject({
          stderr: expect.stringContaining(
            "Packaged resource tree does not match manifest",
          ),
        });
        await writeFile(join(packaged, "elevate.exe"), "NSIS helper\n");
      }

      await writeFile(
        join(packaged, "conversion/worker/worker.py"),
        "tampered\n",
      );
      const error = await execFileAsync(process.execPath, [
        verifyScript,
        ...targetArgs,
        "--resources",
        packaged,
        "--manifest",
        join(staged, "resource-manifest.json"),
      ]).catch(
        (cause: unknown) => cause as { message: string; stderr: string },
      );
      expect(`${error.message}\n${error.stderr}`).toContain(
        "Resource digest mismatch: conversion/worker/worker.py",
      );

      await cp(staged, packaged, { recursive: true, force: true });
      await writeFile(
        join(packaged, "resource-manifest.json"),
        '{"formatVersion":1,"files":[]}\n',
      );
      const manifestError = await execFileAsync(process.execPath, [
        verifyScript,
        ...targetArgs,
        "--resources",
        packaged,
        "--manifest",
        join(staged, "resource-manifest.json"),
      ]).catch(
        (cause: unknown) => cause as { message: string; stderr: string },
      );
      expect(`${manifestError.message}\n${manifestError.stderr}`).toContain(
        "Packaged resource manifest does not match staged manifest",
      );

      await cp(staged, packaged, { recursive: true, force: true });
      await writeFile(join(packaged, "unexpected.txt"), "undeclared\n");
      const unexpectedError = await execFileAsync(process.execPath, [
        verifyScript,
        ...targetArgs,
        "--resources",
        packaged,
        "--manifest",
        join(staged, "resource-manifest.json"),
      ]).catch(
        (cause: unknown) => cause as { message: string; stderr: string },
      );
      expect(`${unexpectedError.message}\n${unexpectedError.stderr}`).toContain(
        "Packaged resource tree does not match manifest",
      );
    },
  );

  it.each(["mac-arm64", "mac"])(
    "verifies the %s pilot resources and rejects a modified packaged icon",
    async (outputDirectory) => {
      const repository = await createFixture();
      const staged = join(repository, "build/resources");
      const packaged = join(
        repository,
        "build/artifacts",
        outputDirectory,
        "Earth Stories.app/Contents/Resources",
      );
      const icon = join(repository, "build/icon.icns");
      await execFileAsync(process.execPath, [
        stageScript,
        "--repository",
        repository,
        "--output",
        staged,
      ]);
      await cp(staged, packaged, { recursive: true });
      await writeFile(join(packaged, "app.asar"), "packaged application\n");
      await writeFile(icon, "expected icon bytes\n");
      await cp(icon, join(packaged, "icon.icns"));
      const args = [
        verifyScript,
        "--resources",
        packaged,
        "--manifest",
        join(staged, "resource-manifest.json"),
        "--icon",
        icon,
      ];

      await expect(
        execFileAsync(process.execPath, args),
      ).resolves.toMatchObject({
        stderr: "",
      });

      await writeFile(join(packaged, "icon.icns"), "different icon bytes\n");
      await expect(execFileAsync(process.execPath, args)).rejects.toMatchObject(
        {
          stderr: "Packaged icon does not match expected icon\n",
        },
      );

      await cp(icon, join(packaged, "icon.icns"));
      await writeFile(join(packaged, "unexpected.txt"), "undeclared\n");
      await expect(execFileAsync(process.execPath, args)).rejects.toMatchObject(
        {
          stderr: expect.stringContaining(
            "Packaged resource tree does not match manifest",
          ),
        },
      );
    },
  );
});

it("includes the raster archive and its unpacker in staged integrity records", async () => {
  const repository = await createFixture();
  const bundle = join(repository, "raster-bundle");
  await mkdir(bundle);
  await writeFile(join(bundle, "environment.tar"), "offline bytes");
  await writeFile(join(bundle, "pixi-unpack"), "unpacker");
  await writeFile(join(bundle, "bundle.json"), "{}");
  const output = join(repository, "build/resources");
  await execFileAsync(process.execPath, [
    stageScript,
    "--repository",
    repository,
    "--output",
    output,
    "--raster-bundle",
    bundle,
  ]);
  const manifest = JSON.parse(
    await readFile(join(output, "resource-manifest.json"), "utf8"),
  );
  expect(manifest.files).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ path: "conversion/raster/environment.tar" }),
      expect.objectContaining({ path: "conversion/raster/pixi-unpack" }),
    ]),
  );
  expect(
    await readFile(join(output, "conversion/raster/environment.tar"), "utf8"),
  ).toBe("offline bytes");
});
