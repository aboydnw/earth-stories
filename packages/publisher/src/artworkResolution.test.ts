import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { makeArtworkProject } from "../../story-schema/src/test-fixtures/artwork.js";
import { compileProject } from "./compile.js";
import { resolveProjectArtwork } from "./artworkResolution.js";

it("preserves the pre-migration reader content exactly", () => {
  const baseline = JSON.parse(
    readFileSync(
      new URL(
        "../../story-schema/src/test-fixtures/artwork-publication-v3.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const { build, ...content } = compileProject(makeArtworkProject());
  expect(content).toEqual(baseline);
});
it("strips authoring metadata and keeps hidden images as dependencies", () => {
  const p = makeArtworkProject();
  p.artworkScenes[1]!.layers[0]!.hidden = true;
  const resolved = resolveProjectArtwork(p);
  expect(resolved.schema).toBe("earth-stories/project/v3");
  const layer = resolved.visualSequences?.[0]?.scene.layers[0];
  expect(layer).toMatchObject({
    id: "original-image",
    sourceId: "original",
    opacity: 0,
  });
  expect(layer).not.toHaveProperty("name");
  expect(resolved).not.toHaveProperty("artworkScenes");
  expect(compileProject(p).assets.some((a) => a.id === "original")).toBe(true);
});
it("keeps hidden animated objects hidden at every keyframe", () => {
  const p = makeArtworkProject();
  const layer = p.artworkScenes[0]!.layers[0]!;
  layer.hidden = true;
  layer.keyframes = [0, 1].map((at) => ({
    at,
    x: 0,
    y: 0,
    scale: 1,
    reveal: 1,
    opacity: 1,
  }));
  const c = resolveProjectArtwork(p).chapters[0]!;
  if (c.type !== "illustrated") throw new Error("fixture");
  expect(c.scene.layers[0]!.keyframes.map((k) => k.opacity)).toEqual([0, 0]);
});
