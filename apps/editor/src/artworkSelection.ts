import {
  listArtworkPlacements,
  resolveArtworkScene,
  type StoryProject,
  type ArtworkTarget,
} from "@earth-stories/story-schema";
export type ArtworkSelection = {
  target: ArtworkTarget;
  sceneId: string;
  layerIds: string[];
  progress: number;
};
export function artworkProgressRange(
  project: StoryProject,
  target: ArtworkTarget,
  chapterId?: string,
): [number, number] {
  const step =
    target.kind === "sequence"
      ? project.visualSequences
          ?.find((s) => s.id === target.id)
          ?.steps.find((s) => s.chapterId === chapterId)
      : undefined;
  return step ? [step.start, step.end] : [0, 1];
}
export function repairArtworkSelection(
  project: StoryProject,
  chapterId: string,
  current: ArtworkSelection | null,
): ArtworkSelection | null {
  const placements = listArtworkPlacements(project).filter(
    (p) => Boolean(p.sceneId) && p.chapterIds.includes(chapterId),
  );
  const kept = placements.find(
    (p) =>
      p.target.kind === current?.target.kind &&
      p.target.id === current.target.id,
  );
  const placement =
    kept ??
    placements.find((p) => p.target.kind === "sequence") ??
    placements[0];
  if (!placement) return null;
  const scene = resolveArtworkScene(project, placement.target);
  const [start, end] = artworkProgressRange(
    project,
    placement.target,
    chapterId,
  );
  return {
    target: placement.target,
    sceneId: scene.id,
    layerIds: kept
      ? current!.layerIds.filter((id) => scene.layers.some((l) => l.id === id))
      : [],
    progress: Math.max(
      start,
      Math.min(end, kept ? current!.progress : scene.staticProgress),
    ),
  };
}
