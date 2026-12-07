import { it, expect } from "vitest";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { composedFixture } from "./test-fixtures/composition.js";
import { compileProject } from "./compile.js";
import { buildArchivalHtml } from "./archive.js";
it("preserves shared scene states, original passages and evidence in the archive", async () => {
  const root = await mkdtemp(join(tmpdir(), "composition-archive-"));
  try {
    await mkdir(join(root, "assets"));
    await writeFile(
      join(root, "assets/swatch.png"),
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aB0cAAAAASUVORK5CYII=",
        "base64",
      ),
    );
    await writeFile(
      join(root, "assets/values.csv"),
      "year,value\n2020,10\n2024,5\n",
    );
    const project = composedFixture();
    const html = await buildArchivalHtml({
      project,
      manifest: compileProject(project),
      projectDirectory: root,
    });
    expect(html).toContain("Supplied fjord");
    expect(html.match(/The glacier retreated\./g)).toHaveLength(1);
    expect(html.match(/Here is the evidence\./g)).toHaveLength(1);
    expect(html).toContain("Test survey");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
