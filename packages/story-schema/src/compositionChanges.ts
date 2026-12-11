import { z } from "zod";
import { paletteContrastWarnings } from "./illustration.js";
import {
  presentationSectionSchema,
  storyDesignSchema,
  type PresentationSection,
} from "./composition.js";
import { contentForChapter } from "./compositionProject.js";
import { validatePresentation } from "./compositionEditing.js";
import type { StoryProject } from "./project.js";
import type { ArtworkScope } from "./artworkChanges.js";
export const presentationChangeSchema = z
  .object({
    sections: z.array(presentationSectionSchema).max(100),
    removeSectionIds: z.array(z.string().min(1)).max(100),
    design: storyDesignSchema.nullable().optional(),
    resetDesign: z.boolean().optional(),
  })
  .strict();
export type PresentationChange = z.infer<typeof presentationChangeSchema>;
export function hasDesignChange(
  change: PresentationChange | null | undefined,
): boolean {
  return Boolean(
    change && (change.design != null || change.resetDesign === true),
  );
}
export function sectionChapterIds(
  project: StoryProject,
  section: PresentationSection,
): string[] {
  const ids = new Set(section.steps.flatMap((s) => s.contentIds));
  return project.chapters
    .filter((c) =>
      contentForChapter(
        c,
        project.contentBindings?.find((b) => b.chapterId === c.id),
      ).some((b) => ids.has(b.id)),
    )
    .map((c) => c.id);
}
export function presentationChangedChapters(
  project: StoryProject,
  change: PresentationChange,
): string[] {
  if (hasDesignChange(change)) return project.chapters.map((c) => c.id);
  return [
    ...new Set(
      [
        ...change.sections,
        ...(project.presentation?.sections.filter((s) =>
          change.removeSectionIds.includes(s.id),
        ) ?? []),
      ].flatMap((s) => sectionChapterIds(project, s)),
    ),
  ];
}
/** Pure bounded update. Text, media, source records and reading order cannot be written here. */
export function applyPresentationChange(
  source: StoryProject,
  change: PresentationChange,
  scope: ArtworkScope,
): StoryProject {
  if (
    hasDesignChange(change) &&
    source.chapters.some((c) => !scope.chapterIds.includes(c.id))
  )
    throw Error(
      "Story appearance changes require all chapters in the whole story scope.",
    );
  if (
    presentationChangedChapters(source, change).some(
      (id) => !scope.chapterIds.includes(id),
    )
  )
    throw Error("Shared presentation is outside the selected chapters.");
  if (
    change.design?.palette &&
    paletteContrastWarnings(
      { ...source.publication.palette, ...change.design.palette },
      source.publication.theme,
    ).length
  )
    throw Error("Proposed story colors need sufficient text contrast.");
  const old = source.presentation?.sections ?? [];
  const removing = new Set(change.removeSectionIds);
  if (
    removing.size !== change.removeSectionIds.length ||
    [...removing].some((id) => !old.some((s) => s.id === id))
  )
    throw Error(
      "Shared presentation removal must identify distinct existing sections.",
    );
  for (const id of removing)
    if (
      !scope.replacementTargets.some((t) => t.kind === "section" && t.id === id)
    )
      throw Error(
        "Replacing shared presentation requires an explicitly selected section.",
      );
  if (
    change.sections.some(
      (s) => old.some((o) => o.id === s.id) && !removing.has(s.id),
    )
  )
    throw Error(
      "Existing shared presentation needs an explicit removal in the same change.",
    );
  const next = structuredClone(source);
  next.presentation ??= { version: 1, sections: [] };
  next.presentation.sections = [
    ...old.filter((s) => !removing.has(s.id)),
    ...structuredClone(change.sections),
  ];
  const order = source.chapters
    .flatMap((c) =>
      contentForChapter(
        c,
        source.contentBindings?.find((b) => b.chapterId === c.id),
      ),
    )
    .map((b) => b.id);
  next.presentation.sections.sort(
    (a, b) =>
      order.indexOf(a.steps[0]!.contentIds[0]!) -
      order.indexOf(b.steps[0]!.contentIds[0]!),
  );
  if (change.resetDesign && change.design)
    throw Error("Choose a new design or reset it, not both.");
  if (change.resetDesign) delete next.presentation.design;
  else if (change.design)
    next.presentation.design = structuredClone(change.design);
  const issues = validatePresentation(next);
  if (issues.length) throw Error(issues.join(" "));
  return next;
}
