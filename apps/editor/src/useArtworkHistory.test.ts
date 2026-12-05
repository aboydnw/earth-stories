import { expect, it } from "vitest";
import { applyArtworkEdit } from "@earth-stories/story-schema";
import { makeArtworkProject } from "../../../packages/story-schema/src/test-fixtures/artwork.js";
import { ArtworkHistory } from "./useArtworkHistory";
const target = { kind: "sequence" as const, id: "fjord-sequence" };
function moved(p: ReturnType<typeof makeArtworkProject>, dx: number) {
  const result = applyArtworkEdit(
    p,
    target,
    { kind: "translate", layerIds: ["original-image"], dx, dy: 0 },
    false,
  );
  if (!result.ok) throw new Error(result.message);
  return result.project;
}
it("undoes artwork while preserving later narrative and saved timestamps", () => {
  const history = new ArtworkHistory(),
    before = makeArtworkProject(),
    after = moved(before, 0.1);
  history.commit(before, after);
  after.chapters[0]!.narrative = "Later prose";
  after.metadata.updated = "2026-12-05T00:00:00.000Z";
  const result = history.undo(after);
  if (!result.ok) throw new Error(result.message);
  expect(result.project.artworkScenes).toEqual(before.artworkScenes);
  expect(result.project.chapters[0]!.narrative).toBe("Later prose");
  expect(result.project.metadata.updated).toBe(after.metadata.updated);
  const redo = history.redo(result.project);
  if (!redo.ok) throw new Error(redo.message);
  expect(redo.project.artworkScenes).toEqual(after.artworkScenes);
});
it("coalesces gestures, caps history and clears redo after new work", () => {
  const history = new ArtworkHistory(),
    start = makeArtworkProject(),
    one = moved(start, 0.1),
    two = moved(one, 0.2);
  history.commit(start, one, "drag");
  history.commit(one, two, "drag");
  const result = history.undo(two);
  if (!result.ok) throw new Error(result.message);
  expect(result.project.artworkScenes).toEqual(start.artworkScenes);
  expect(history.canUndo).toBe(false);
  history.commit(start, one);
  expect(history.canRedo).toBe(false);
  let current = one;
  for (let i = 0; i < 60; i++) {
    const next = moved(current, 0.001);
    history.commit(current, next);
    current = next;
  }
  let count = 0;
  while (history.canUndo) {
    const r = history.undo(current);
    if (!r.ok) throw new Error(r.message);
    current = r.project;
    count++;
  }
  expect(count).toBe(50);
});
it("rejects conflicting artwork or another project without losing the undo", () => {
  const history = new ArtworkHistory(),
    before = makeArtworkProject(),
    after = moved(before, 0.1);
  history.commit(before, after);
  expect(history.undo(moved(after, 0.1)).ok).toBe(false);
  expect(history.undo({ ...after, id: "other" }).ok).toBe(false);
  expect(history.canUndo).toBe(true);
  history.reset();
  expect(history.canUndo).toBe(false);
});
it("undoes recovery text changes without reverting unrelated title edits", () => {
  const history = new ArtworkHistory(),
    before = makeArtworkProject(),
    after = structuredClone(before);
  after.chapters[0]!.narrative = "Restored supporting words";
  history.commit(before, after);
  after.chapters[0]!.title = "Later title";
  const undone = history.undo(after);
  if (!undone.ok) throw Error(undone.message);
  expect(undone.project.chapters[0]!.narrative).toBe(
    before.chapters[0]!.narrative,
  );
  expect(undone.project.chapters[0]!.title).toBe("Later title");
});
it("restores a removed interlude at its original position and protects later edits", () => {
  const history = new ArtworkHistory(),
    before = makeArtworkProject();
  before.chapters.push(
    {
      id: "interlude",
      type: "illustrated",
      title: "Interlude",
      narrative: "Supporting words",
      sceneId: before.artworkScenes[0]!.id,
      alt: "Art",
      caption: "",
    },
    { id: "ending", type: "prose", title: "Ending", narrative: "" },
  );
  const after = structuredClone(before);
  after.chapters.splice(1, 1);
  history.commit(before, after);
  const undone = history.undo(after);
  if (!undone.ok) throw Error(undone.message);
  expect(undone.project.chapters.map((c) => c.id)).toEqual([
    "opening",
    "interlude",
    "ending",
  ]);
  undone.project.chapters[1]!.title = "Later author title";
  expect(history.redo(undone.project).ok).toBe(false);
});
