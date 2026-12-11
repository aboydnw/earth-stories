import {
  projectContent,
  contentForChapter,
  renderArtworkScene,
  type StoryProject,
  type SceneDefinition,
  type PublicationScene,
  type PublicationPresentation,
} from "@earth-stories/story-schema";
/** Compile references to ranges of the original text, never a second narrative. */
export function compilePresentation(
  project: StoryProject,
  compileScene: (scene: SceneDefinition) => PublicationScene,
): PublicationPresentation | undefined {
  if (!project.presentation) return undefined;
  const content: PublicationPresentation["content"] = [];
  for (const chapter of project.chapters) {
    let offset = 0;
    for (const block of contentForChapter(
      chapter,
      project.contentBindings?.find((b) => b.chapterId === chapter.id),
    )) {
      if (block.kind === "text") {
        content.push({
          id: block.id,
          chapterId: chapter.id,
          kind: "text",
          start: offset,
          end: offset + block.markdown.length,
        });
        offset += block.markdown.length;
      } else
        content.push({ id: block.id, chapterId: chapter.id, kind: "media" });
    }
  }
  const used = new Set(
    project.presentation.sections.flatMap((s) =>
      s.sceneId ? [s.sceneId] : [],
    ),
  );
  return {
    ...project.presentation,
    content,
    scenes: project.artworkScenes
      .filter((s) => used.has(s.id))
      .map((s) => ({
        id: s.id,
        name: s.name,
        scene: compileScene(renderArtworkScene(s)),
      })),
  };
}
