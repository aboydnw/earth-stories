import { describe, expect, it } from "vitest";
import { parseStoryProject } from "./project.js";
import {
  makeArtworkProject,
  legacyArtworkProject,
} from "./test-fixtures/artwork.js";

describe("artwork migration", () => {
  it("keeps nested and enclosing artwork independently addressable", () => {
    const p = makeArtworkProject();
    expect(p.schema).toBe("earth-stories/project/v4");
    expect(p.artworkScenes).toHaveLength(2);
    expect(p.artworkScenes[0]).toMatchObject({
      id: "legacy-chapter-0",
      layers: [{ id: "old-shape" }],
    });
    expect(p.artworkScenes[1]).toMatchObject({
      id: "legacy-sequence-0",
      layers: [{ id: "original-image" }],
    });
    expect(p.chapters[0]).toMatchObject({
      id: "opening",
      sceneId: "legacy-chapter-0",
    });
    expect(p.visualSequences?.[0]).toMatchObject({
      id: "fjord-sequence",
      sceneId: "legacy-sequence-0",
    });
    expect(parseStoryProject(p)).toEqual(p);
    expect(makeArtworkProject()).toEqual(p);
  });
  it("does not impose a new scene limit on legacy chapters", () => {
    const raw = legacyArtworkProject();
    raw.chapters = Array.from({ length: 70 }, (_, i) => ({
      ...raw.chapters[0]!,
      id: `chapter-${i}`,
    }));
    raw.visualSequences = [];
    const p = parseStoryProject(raw);
    expect(p.artworkScenes).toHaveLength(70);
    expect(p.artworkScenes[69]?.id).toBe("legacy-chapter-69");
  });
});
