import type { StoryProject, StoryProjectV3 } from "./project.js";
import type { SceneDefinition } from "./illustration.js";
import type { ArtworkScene, ArtworkTarget } from "./artwork.js";

/** One stable scene per original placement; never infer shared ownership. */
export function migrateArtworkV3(project: StoryProjectV3): StoryProject {
  const artworkScenes: ArtworkScene[] = [];
  const add = (
    scene: SceneDefinition,
    kind: ArtworkTarget["kind"],
    index: number,
    label: string,
  ) => {
    const id = `legacy-${kind}-${index}`;
    artworkScenes.push({
      ...scene,
      id,
      name: (label.trim() || `Artwork ${artworkScenes.length + 1}`).slice(
        0,
        200,
      ),
      origin: { kind: "unknown" },
      groups: [],
      layers: scene.layers.map((layer, i) => ({
        ...layer,
        name: (
          (layer.kind === "image"
            ? layer.alt
            : layer.kind === "text"
              ? layer.text
              : ""
          ).trim() ||
          `${layer.kind === "image" ? "Image" : layer.kind === "text" ? "Label" : "Shape"} ${i + 1}`
        ).slice(0, 200),
        hidden: false,
        locked: false,
        origin: { kind: "unknown" },
      })),
    });
    return id;
  };
  const { visualSequences, visualAccents, ...base } = project;
  return {
    ...base,
    schema: "earth-stories/project/v4",
    artworkScenes,
    chapters: project.chapters.map((c, i) => {
      if (c.type !== "illustrated") return c;
      const { scene, ...placement } = c;
      return {
        ...placement,
        sceneId: add(scene, "chapter", i, c.alt || c.title),
      };
    }),
    ...(project.visualSequences
      ? {
          visualSequences: project.visualSequences.map(
            ({ scene, ...placement }, i) => ({
              ...placement,
              sceneId: add(scene, "sequence", i, placement.alt),
            }),
          ),
        }
      : {}),
    ...(project.visualAccents
      ? {
          visualAccents: project.visualAccents.map(
            ({ scene, ...placement }, i) => ({
              ...placement,
              sceneId: add(scene, "accent", i, placement.alt),
            }),
          ),
        }
      : {}),
  };
}

/** Application-owned conversion for a newly authored or generated scene. */
export function createArtworkScene(
  scene: SceneDefinition,
  id: string,
  name: string,
  origin: ArtworkScene["origin"] = { kind: "authored" },
): ArtworkScene {
  return {
    ...scene,
    id,
    name,
    origin,
    groups: [],
    layers: scene.layers.map((layer, i) => ({
      ...layer,
      name: (
        (layer.kind === "image"
          ? layer.alt
          : layer.kind === "text"
            ? layer.text
            : ""
        ).trim() ||
        `${layer.kind === "image" ? "Image" : layer.kind === "text" ? "Label" : "Shape"} ${i + 1}`
      ).slice(0, 200),
      hidden: false,
      locked: false,
      origin,
    })),
  };
}
