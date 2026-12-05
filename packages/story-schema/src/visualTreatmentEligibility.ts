import type { StoryProject } from "./project.js";
const creditTitle =
  /^(?:credits|acknowledg(?:e)?ments|methodology|references|sources(?: and credits)?|how (?:this|the) story was (?:built|made))$/i;
const creditId =
  /^(?:credits|acknowledg(?:e)?ments|methodology|references|sources)$/i;

export function visualTreatmentNarrative(
  source: Pick<StoryProject, "chapters">,
) {
  return source.chapters.filter(
    (chapter) =>
      !creditTitle.test(chapter.title.trim()) && !creditId.test(chapter.id),
  );
}

/** Reject known impossible placements without predicting model output quality. */
export function wholeStoryVisualTreatmentIssue(
  source: Pick<StoryProject, "chapters" | "visualSequences" | "visualAccents">,
): string | null {
  return visualTreatmentNarrative(source).length
    ? null
    : "Whole story needs narrative content beyond credits.";
}
