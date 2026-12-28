import type {
  ProjectSource,
  StoryProject,
  StoryProjectV3,
} from "@earth-stories/story-schema";

/** Reference files remain editable project assets, but provenance alone is not publication use. */
export function publicationSources(
  project: StoryProject | StoryProjectV3,
): ProjectSource[] {
  const used = new Set<string>();
  const scenes = new Set<string>();
  const visitScene = (scene: {
    layers: Array<{ kind: string; sourceId?: string }>;
  }) => {
    for (const layer of scene.layers)
      if (layer.kind === "image" && layer.sourceId) used.add(layer.sourceId);
  };
  for (const chapter of project.chapters) {
    if ("sourceId" in chapter && chapter.sourceId) used.add(chapter.sourceId);
    if ("rasterTimeline" in chapter)
      chapter.rasterTimeline?.frames.forEach((f) => used.add(f.sourceId));
    if ("overlaySourceIds" in chapter)
      chapter.overlaySourceIds?.forEach((id) => used.add(id));
    if (chapter.type === "illustrated") {
      if ("sceneId" in chapter) scenes.add(chapter.sceneId);
      else visitScene(chapter.scene);
    }
  }
  for (const placement of [
    ...(project.visualSequences ?? []),
    ...(project.visualAccents ?? []),
  ]) {
    if ("sceneId" in placement) scenes.add(placement.sceneId);
    else visitScene(placement.scene);
  }
  if ("artworkScenes" in project) {
    for (const section of project.presentation?.sections ?? [])
      if (section.sceneId) scenes.add(section.sceneId);
    for (const scene of project.artworkScenes)
      if (scenes.has(scene.id)) visitScene(scene);
  }
  const parents = new Set(
    project.sources.flatMap((source) =>
      source.provenance.parentSourceId
        ? [source.provenance.parentSourceId]
        : [],
    ),
  );
  return project.sources.filter(
    (source) =>
      source.kind !== "image" ||
      used.has(source.id) ||
      !(
        source.referenceUsage === "reference" ||
        source.provenance.parentSourceId ||
        parents.has(source.id)
      ),
  );
}
