import { describe, expect, it } from "vitest";
import * as schema from "./index.js";
import { makeArtworkProject } from "./test-fixtures/artwork.js";

describe("normalized story persistence", () => {
  it("stores content once and preserves exact authoring content through save/reopen", () => {
    expect(schema.toComposedProject).toBeTypeOf("function");
    const source = makeArtworkProject();
    source.chapters[0]!.narrative =
      "  A **glacier**.\n\n- First\n- Second\n\n[Evidence](https://example.com)\n";
    const saved = schema.toComposedProject(source);
    expect(saved.schema).toBe("earth-stories/project/v5");
    expect(saved.chapters[0]).not.toHaveProperty("narrative");
    expect(
      saved.content.filter(
        (b) => b.kind === "text" && b.markdown.includes("glacier"),
      ),
    ).toHaveLength(1);
    expect(schema.fromComposedProject(saved)).toEqual(source);
    expect(schema.parseStoryProject(JSON.parse(JSON.stringify(saved)))).toEqual(
      source,
    );
  });
  it("preserves every supported media configuration without copying narrative", () => {
    expect(schema.toComposedProject).toBeTypeOf("function");
    const source = makeArtworkProject();
    source.visualSequences = [];
    source.chapters = schema.storyProjectV4Schema.parse({
      ...source,
      chapters: [
        {
          id: "map",
          type: "map",
          title: "Place",
          narrative: "Where",
          sourceId: "map-source",
          camera: { center: [1, 2], zoom: 4 },
        },
        {
          id: "chart",
          type: "chart",
          title: "Evidence",
          narrative: "Why",
          sourceId: "csv",
          chartType: "line",
          xColumn: "year",
          yColumn: "value",
        },
        {
          id: "video",
          type: "video",
          title: "Film",
          narrative: "Watch",
          provider: "youtube",
          videoId: "abc",
          originalUrl: "https://youtube.com/watch?v=abc",
        },
        {
          id: "image",
          type: "image",
          title: "Photo",
          narrative: "Look",
          sourceId: "image",
          alt: "Fjord",
          caption: "Credit",
        },
        {
          id: "tour",
          type: "scrolly",
          title: "Tour",
          narrative: "Travel",
          sourceId: "map-source",
          camera: { center: [3, 4], zoom: 6 },
        },
        {
          id: "flight",
          type: "flyover",
          title: "Flight",
          narrative: "Fly",
          keyframes: [
            { center: [0, 0], zoom: 2 },
            { center: [1, 1], zoom: 4 },
          ],
        },
        {
          id: "prose",
          type: "prose",
          title: "Text",
          narrative: "Keep every word.",
        },
        source.chapters[0],
      ],
    }).chapters;
    const saved = schema.toComposedProject(source);
    expect(saved.content.filter((b) => b.kind === "media")).toHaveLength(7);
    expect(schema.fromComposedProject(saved)).toEqual(source);
  });
  it("retains custom content identities and passage boundaries across the chapter editor", () => {
    const saved = schema.toComposedProject(makeArtworkProject());
    const text = saved.content.find((b) => b.kind === "text")!;
    saved.content = saved.content.filter((b) => b !== text);
    saved.content.unshift(
      { id: "passage-a", kind: "text", markdown: "First.\n\n" },
      { id: "passage-b", kind: "text", markdown: "Second." },
    );
    saved.chapters[0]!.contentIds.splice(0, 1, "passage-a", "passage-b");
    expect(schema.toComposedProject(schema.fromComposedProject(saved))).toEqual(
      saved,
    );
  });
  it("rejects missing, duplicate, unowned and mismatched content before opening", () => {
    expect(schema.toComposedProject).toBeTypeOf("function");
    const saved = schema.toComposedProject(makeArtworkProject());
    const missing = structuredClone(saved);
    missing.chapters[0]!.contentIds.push("missing");
    expect(() => schema.fromComposedProject(missing)).toThrow();
    const duplicate = structuredClone(saved);
    duplicate.chapters[0]!.contentIds.push(
      duplicate.chapters[0]!.contentIds[0]!,
    );
    expect(() => schema.fromComposedProject(duplicate)).toThrow();
    const unowned = structuredClone(saved);
    unowned.content.push({
      id: "orphan",
      kind: "text",
      markdown: "Do not silently lose me.",
    });
    expect(() => schema.fromComposedProject(unowned)).toThrow();
    const mismatch = structuredClone(saved);
    mismatch.chapters[0]!.preset = "video";
    expect(() => schema.fromComposedProject(mismatch)).toThrow();
  });
});
it("rejects bindings that discard a media item or repeat it under another identity", () => {
  const p = makeArtworkProject();
  expect(() =>
    schema.toComposedProject({
      ...p,
      contentBindings: [
        {
          chapterId: "opening",
          blocks: [
            {
              id: "only-text",
              kind: "text",
              length: p.chapters[0]!.narrative.length,
            },
          ],
        },
      ],
    }),
  ).toThrow();
  expect(() =>
    schema.toComposedProject({
      ...p,
      contentBindings: [
        {
          chapterId: "opening",
          blocks: [
            {
              id: "text",
              kind: "text",
              length: p.chapters[0]!.narrative.length,
            },
            { id: "media-a", kind: "media", length: 0 },
            { id: "media-b", kind: "media", length: 0 },
          ],
        },
      ],
    }),
  ).toThrow();
});
