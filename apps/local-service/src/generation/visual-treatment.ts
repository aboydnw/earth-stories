import {
  visualTreatmentNarrative,
  wholeStoryVisualTreatmentIssue,
  type StoryPlan,
  type StoryProject,
} from "@earth-stories/story-schema";
/** Count real placements, not a model's description of what it claims to have added. */
export function inspectVisualTreatment(
  plan: StoryPlan,
  source: StoryProject,
): string[] {
  const issue = wholeStoryVisualTreatmentIssue(source);
  if (issue) return [issue];
  const narrative = visualTreatmentNarrative(source);
  const positions = new Map(narrative.map((c, i) => [c.id, i]));
  const hasArt = (scene: { layers: { kind: string }[] } | null | undefined) =>
    scene?.layers.some((l) => l.kind === "path" || l.kind === "image");
  const immersive = (plan.visualSequences ?? [])
    .filter((s) => hasArt(s.scene))
    .flatMap((s) =>
      s.steps.flatMap((step) =>
        positions.has(step.chapterId) ? [positions.get(step.chapterId)!] : [],
      ),
    );
  const transitions = plan.chapters
    .filter((c) => c.type === "illustrated" && hasArt(c.scene))
    .flatMap((c) =>
      c.afterChapterId === null
        ? [0]
        : positions.has(c.afterChapterId ?? "")
          ? [positions.get(c.afterChapterId!)!]
          : [],
    );
  const companions = (plan.visualAccents ?? [])
    .filter((a) => hasArt(a.scene))
    .flatMap((a) =>
      positions.has(a.chapterId) ? [positions.get(a.chapterId)!] : [],
    );
  const issues: string[] = [];
  for (const chapter of plan.chapters) {
    const index = source.chapters.findIndex(
      (item) => item.id === chapter.afterChapterId,
    );
    if (
      index >= 0 &&
      source.chapters[index]?.type === "scrolly" &&
      source.chapters[index + 1]?.type === "scrolly"
    )
      issues.push(
        `Move the transition after ${chapter.afterChapterId} outside the continuous map group; use companion art alongside its narrative instead.`,
      );
  }
  if (![...immersive, ...transitions, ...companions].length)
    issues.push(
      "Include at least one purposeful artwork change supporting narrative content beyond credits.",
    );
  return issues;
}
