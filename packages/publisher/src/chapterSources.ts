import type {
  ProjectChapter,
  ProjectChapterV3,
  StoryProject,
} from "@earth-stories/story-schema";

export function referencedSourceIds(
  chapter: ProjectChapter | ProjectChapterV3,
  project?: StoryProject,
): string[] {
  if (chapter.type === "illustrated") {
    const scene =
      "scene" in chapter
        ? chapter.scene
        : project?.artworkScenes.find((s) => s.id === chapter.sceneId);
    if (!scene)
      throw new Error(`Artwork scene context required for ${chapter.id}`);
    return [
      ...new Set(
        scene.layers.flatMap((layer) =>
          layer.kind === "image" ? [layer.sourceId] : [],
        ),
      ),
    ];
  }
  if (chapter.type === "prose" || chapter.type === "video") return [];
  return [
    ...(chapter.sourceId ? [chapter.sourceId] : []),
    ...("overlaySourceIds" in chapter ? (chapter.overlaySourceIds ?? []) : []),
  ];
}
