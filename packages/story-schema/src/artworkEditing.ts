import { parseStoryProject, type StoryProject } from "./project.js";
import {
  artworkSceneSchema,
  listArtworkPlacements,
  resolveArtworkScene,
  type ArtworkLayer,
  type ArtworkScene,
  type ArtworkTarget,
} from "./artwork.js";
import type { SceneLayer } from "./illustration.js";
export type LayerMotion = "still" | "rise" | "left" | "right" | "closer";
export type SceneEdit =
  | { kind: "rename-scene"; name: string }
  | { kind: "rename-layer"; layerId: string; name: string }
  | { kind: "set-hidden" | "set-locked"; layerIds: string[]; value: boolean }
  | { kind: "translate"; layerIds: string[]; dx: number; dy: number }
  | { kind: "resize"; layerIds: string[]; factor: number }
  | { kind: "opacity"; layerIds: string[]; value: number }
  | { kind: "reorder"; layerIds: string[]; direction: "forward" | "backward" }
  | { kind: "group"; id: string; name: string; layerIds: string[] }
  | { kind: "ungroup"; groupId: string }
  | { kind: "remove"; layerIds: string[] }
  | { kind: "add-layer"; layer: ArtworkLayer }
  | { kind: "duplicate-layer"; layerId: string; newLayerId: string }
  | { kind: "replace-motion"; layerIds: string[]; preset: LayerMotion }
  | { kind: "set-layer"; layer: ArtworkLayer }
  | {
      kind: "set-scene";
      values: Partial<
        Pick<
          ArtworkScene,
          | "staticProgress"
          | "motionStrength"
          | "scrollLength"
          | "focalX"
          | "width"
          | "height"
        >
      >;
    };
export type EditResult =
  { ok: true; project: StoryProject } | { ok: false; message: string };

export function translateArtworkLayer<T extends SceneLayer>(
  layer: T,
  dx: number,
  dy: number,
): T {
  return {
    ...layer,
    x: layer.x + dx,
    y: layer.y + dy,
    keyframes: layer.keyframes.map((k) => ({ ...k, x: k.x + dx, y: k.y + dy })),
  };
}
export function replaceLayerMotion<T extends SceneLayer>(
  layer: T,
  preset: LayerMotion,
): T {
  if (preset === "still") return { ...layer, keyframes: [] };
  const start = {
    at: 0,
    x: layer.x,
    y: layer.y,
    scale: 1,
    opacity: 1,
    reveal: 1,
  };
  const end = { ...start, at: 1 };
  if (preset === "rise") end.y -= 0.04;
  if (preset === "left") end.x -= 0.04;
  if (preset === "right") end.x += 0.04;
  if (preset === "closer") {
    end.scale = 1.04;
    end.x -= layer.width * 0.02;
    end.y -= layer.height * 0.02;
  }
  return { ...layer, keyframes: [start, end] };
}
function selectedLayers(scene: ArtworkScene, ids: string[]): ArtworkLayer[] {
  if (!ids.length || new Set(ids).size !== ids.length)
    throw new Error("Select one or more distinct objects.");
  return ids.map((id) => {
    const layer = scene.layers.find((l) => l.id === id);
    if (!layer) throw new Error(`Unknown object: ${id}`);
    return layer;
  });
}
function unlocked(layers: ArtworkLayer[]) {
  if (layers.some((l) => l.locked))
    throw new Error("Unlock the selected objects before editing them.");
}
export function setSceneMotion(
  scene: ArtworkScene,
  layerIds: string[],
  preset: LayerMotion,
): ArtworkScene {
  const layers = selectedLayers(scene, layerIds);
  unlocked(layers);
  return artworkSceneSchema.parse({
    ...scene,
    layers: scene.layers.map((l) =>
      layerIds.includes(l.id) ? replaceLayerMotion(l, preset) : l,
    ),
  });
}
function transaction(
  project: StoryProject,
  change: (next: StoryProject) => void,
): EditResult {
  try {
    const next = structuredClone(project);
    change(next);
    return { ok: true, project: parseStoryProject(next) };
  } catch (cause) {
    return {
      ok: false,
      message:
        cause instanceof Error
          ? cause.message
          : "This artwork change is invalid.",
    };
  }
}
function bind(project: StoryProject, target: ArtworkTarget, sceneId: string) {
  const placement =
    target.kind === "chapter"
      ? project.chapters.find(
          (c) => c.id === target.id && c.type === "illustrated",
        )
      : target.kind === "sequence"
        ? project.visualSequences?.find((s) => s.id === target.id)
        : target.kind === "section"
          ? project.presentation?.sections.find((s) => s.id === target.id)
          : project.visualAccents?.find((a) => a.id === target.id);
  if (!placement || !("sceneId" in placement))
    throw new Error("The artwork placement no longer exists.");
  placement.sceneId = sceneId;
}
export function copyArtworkHere(
  project: StoryProject,
  target: ArtworkTarget,
  newSceneId: string,
): EditResult {
  return transaction(project, (next) => {
    if (next.artworkScenes.some((s) => s.id === newSceneId))
      throw new Error("This scene ID is already in use.");
    const scene = resolveArtworkScene(next, target);
    next.artworkScenes.push({
      ...structuredClone(scene),
      id: newSceneId,
      name: `${scene.name.slice(0, 193)} (copy)`,
    });
    bind(next, target, newSceneId);
  });
}
export function reuseArtworkScene(
  project: StoryProject,
  target: ArtworkTarget,
  sceneId: string,
): EditResult {
  return transaction(project, (next) => {
    if (!next.artworkScenes.some((s) => s.id === sceneId))
      throw new Error("The selected scene no longer exists.");
    bind(next, target, sceneId);
  });
}
export function applyArtworkEdit(
  project: StoryProject,
  target: ArtworkTarget,
  edit: SceneEdit,
  shared: boolean,
): EditResult {
  return transaction(project, (next) => {
    const scene = resolveArtworkScene(next, target);
    if (
      !shared &&
      listArtworkPlacements(next).filter((p) => p.sceneId === scene.id).length >
        1
    )
      throw new Error(
        "This scene is shared. Choose Edit shared scene or Make a copy here.",
      );
    const ids =
      "layerIds" in edit
        ? edit.layerIds
        : "layerId" in edit
          ? [edit.layerId]
          : edit.kind === "set-layer"
            ? [edit.layer.id]
            : [];
    const layers = ids.length ? selectedLayers(scene, ids) : [];
    if ("layerIds" in edit && !layers.length)
      throw new Error("Select an object first.");
    if (!["rename-layer", "set-locked", "set-hidden"].includes(edit.kind))
      unlocked(layers);
    const replace = (fn: (l: ArtworkLayer) => ArtworkLayer) => {
      scene.layers = scene.layers.map((l) => (ids.includes(l.id) ? fn(l) : l));
    };
    const imageReference = (layer: ArtworkLayer) => {
      if (
        layer.kind === "image" &&
        !next.sources.some((s) => s.id === layer.sourceId && s.kind === "image")
      )
        throw new Error("Choose an image from this story's data.");
    };
    switch (edit.kind) {
      case "rename-scene":
        scene.name = edit.name;
        break;
      case "rename-layer":
        replace((l) => ({ ...l, name: edit.name }));
        break;
      case "set-hidden":
        replace((l) => ({ ...l, hidden: edit.value }));
        break;
      case "set-locked":
        replace((l) => ({ ...l, locked: edit.value }));
        break;
      case "translate":
        replace((l) => translateArtworkLayer(l, edit.dx, edit.dy));
        break;
      case "resize": {
        if (!(edit.factor > 0 && Number.isFinite(edit.factor)))
          throw new Error("Use a positive scale.");
        const x = Math.min(...layers.map((l) => l.x)),
          y = Math.min(...layers.map((l) => l.y));
        const point = (p: { x: number; y: number }) => ({
          x: x + (p.x - x) * edit.factor,
          y: y + (p.y - y) * edit.factor,
        });
        replace((l) => ({
          ...l,
          ...point(l),
          width: l.width * edit.factor,
          height: l.height * edit.factor,
          ...(l.kind === "text" ? { fontSize: l.fontSize * edit.factor } : {}),
          keyframes: l.keyframes.map((k) => ({ ...k, ...point(k) })),
        }));
        break;
      }
      case "opacity":
        replace((l) => ({ ...l, opacity: edit.value }));
        break;
      case "replace-motion":
        scene.layers = setSceneMotion(scene, ids, edit.preset).layers;
        break;
      case "reorder": {
        const chosen = scene.layers.filter((l) => ids.includes(l.id));
        const rest = scene.layers.filter((l) => !ids.includes(l.id));
        const indices = scene.layers.flatMap((l, i) =>
          ids.includes(l.id) ? [i] : [],
        );
        const edge =
          edit.direction === "forward"
            ? Math.max(...indices)
            : Math.min(...indices);
        const neighbor =
          edit.direction === "forward"
            ? scene.layers.slice(edge + 1).find((l) => !ids.includes(l.id))
            : scene.layers
                .slice(0, edge)
                .reverse()
                .find((l) => !ids.includes(l.id));
        if (neighbor) {
          rest.splice(
            rest.findIndex((l) => l.id === neighbor.id) +
              (edit.direction === "forward" ? 1 : 0),
            0,
            ...chosen,
          );
          scene.layers = rest;
        }
        break;
      }
      case "group":
        scene.groups.push({ id: edit.id, name: edit.name, layerIds: [...ids] });
        break;
      case "ungroup": {
        const group = scene.groups.find((g) => g.id === edit.groupId);
        if (!group) throw new Error("The group no longer exists.");
        unlocked(selectedLayers(scene, group.layerIds));
        scene.groups = scene.groups.filter((g) => g.id !== edit.groupId);
        break;
      }
      case "remove":
        if (layers.length === scene.layers.length)
          throw new Error("Keep at least one object in this artwork.");
        scene.layers = scene.layers.filter((l) => !ids.includes(l.id));
        scene.groups = scene.groups
          .map((g) => ({
            ...g,
            layerIds: g.layerIds.filter((id) => !ids.includes(id)),
          }))
          .filter((g) => g.layerIds.length);
        break;
      case "add-layer":
        imageReference(edit.layer);
        scene.layers.push(structuredClone(edit.layer));
        break;
      case "duplicate-layer":
        scene.layers.push({
          ...structuredClone(layers[0]!),
          id: edit.newLayerId,
          name: `${layers[0]!.name.slice(0, 193)} (copy)`,
        });
        break;
      case "set-layer":
        if (layers[0]!.kind !== edit.layer.kind)
          throw new Error("An object's type cannot be changed.");
        imageReference(edit.layer);
        replace((l) => ({ ...edit.layer, origin: l.origin, locked: l.locked }));
        break;
      case "set-scene":
        unlocked(scene.layers);
        Object.assign(scene, edit.values);
        break;
    }
  });
}
