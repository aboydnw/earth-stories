import { useMemo } from "react";
import type { StoryProject } from "@earth-stories/story-schema";
import { compileFocusedChapter } from "@earth-stories/publisher/focused-preview";
import { SceneCanvas } from "@earth-stories/viewer";
import { resolvePreviewManifest } from "./resolvePreviewManifest";
/** A compiler-backed still using the same geometry and asset URLs as the canvas. */
export function ArtworkThumbnail({
  project,
  sceneId,
  assetHrefs,
}: {
  project: StoryProject;
  sceneId: string;
  assetHrefs?: Record<string, string>;
}) {
  const preview = useMemo(() => {
    const scene = project.artworkScenes.find((s) => s.id === sceneId);
    if (!scene) return null;
    const chapterId = "artwork-thumbnail";
    const result = compileFocusedChapter(
      {
        ...project,
        chapters: [
          {
            id: chapterId,
            type: "illustrated",
            title: scene.name,
            narrative: "",
            alt: scene.name,
            caption: "",
            sceneId,
          },
        ],
        visualSequences: [],
        visualAccents: [],
      },
      chapterId,
    );
    if (result.status !== "ready") return null;
    const manifest = resolvePreviewManifest(project, result.manifest);
    for (const asset of manifest.assets)
      if (assetHrefs?.[asset.id]) asset.href = assetHrefs[asset.id]!;
    const chapter = manifest.chapters[0];
    if (chapter?.type !== "illustrated") return null;
    return { chapter, assets: new Map(manifest.assets.map((a) => [a.id, a])) };
  }, [project, sceneId, assetHrefs]);
  return preview ? (
    <SceneCanvas
      scene={preview.chapter.scene}
      progress={preview.chapter.scene.staticProgress}
      alt={preview.chapter.alt}
      assets={preview.assets}
    />
  ) : (
    <span>Preview unavailable</span>
  );
}
