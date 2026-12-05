import { createContext, useContext } from "react";
import type { ArtworkTarget } from "@earth-stories/story-schema";
export type ArtworkGesture = {
  target: ArtworkTarget;
  layerIds: string[];
  gestureId: string;
  phase: "start" | "change" | "end" | "cancel";
  dx: number;
  dy: number;
  factor?: number;
};
export type ArtworkInteraction = {
  target: ArtworkTarget | null;
  layerIds: string[];
  progress: number | null;
  onSelect: (target: ArtworkTarget, layerId?: string) => void;
  onGesture?: (gesture: ArtworkGesture) => void;
};
const Context = createContext<ArtworkInteraction | null>(null);
export const ArtworkInteractionProvider = Context.Provider;
export const useArtworkInteraction = () => useContext(Context);
export const sameArtworkTarget = (
  a: ArtworkTarget | null,
  b: ArtworkTarget | undefined,
) => Boolean(a && b && a.kind === b.kind && a.id === b.id);
/** Inverse screen transform accounts for editor zoom, responsive fit and cropping. */
export function normalizedArtworkPoint(
  x: number,
  y: number,
  inverse: Pick<DOMMatrix, "a" | "b" | "c" | "d" | "e" | "f">,
  scene: { width: number; height: number },
) {
  return {
    x: (inverse.a * x + inverse.c * y + inverse.e) / scene.width,
    y: (inverse.b * x + inverse.d * y + inverse.f) / scene.height,
  };
}
