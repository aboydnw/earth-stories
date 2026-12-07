import type {
  SceneDefinition,
  PublicationScene,
  SceneKeyframe,
} from "./illustration.js";
export type SceneFrame = Array<Omit<SceneKeyframe, "at"> & { id: string }>;
export function sceneFrame(
  scene: SceneDefinition | PublicationScene,
  progress: number,
): SceneFrame {
  const t = Number.isFinite(progress)
    ? Math.min(1, Math.max(0, progress))
    : scene.staticProgress;
  const sample = (keys: SceneKeyframe[], at: number): SceneKeyframe => {
    if (at <= keys[0]!.at) return keys[0]!;
    const right = keys.findIndex((k) => k.at >= at);
    if (right < 0) return keys[keys.length - 1]!;
    const a = keys[right - 1]!,
      b = keys[right]!,
      u = (at - a.at) / (b.at - a.at);
    return {
      at,
      ...(a.rotation !== undefined || b.rotation !== undefined
        ? {
            rotation:
              (a.rotation ?? 0) + ((b.rotation ?? 0) - (a.rotation ?? 0)) * u,
          }
        : {}),
      x: a.x + (b.x - a.x) * u,
      y: a.y + (b.y - a.y) * u,
      scale: a.scale + (b.scale - a.scale) * u,
      opacity: a.opacity + (b.opacity - a.opacity) * u,
      reveal: a.reveal + (b.reveal - a.reveal) * u,
    };
  };
  return scene.layers.map((layer) => {
    const at = scene.motionStrength === 0 ? scene.staticProgress : t;
    const visible =
      !layer.visibleRange ||
      (at >= layer.visibleRange.start &&
        (at < layer.visibleRange.end ||
          (at === 1 && layer.visibleRange.end === 1)));
    if (!layer.keyframes.length)
      return {
        id: layer.id,
        x: layer.x,
        y: layer.y,
        scale: 1,
        opacity: visible ? layer.opacity : 0,
        reveal: 1,
      };
    const live = sample(layer.keyframes, t),
      still = sample(layer.keyframes, scene.staticProgress);
    const blend = (key: "x" | "y" | "scale" | "opacity" | "reveal") =>
      still[key] + (live[key] - still[key]) * scene.motionStrength;
    return {
      id: layer.id,
      ...(layer.keyframes.some((k) => k.rotation !== undefined)
        ? {
            rotation:
              (still.rotation ?? 0) +
              ((live.rotation ?? 0) - (still.rotation ?? 0)) *
                scene.motionStrength,
          }
        : {}),
      x: blend("x"),
      y: blend("y"),
      scale: blend("scale"),
      opacity: visible ? blend("opacity") * layer.opacity : 0,
      reveal: blend("reveal"),
    };
  });
}
