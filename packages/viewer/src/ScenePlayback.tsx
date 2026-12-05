import { createContext, useContext, type ReactNode } from "react";
import {
  artworkTargetKey,
  type ArtworkTarget,
} from "@earth-stories/story-schema";
export type ScenePlayback = { target: ArtworkTarget; progress: number };
const Context = createContext<ScenePlayback | null>(null);
/** Capture/authoring control only; ordinary readers retain their scroll behavior. */
export function ScenePlaybackProvider({
  value,
  children,
}: {
  value: ScenePlayback | null;
  children: ReactNode;
}) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useScenePlayback(target?: ArtworkTarget) {
  const value = useContext(Context);
  return value &&
    target &&
    artworkTargetKey(value.target) === artworkTargetKey(target)
    ? Math.max(0, Math.min(1, value.progress))
    : undefined;
}
