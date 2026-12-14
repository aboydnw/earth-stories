import { awaitsFirstSource } from "./chapterDataTarget";
import {
  referencedSourceIds,
  type ReadinessFinding,
} from "@earth-stories/publisher/readiness";
import type { ProjectChapter, StoryProject } from "@earth-stories/story-schema";
import { rankReadinessFindings } from "./readinessPriority";

export interface ChapterReadinessState {
  tone: "ready" | "pending" | "warning" | "error";
  label: string;
  findings: ReadinessFinding[];
}

export function deriveChapterReadiness(
  project: StoryProject,
  findings: ReadinessFinding[],
): Record<string, ChapterReadinessState> {
  return Object.fromEntries(
    project.chapters.map((chapter) => {
      const sourceIds = referencedSources(chapter, project);
      const relevant = rankReadinessFindings(
        findings.filter(
          (finding) =>
            finding.chapterId === chapter.id ||
            (!finding.chapterId &&
              Boolean(
                finding.resourceId && sourceIds.includes(finding.resourceId),
              )),
        ),
      );
      if (awaitsFirstSource(chapter, project.sources)) {
        const placeholderId = "sourceId" in chapter ? chapter.sourceId : null;
        const actionable = relevant.filter(
          (finding) =>
            !(
              finding.area === "data" &&
              finding.chapterId === chapter.id &&
              finding.resourceId === placeholderId
            ),
        );
        if (!actionable.some((finding) => finding.severity === "error"))
          return [
            chapter.id,
            {
              tone: "pending",
              label:
                chapter.type === "image"
                  ? "Add an image before publishing"
                  : chapter.type === "chart"
                    ? "Choose chart data before publishing"
                    : "Add a layer before publishing",
              findings: actionable,
            },
          ];
        relevant.splice(0, relevant.length, ...actionable);
      }
      const primary = relevant[0];
      return [
        chapter.id,
        primary
          ? {
              tone: primary.severity === "error" ? "error" : "warning",
              label: findingLabel(primary, chapter),
              findings: relevant,
            }
          : { tone: "ready", label: "Ready", findings: [] },
      ];
    }),
  );
}

export function referencedSources(
  chapter: ProjectChapter,
  project?: StoryProject,
) {
  return referencedSourceIds(chapter, project);
}

function findingLabel(finding: ReadinessFinding, chapter: ProjectChapter) {
  if (finding.id.startsWith("chapter-title-")) return "Add title";
  if (finding.id.startsWith("chapter-narrative-")) return "Add reader text";
  if (finding.id.startsWith("image-alt-")) return "Add alternative text";
  if (finding.id.startsWith("chapter-fields-")) {
    if (chapter.type === "chart") return "Configure chart axes";
    if (chapter.type === "video") return "Add video URL";
    if (chapter.type === "flyover") return "Add map views";
    return "Complete chapter";
  }
  if (
    finding.id.startsWith("chapter-source-kind-") ||
    finding.id.startsWith("chapter-overlay-kind-")
  )
    return "Choose compatible data";
  if (finding.id.startsWith("source-publication-"))
    return "Fix source settings";
  if (finding.area === "data") return "Choose data";
  if (finding.id.startsWith("provenance-")) return "Review source details";
  return finding.severity === "error" ? "Needs attention" : "Review chapter";
}
