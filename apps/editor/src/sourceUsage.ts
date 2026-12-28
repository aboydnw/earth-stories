import type {
  SceneDefinition,
  StoryProject,
} from "@earth-stories/story-schema";
/** Count each narrative chapter once, including the artwork that accompanies it. */
export function sourceChapterIds(
  project: Pick<
    StoryProject,
    "chapters" | "visualSequences" | "visualAccents" | "artworkScenes"
  >,
  sourceId: string,
): string[] {
  const uses = (sceneId: string) =>
    project.artworkScenes
      .find((s) => s.id === sceneId)
      ?.layers.some((l) => l.kind === "image" && l.sourceId === sourceId);
  const chapters = new Set(
    project.chapters
      .filter(
        (c) =>
          (c.type === "illustrated" && uses(c.sceneId)) ||
          ("sourceId" in c && c.sourceId === sourceId) ||
          ("overlaySourceIds" in c && c.overlaySourceIds?.includes(sourceId)) ||
          ("rasterTimeline" in c &&
            c.rasterTimeline?.frames.some((f) => f.sourceId === sourceId)),
      )
      .map((c) => c.id),
  );
  for (const sequence of project.visualSequences ?? [])
    if (uses(sequence.sceneId))
      for (const step of sequence.steps) chapters.add(step.chapterId);
  for (const accent of project.visualAccents ?? [])
    if (uses(accent.sceneId)) chapters.add(accent.chapterId);
  return [...chapters];
}
