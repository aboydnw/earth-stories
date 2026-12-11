import { describe, expect, it } from "vitest";
import {
  parseStoryProject,
  splitContentPassage,
} from "@earth-stories/story-schema";
import { makeArtworkProject } from "../../story-schema/src/test-fixtures/artwork.js";
import { compileProject } from "./compile.js";
import { compileFocusedChapter } from "./focusedPreview.js";
import { composedFixture } from "./test-fixtures/composition.js";
describe("compiled story composition", () => {
  it("resolves scenes and passage ranges without changing data or duplicating source text", () => {
    const p = composedFixture();
    const manifest = compileProject(p);
    expect(manifest.schema).toBe("earth-stories/publication/v4");
    expect(
      manifest.presentation?.content.find((c) => c.id === "evidence-intro"),
    ).toMatchObject({ chapterId: "opening", kind: "text", start: 23, end: 45 });
    expect(manifest.presentation?.scenes[0]?.scene.layers[0]).toMatchObject({
      kind: "image",
      assetId: "original",
    });
    expect(manifest.chapters[1]).toMatchObject({
      type: "chart",
      assetId: "measurements",
      xColumn: "year",
      yColumn: "value",
    });
    expect(
      manifest.assets.find((a) => a.id === "measurements")?.attribution,
    ).toBe("Test survey");
    expect(compileProject(p)).toEqual(manifest);
  });
  it("keeps the complete shared composition and its assets in focused chapter preview", () => {
    const result = compileFocusedChapter(composedFixture(), "facts");
    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      expect(result.manifest.presentation?.sections).toHaveLength(1);
      expect(result.manifest.assets.map((a) => a.id)).toContain("original");
      expect(result.manifest.chapters.map((c) => c.id)).toEqual([
        "opening",
        "facts",
      ]);
    }
  });
});
it("rejects manifests that hide, duplicate or skip authored content through invalid presentation ranges", async () => {
  const { parsePublicationManifest } =
    await import("@earth-stories/story-schema");
  const manifest = compileProject(composedFixture());
  const missing = structuredClone(manifest);
  missing.presentation!.content = missing.presentation!.content.filter(
    (c) => c.id !== "facts:media",
  );
  missing.presentation!.sections = [];
  expect(() => parsePublicationManifest(missing)).toThrow();
  const truncated = structuredClone(manifest);
  const first = truncated.presentation!.content[0]!;
  if (first.kind === "text") first.start = 2;
  expect(() => parsePublicationManifest(truncated)).toThrow();
  const skipped = structuredClone(manifest);
  skipped.presentation!.sections[0]!.steps.splice(1, 1);
  expect(() => parsePublicationManifest(skipped)).toThrow();
});
it("keeps all shared sections that touch a focused chapter", () => {
  const p = composedFixture(),
    s = p.presentation!.sections[0]!;
  p.presentation!.sections = [
    { ...s, id: "first", steps: s.steps.slice(0, 1) },
    { ...s, id: "second", steps: s.steps.slice(1) },
  ];
  const result = compileFocusedChapter(p, "opening");
  expect(result.status).toBe("ready");
  if (result.status === "ready")
    expect(result.manifest.presentation?.sections.map((s) => s.id)).toEqual([
      "first",
      "second",
    ]);
});
