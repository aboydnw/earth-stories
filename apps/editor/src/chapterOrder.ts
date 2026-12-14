import type { ProjectChapter } from "@earth-stories/story-schema";
import { chapterGroups, preserveTourGroups } from "./guidedStops";

export function reorderChapters(
  chapters: ProjectChapter[],
  chapterId: string,
  offset: number,
): ProjectChapter[] {
  const groups = chapterGroups(preserveTourGroups(chapters));
  const from = groups.findIndex((group) =>
    group.some((chapter) => chapter.id === chapterId),
  );
  if (from < 0) return chapters;
  const to = Math.max(0, Math.min(groups.length - 1, from + offset));
  if (from === to) return chapters;
  const [group] = groups.splice(from, 1);
  groups.splice(to, 0, group!);
  return groups.flat();
}
