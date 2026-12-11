import {
  renderArtworkScene,
  type StoryProject,
  type StoryProjectV3,
} from "@earth-stories/story-schema";

export type ResolvedStoryProject = Omit<StoryProjectV3, "publication"> &
  Pick<StoryProject, "publication">;

/** Resolve authoring identity only at the reader boundary; never persist this view. */
export function resolveProjectArtwork(
  project: StoryProject,
): ResolvedStoryProject {
  const {
    artworkScenes,
    visualSequences,
    visualAccents,
    presentation: _presentation,
    contentBindings: _bindings,
    ...base
  } = project;
  const scenes = new Map(artworkScenes.map((s) => [s.id, s]));
  const resolve = (id: string) => {
    const scene = scenes.get(id);
    if (!scene) throw new Error(`Unknown artwork scene: ${id}`);
    return renderArtworkScene(scene);
  };
  return {
    ...base,
    schema: "earth-stories/project/v3",
    chapters: project.chapters.map((c) => {
      if (c.type !== "illustrated") return c;
      const { sceneId, ...placement } = c;
      return { ...placement, scene: resolve(sceneId) };
    }),
    ...(visualSequences
      ? {
          visualSequences: visualSequences.map(({ sceneId, ...p }) => ({
            ...p,
            scene: resolve(sceneId),
          })),
        }
      : {}),
    ...(visualAccents
      ? {
          visualAccents: visualAccents.map(({ sceneId, ...p }) => ({
            ...p,
            scene: resolve(sceneId),
          })),
        }
      : {}),
  };
}
