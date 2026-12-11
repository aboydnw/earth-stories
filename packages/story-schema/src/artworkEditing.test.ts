import { expect, it } from "vitest";
import { makeArtworkProject } from "./test-fixtures/artwork.js";
import { resolveArtworkScene } from "./artwork.js";
import {
  applyArtworkEdit,
  copyArtworkHere,
  reuseArtworkScene,
} from "./artworkEditing.js";
const target = { kind: "sequence" as const, id: "fjord-sequence" };
it("moves only the selected scene including its absolute animation tracks", () => {
  const p = makeArtworkProject();
  const scene = resolveArtworkScene(p, target);
  scene.layers[0]!.keyframes = [0, 1].map((at) => ({
    at,
    x: at / 2,
    y: 0,
    scale: 1,
    opacity: 1,
    reveal: 1,
  }));
  const result = applyArtworkEdit(
    p,
    target,
    { kind: "translate", layerIds: ["original-image"], dx: 0.1, dy: 0.2 },
    false,
  );
  if (!result.ok) throw new Error(result.message);
  const layer = resolveArtworkScene(result.project, target).layers[0]!;
  expect(layer.x).toBeCloseTo(0.1);
  expect(layer.keyframes.map((k) => k.x)).toEqual([0.1, 0.6]);
  expect(result.project.artworkScenes[0]).toEqual(p.artworkScenes[0]);
  expect(scene.layers[0]!.x).toBe(0);
});
it("requires a deliberate shared edit or independent copy", () => {
  const p = makeArtworkProject();
  const reused = reuseArtworkScene(p, target, p.artworkScenes[0]!.id);
  if (!reused.ok) throw new Error(reused.message);
  const edit = { kind: "rename-scene" as const, name: "Shared" };
  expect(applyArtworkEdit(reused.project, target, edit, false).ok).toBe(false);
  const shared = applyArtworkEdit(reused.project, target, edit, true);
  if (!shared.ok) throw new Error(shared.message);
  expect(
    resolveArtworkScene(shared.project, { kind: "chapter", id: "opening" })
      .name,
  ).toBe("Shared");
  const copy = copyArtworkHere(shared.project, target, "independent");
  if (!copy.ok) throw new Error(copy.message);
  expect(resolveArtworkScene(copy.project, target).layers[0]!.id).toBe(
    "old-shape",
  );
  const changed = applyArtworkEdit(
    copy.project,
    target,
    { kind: "rename-scene", name: "Local" },
    false,
  );
  if (!changed.ok) throw new Error(changed.message);
  expect(
    resolveArtworkScene(changed.project, { kind: "chapter", id: "opening" })
      .name,
  ).toBe("Shared");
});
it("rejects invalid edits without mutating the original", () => {
  const p = makeArtworkProject();
  const before = structuredClone(p);
  for (const edit of [
    { kind: "translate", layerIds: ["original-image"], dx: 10, dy: 0 },
    { kind: "translate", layerIds: ["missing"], dx: 0, dy: 0 },
    { kind: "remove", layerIds: ["original-image"] },
    { kind: "rename-scene", name: " " },
  ] as const)
    expect(
      applyArtworkEdit(p, target, structuredClone(edit) as any, false).ok,
    ).toBe(false);
  expect(p).toEqual(before);
});
it("respects locks while allowing rename and unlock", () => {
  const p = makeArtworkProject();
  resolveArtworkScene(p, target).layers[0]!.locked = true;
  expect(
    applyArtworkEdit(
      p,
      target,
      { kind: "translate", layerIds: ["original-image"], dx: 0.1, dy: 0 },
      false,
    ).ok,
  ).toBe(false);
  expect(
    applyArtworkEdit(
      p,
      target,
      { kind: "rename-layer", layerId: "original-image", name: "Original" },
      false,
    ).ok,
  ).toBe(true);
  expect(
    applyArtworkEdit(
      p,
      target,
      { kind: "set-locked", layerIds: ["original-image"], value: false },
      false,
    ).ok,
  ).toBe(true);
});
it("resizes a group about its union pivot without replacing custom motion", () => {
  const p = makeArtworkProject(),
    scene = resolveArtworkScene(p, target);
  scene.layers[0]!.x = 0.2;
  scene.layers[0]!.width = 0.2;
  scene.layers.push({ ...scene.layers[0]!, id: "second", x: 0.6 });
  scene.layers[1]!.keyframes = [0, 1].map((at) => ({
    at,
    x: 0.6 + at * 0.1,
    y: 0,
    scale: 1.5,
    rotation: 20,
    opacity: 1,
    reveal: 1,
  }));
  scene.groups = [
    { id: "group", name: "Pair", layerIds: ["original-image", "second"] },
  ];
  const result = applyArtworkEdit(
    p,
    target,
    { kind: "resize", layerIds: scene.groups[0]!.layerIds, factor: 2 },
    false,
  );
  if (!result.ok) throw new Error(result.message);
  const resized = resolveArtworkScene(result.project, target);
  expect(resized.layers[1]!.x).toBeCloseTo(1);
  expect(resized.layers[1]!.keyframes[1]).toMatchObject({
    scale: 1.5,
    rotation: 20,
  });
  expect(resized.layers[1]!.keyframes[1]!.x).toBeCloseTo(1.2);
});
it("moves grouped objects as a stable block and cleans removed memberships", () => {
  const p = makeArtworkProject(),
    scene = resolveArtworkScene(p, target);
  scene.layers.push(
    ...["b", "c", "d"].map((id) => ({ ...scene.layers[0]!, id })),
  );
  scene.groups = [{ id: "g", name: "Pair", layerIds: ["original-image", "c"] }];
  const result = applyArtworkEdit(
    p,
    target,
    {
      kind: "reorder",
      layerIds: ["original-image", "c"],
      direction: "forward",
    },
    false,
  );
  if (!result.ok) throw new Error(result.message);
  expect(
    resolveArtworkScene(result.project, target).layers.map((l) => l.id),
  ).toEqual(["b", "d", "original-image", "c"]);
  const removed = applyArtworkEdit(
    result.project,
    target,
    { kind: "remove", layerIds: ["original-image", "c"] },
    false,
  );
  if (!removed.ok) throw new Error(removed.message);
  expect(resolveArtworkScene(removed.project, target).groups).toEqual([]);
});
it("validates motion bounds and leaves custom tracks intact on failure", async () => {
  const { setSceneMotion } = await import("./artworkEditing.js");
  const p = makeArtworkProject(),
    scene = resolveArtworkScene(p, target);
  scene.layers[0]!.x = -4;
  const before = structuredClone(scene);
  expect(() => setSceneMotion(scene, ["original-image"], "left")).toThrow();
  expect(scene).toEqual(before);
});
