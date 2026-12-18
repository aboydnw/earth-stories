import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  utimes,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { rm } from "node:fs/promises";
import { parseStoryProject } from "@earth-stories/story-schema";
import { ProjectStore } from "./store.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

async function createStore(): Promise<ProjectStore> {
  const root = await mkdtemp(join(tmpdir(), "earth-stories-test-"));
  roots.push(root);
  return new ProjectStore(root);
}

describe("ProjectStore", () => {
  it("creates, lists, reads, and atomically saves a project", async () => {
    const store = await createStore();
    const created = await store.create({ title: "River Atlas" });
    expect(created.id).toBe("river-atlas");
    expect(created.publication.theme).toBe("article");
    expect(await store.list()).toEqual([
      expect.objectContaining({ id: "river-atlas", chapterCount: 1 }),
    ]);

    const saved = await store.save(created.id, {
      ...created,
      metadata: { ...created.metadata, title: "River Atlas: Field Notes" },
    });
    expect(saved.metadata.title).toBe("River Atlas: Field Notes");
    expect((await store.read(created.id)).metadata.title).toBe(
      "River Atlas: Field Notes",
    );

    const backups = await readdir(
      join(store.root, created.id, ".earth-stories", "backups"),
    );
    expect(backups).toHaveLength(1);
    const stored = JSON.parse(
      await readFile(join(store.root, created.id, "story.json"), "utf8"),
    );
    expect(stored.schema).toBe("earth-stories/project/v6");
    expect(stored.chapters[0]).not.toHaveProperty("narrative");
    expect(parseStoryProject(stored)).toEqual(saved);
  });

  it("allocates unique project IDs", async () => {
    const store = await createStore();
    expect((await store.create({ title: "River Atlas" })).id).toBe(
      "river-atlas",
    );
    expect((await store.create({ title: "River Atlas" })).id).toBe(
      "river-atlas-2",
    );
    expect((await store.create({ title: "Example Antakya" })).id).toBe(
      "story-example-antakya",
    );
    expect((await store.create({ title: "CON" })).id).toBe("con-story");
  });

  it("archives a project outside the active workspace", async () => {
    const store = await createStore();
    const project = await store.create({ title: "Finished draft" });
    await store.archive(project.id);
    expect(await store.list()).toEqual([]);
    await expect(store.read(project.id)).rejects.toThrow();
    expect(await readdir(join(store.root, ".trash"))).toHaveLength(1);
  });

  it("creates one editable local copy for each example template", async () => {
    const store = await createStore();
    const initial = await store.create({ title: "Example River" });
    const template = await store.save(initial.id, {
      ...initial,
      publication: { ...initial.publication, theme: "editorial" },
    });
    const copy = await store.createFromTemplate({
      ...template,
      id: "example-master",
      metadata: {
        ...template.metadata,
        title: "Example River copy",
        description: "A curated starting point",
      },
    });
    const reopened = await store.createFromTemplate({
      ...template,
      id: "example-master",
      metadata: {
        ...template.metadata,
        title: "A changed catalog title",
      },
    });
    expect(copy.publication.theme).toBe("editorial");
    expect(copy.id).toBe("example-master");
    expect(copy.metadata.description).toBe("A curated starting point");
    expect(reopened).toEqual(copy);
    expect(
      (await store.list()).filter(({ id }) => id === copy.id),
    ).toHaveLength(1);
    expect(await store.read(template.id)).toEqual(template);
  });

  it("writes bundled asset files when materializing a template", async () => {
    const store = await createStore();
    const template = await store.create({ title: "Example River" });
    const copy = await store.createFromTemplate(
      { ...template, id: "example-river" },
      [
        {
          path: "assets/overview.png",
          contents: new Uint8Array([1, 2, 3, 4]),
        },
      ],
    );
    expect(
      await readFile(store.assetPath(copy.id, "assets/overview.png")),
    ).toEqual(Buffer.from([1, 2, 3, 4]));

    const reopened = await store.createFromTemplate(
      { ...template, id: "example-river" },
      [{ path: "assets/overview.png", contents: new Uint8Array([9, 9]) }],
    );
    expect(reopened).toEqual(copy);
    expect(
      await readFile(store.assetPath(copy.id, "assets/overview.png")),
    ).toEqual(Buffer.from([1, 2, 3, 4]));
  });

  it("cleans up a template materialization that fails partway through", async () => {
    const store = await createStore();
    const template = await store.create({ title: "Example River" });
    const broken = { ...template, id: "example-river" };
    const goodFile = {
      path: "assets/first.txt",
      contents: new TextEncoder().encode("a"),
    };
    const escapingFile = {
      path: "../escape.txt",
      contents: new TextEncoder().encode("b"),
    };

    await expect(
      store.createFromTemplate(broken, [goodFile, escapingFile]),
    ).rejects.toThrow("escapes the project directory");
    expect(await readdir(store.root)).not.toContain(broken.id);

    const recovered = await store.createFromTemplate(broken, [goodFile]);
    expect(recovered.id).toBe(broken.id);
    expect(
      await readFile(store.assetPath(broken.id, goodFile.path), "utf8"),
    ).toBe("a");
  });

  it("rejects traversal-shaped project and asset paths", async () => {
    const store = await createStore();
    await expect(store.read("../private")).rejects.toThrow(
      "Invalid project ID",
    );
    await store.create({ title: "Safe Project" });
    expect(() => store.assetPath("safe-project", "../../private.txt")).toThrow(
      "escapes the project directory",
    );
  });

  it("imports assets with safe unique filenames", async () => {
    const store = await createStore();
    const project = await store.create({ title: "Asset Story" });
    const first = await store.importAsset(
      project.id,
      "field notes.csv",
      new TextEncoder().encode("label,value\na,2\n"),
    );
    const second = await store.importAsset(
      project.id,
      "field notes.csv",
      new TextEncoder().encode("label,value\nb,3\n"),
    );
    const reserved = await store.importAsset(
      project.id,
      "NUL.geojson",
      new TextEncoder().encode('{"type":"FeatureCollection","features":[]}'),
    );
    const trailing = await store.importAsset(
      project.id,
      "field-notes.",
      new TextEncoder().encode("notes"),
    );
    expect(first.path).toBe("assets/field-notes.csv");
    expect(second.path).toBe("assets/field-notes-2.csv");
    expect(reserved.path).toBe("assets/NUL-file.geojson");
    expect(trailing.path).toBe("assets/field-notes");
    expect(
      await readFile(store.assetPath(project.id, first.path), "utf8"),
    ).toContain("a,2");
  });

  it("streams large imports and removes partial files after a limit failure", async () => {
    const store = await createStore();
    const project = await store.create({ title: "Streaming assets" });
    async function* chunks() {
      yield new Uint8Array([1, 2, 3]);
      yield new Uint8Array([4, 5, 6]);
    }

    await expect(
      store.importAssetStream(project.id, "too-large.laz", chunks(), 5),
    ).rejects.toThrow("local import limit");
    expect(await readdir(join(store.root, project.id, "assets"))).toEqual([]);

    const imported = await store.importAssetStream(
      project.id,
      "points.laz",
      chunks(),
      10,
    );
    expect(imported).toMatchObject({
      path: "assets/points.laz",
      sizeBytes: 6,
    });
  });

  it("surfaces invalid project files in the workspace", async () => {
    const store = await createStore();
    const directory = join(store.root, "older-project");
    await mkdir(directory, { recursive: true });
    await writeFile(
      join(directory, "story.json"),
      JSON.stringify({ schema: "earth-stories/project/v99" }),
    );

    expect(await store.list()).toContainEqual(
      expect.objectContaining({
        id: "older-project",
        invalidReason: expect.stringContaining("Unsupported"),
      }),
    );
  });

  it("rejects stale editor state instead of overwriting a newer save", async () => {
    const store = await createStore();
    const opened = await store.create({ title: "Concurrent edits" });
    await store.save(opened.id, {
      ...opened,
      metadata: { ...opened.metadata, title: "First save" },
    });

    await expect(
      store.save(opened.id, {
        ...opened,
        metadata: { ...opened.metadata, title: "Stale save" },
      }),
    ).rejects.toThrow("changed on disk");
  });

  it("does not allow simultaneous saves to overwrite each other", async () => {
    const store = await createStore();
    const opened = await store.create({ title: "Simultaneous edits" });
    const results = await Promise.allSettled([
      store.save(opened.id, {
        ...opened,
        metadata: { ...opened.metadata, title: "First editor" },
      }),
      store.save(opened.id, {
        ...opened,
        metadata: { ...opened.metadata, title: "Second editor" },
      }),
    ]);
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(
      1,
    );
    expect(results.filter(({ status }) => status === "rejected")).toHaveLength(
      1,
    );
  });

  it("recovers an abandoned write lock", async () => {
    const store = await createStore();
    const project = await store.create({ title: "Recovered story" });
    const lockPath = join(store.root, project.id, ".earth-stories-write.lock");
    await writeFile(lockPath, "abandoned\n");
    const old = new Date(Date.now() - 5 * 60 * 1000);
    await utimes(lockPath, old, old);

    await expect(
      store.save(project.id, {
        ...project,
        metadata: { ...project.metadata, title: "Recovered" },
      }),
    ).resolves.toMatchObject({ metadata: { title: "Recovered" } });
  });
});

it("applies enhancement atomically, preserves backups, refuses stale stories, and recovers a repeated apply", async () => {
  const store = await createStore();
  const source = await store.create({ title: "Existing story" });
  const candidate = {
    ...source,
    chapters: [
      ...source.chapters,
      {
        id: "visual-intro",
        type: "prose" as const,
        title: "Visual context",
        narrative: "Illustrative",
      },
    ],
  };
  const saved = await store.applyEnhancement(source.id, candidate, source);
  expect(saved.chapters).toEqual(candidate.chapters);
  expect(saved.metadata.updated).not.toBe(source.metadata.updated);
  const backupPath = join(
    store.projectPath(source.id),
    ".earth-stories/backups",
  );
  const backups = await readdir(backupPath);
  const storyPath = join(store.projectPath(source.id), "story.json");
  await utimes(storyPath, new Date(0), new Date(0));
  expect(
    await store.applyEnhancement(source.id, candidate, source, async () => {
      throw new Error("Asset changed after successful apply");
    }),
  ).toEqual(saved);
  expect(await readdir(backupPath)).toEqual(backups);
  expect((await stat(storyPath)).mtimeMs).toBe(0);
  const userEdit = await store.save(source.id, {
    ...saved,
    metadata: { ...saved.metadata, title: "Changed by author" },
  });
  await expect(
    store.applyEnhancement(source.id, candidate, source),
  ).rejects.toThrow("changed during generation");
  expect(await store.read(source.id)).toEqual(userEdit);
  expect(
    (
      await readdir(
        join(store.projectPath(source.id), ".earth-stories/backups"),
      )
    ).length,
  ).toBeGreaterThan(0);
});

it("rejects conflicting or invalid supplied assets without changing the story", async () => {
  const { createHash } = await import("node:crypto");
  const { projectSourceSchema } = await import("@earth-stories/story-schema");
  const store = await createStore(),
    source = await store.create({ title: "Artwork approval" });
  const contents = Buffer.from("image bytes"),
    digest = createHash("sha256").update(contents).digest("hex"),
    path = `assets/${digest}.png`;
  const candidate = {
    ...source,
    sources: [
      projectSourceSchema.parse({
        id: "art",
        kind: "image",
        label: "Art",
        path,
      }),
    ],
  };
  const asset = { path, digest, contents };
  await expect(
    store.applyEnhancement(source.id, candidate, source, async () => {}, [
      { ...asset, contents: Buffer.from("tampered") },
    ]),
  ).rejects.toThrow("Invalid supplied artwork");
  expect(await store.read(source.id)).toEqual(source);
  await mkdir(join(store.projectPath(source.id), "assets"), {
    recursive: true,
  });
  await writeFile(
    join(store.projectPath(source.id), path),
    "existing authored asset",
  );
  await expect(
    store.applyEnhancement(source.id, candidate, source, async () => {}, [
      asset,
    ]),
  ).rejects.toThrow("destination conflict");
  expect(await readFile(join(store.projectPath(source.id), path), "utf8")).toBe(
    "existing authored asset",
  );
  expect(await store.read(source.id)).toEqual(source);
});

it("preserves the original legacy file beyond rolling backup retention", async () => {
  const store = await createStore();
  const { legacyArtworkProject } =
    await import("../../story-schema/src/test-fixtures/artwork.js");
  const project = await store.create({ title: "Legacy artwork" });
  const legacy = { ...legacyArtworkProject(), id: project.id };
  const original = JSON.stringify(legacy, null, 2);
  await writeFile(join(store.projectPath(project.id), "story.json"), original);
  let migrated = await store.read(project.id);
  for (let i = 0; i < 22; i++)
    migrated = await store.save(project.id, {
      ...migrated,
      metadata: { ...migrated.metadata, title: `Edit ${i}` },
    });
  expect(
    await readFile(
      join(
        store.projectPath(project.id),
        ".earth-stories",
        "pre-v5-story.json",
      ),
      "utf8",
    ),
  ).toBe(original);
  expect(
    await readdir(
      join(store.projectPath(project.id), ".earth-stories", "backups"),
    ),
  ).toHaveLength(20);
});

it("preserves normalized v5 bytes before adopting manual reader fields", async () => {
  const store = await createStore();
  const created = await store.create({ title: "Existing composition" });
  const legacy = await store.save(created.id, {
    ...created,
    publication: { ...created.publication, theme: "editorial" },
  });
  const path = join(store.projectPath(created.id), "story.json");
  const original = await readFile(path, "utf8");
  expect(JSON.parse(original).schema).toBe("earth-stories/project/v5");
  await store.save(created.id, {
    ...legacy,
    publication: { ...legacy.publication, theme: "article" },
  });
  expect(JSON.parse(await readFile(path, "utf8")).schema).toBe(
    "earth-stories/project/v6",
  );
  expect(
    await readFile(
      join(store.projectPath(created.id), ".earth-stories/pre-v6-story.json"),
      "utf8",
    ),
  ).toBe(original);
  expect((await store.read(created.id)).publication.theme).toBe("article");
});

it("preserves original bytes before adopting scientific evidence", async () => {
  const store = await createStore();
  const created = await store.create({ title: "Scientific migration" });
  const path = join(store.projectPath(created.id), "story.json");
  const original = await readFile(path, "utf8");
  const updated = {
    ...created,
    sources: [
      {
        id: "raster",
        kind: "cog" as const,
        label: "Example",
        locator: "data/example.tif",
        attribution: null,
        sizeBytes: null,
        delivery: "included" as const,
        provenance: {
          publisher: null,
          sourceUrl: null,
          licenseName: null,
          licenseUrl: null,
          dataUpdatedAt: null,
          accessedAt: null,
          staleAfterDays: null,
          temporalCoverage: null,
          spatialCoverage: null,
          transformations: [],
          scientificEvidence: { trainingCount: 0 },
        },
      },
    ],
  };
  await store.save(created.id, updated);
  expect(JSON.parse(await readFile(path, "utf8")).schema).toBe(
    "earth-stories/project/v7",
  );
  expect(
    await readFile(
      join(store.projectPath(created.id), ".earth-stories/pre-v7-story.json"),
      "utf8",
    ),
  ).toBe(original);
  expect(
    (await store.read(created.id)).sources[0]!.provenance.scientificEvidence,
  ).toEqual({ trainingCount: 0 });
});
