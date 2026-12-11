import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { toComposedProject } from "@earth-stories/story-schema";
import { makeArtworkProject } from "../../story-schema/src/test-fixtures/artwork.js";
import { buildPublication } from "./build.js";
import { compileProject } from "./compile.js";
import { inventoryPublicationDependencies } from "./dependencies.js";

it("keeps unused references and derivative parents in the project but out of the actual publication", async () => {
  const root = await mkdtemp(join(tmpdir(), "reference-export-"));
  try {
    const project = makeArtworkProject();
    project.visualSequences = [];
    const original = project.sources[0]!;
    if (original.kind !== "image") throw Error("fixture");
    project.sources.push(
      {
        ...original,
        id: "private-reference",
        path: "assets/private.png",
        referenceUsage: "reference",
      },
      {
        ...original,
        id: "derivative",
        path: "assets/derived.png",
        provenance: { ...original.provenance, parentSourceId: "original" },
      },
    );
    project.presentation = {
      version: 1,
      sections: [
        {
          id: "shared",
          name: "Shared",
          layout: "overlay",
          sceneId: project.artworkScenes[1]!.id,
          transition: "fade",
          mobileLayout: "stacked",
          steps: [
            {
              id: "one",
              contentIds: ["opening:text", "opening:media"],
              sceneProgress: 0,
              mediaPlacement: "inline",
            },
          ],
        },
      ],
    };
    const image = project.artworkScenes[1]!.layers[0]!;
    if (image.kind !== "image") throw Error("fixture");
    image.sourceId = "derivative";
    const directory = join(root, "project");
    await mkdir(join(directory, "assets"), { recursive: true });
    // Small valid PNG; each source has distinct bytes so leakage is observable.
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6SaoAAAAASUVORK5CYII=",
      "base64",
    );
    for (const [name, suffix] of [
      ["swatch.png", "original"],
      ["private.png", "private"],
      ["derived.png", "derived"],
    ])
      await writeFile(
        join(directory, "assets", name!),
        Buffer.concat([png, Buffer.from(suffix!)]),
      );
    await writeFile(
      join(directory, "story.json"),
      JSON.stringify(toComposedProject(project)),
    );
    const output = join(root, "publication");
    const manifest = await buildPublication({
      projectDirectory: directory,
      outputDirectory: output,
    });
    expect(manifest.assets.map((a) => a.id)).toEqual(["derivative"]);
    expect(manifest.assets[0]!.provenance.parentSourceId).toBe("original");
    expect(
      manifest.dependencies.some(
        (d) => d.owner.type === "source" && d.owner.id !== "derivative",
      ),
    ).toBe(false);
    expect(await readdir(join(output, "assets"))).toEqual(["derivative.png"]);
    expect(
      (await readFile(join(output, "assets/derivative.png"))).equals(
        Buffer.concat([png, Buffer.from("derived")]),
      ),
    ).toBe(true);
    const saved = JSON.parse(
      await readFile(join(directory, "story.json"), "utf8"),
    );
    expect(saved.sources).toHaveLength(3);
    expect((await readdir(join(directory, "assets"))).sort()).toEqual([
      "derived.png",
      "private.png",
      "swatch.png",
    ]);
    expect(
      JSON.parse(
        await readFile(join(output, "publication.json"), "utf8"),
      ).assets.map((a: { id: string }) => a.id),
    ).toEqual(["derivative"]);
    // Rebuilding after removing a placement must remove the old public derivative too.
    project.presentation.sections = [];
    await writeFile(
      join(directory, "story.json"),
      JSON.stringify(toComposedProject(project)),
    );
    const rebuilt = await buildPublication({
      projectDirectory: directory,
      outputDirectory: output,
    });
    expect(rebuilt.assets).toEqual([]);
    await expect(
      readFile(join(output, "assets/derivative.png")),
    ).rejects.toThrow();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it("includes a reference explicitly used by a chapter, sequence or companion artwork", () => {
  for (const placement of ["chapter", "sequence", "accent"] as const) {
    const project = makeArtworkProject();
    project.sources[0]!.referenceUsage = "reference";
    if (placement === "chapter") {
      project.visualSequences = [];
      project.chapters = [
        {
          id: "opening",
          type: "image",
          title: "Shown",
          narrative: "",
          sourceId: "original",
          alt: "Original",
          caption: "",
        },
      ];
    } else if (placement === "accent") {
      const sequence = project.visualSequences![0]!;
      project.visualSequences = [];
      project.visualAccents = [
        {
          id: "companion",
          chapterId: "opening",
          sceneId: sequence.sceneId,
          alt: "Companion",
          placement: "leading",
        },
      ];
    }
    expect(compileProject(project).assets.map((a) => a.id)).toContain(
      "original",
    );
    expect(
      inventoryPublicationDependencies(project).some(
        (d) => d.id === "source:original:data",
      ),
    ).toBe(true);
  }
});
