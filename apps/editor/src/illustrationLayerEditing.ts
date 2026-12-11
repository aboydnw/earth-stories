import {
  sceneLayerSchema,
  translateArtworkLayer,
  replaceLayerMotion,
  type SceneLayer,
} from "@earth-stories/story-schema";
export type LayerMotion = "still" | "rise" | "left" | "right" | "closer";
export function positionLayer(
  layer: SceneLayer,
  axis: "x" | "y",
  value: number,
): SceneLayer {
  return sceneLayerSchema.parse(
    translateArtworkLayer(
      layer,
      axis === "x" ? value - layer.x : 0,
      axis === "y" ? value - layer.y : 0,
    ),
  );
}
export function resizeLayer(layer: SceneLayer, width: number): SceneLayer {
  return sceneLayerSchema.parse({
    ...layer,
    width,
    height: (layer.height * width) / layer.width,
  });
}
export function motionLayer(
  layer: SceneLayer,
  motion: LayerMotion,
): SceneLayer {
  return sceneLayerSchema.parse(replaceLayerMotion(layer, motion));
}
