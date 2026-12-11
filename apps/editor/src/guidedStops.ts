import type { Camera, ProjectChapter } from "@earth-stories/story-schema";
type Stop = Extract<ProjectChapter, { type: "scrolly" }>;
export function tourStops(chapters: ProjectChapter[], id: string): Stop[] {
  const index = chapters.findIndex((c) => c.id === id);
  if (index < 0 || chapters[index]?.type !== "scrolly") return [];
  let start = index,
    end = index + 1;
  while (start > 0 && chapters[start - 1]?.type === "scrolly") start--;
  while (chapters[end]?.type === "scrolly") end++;
  return chapters.slice(start, end) as Stop[];
}
export function captureStop(
  chapters: ProjectChapter[],
  id: string,
  camera: Camera,
  newId: string,
): ProjectChapter[] {
  const index = chapters.findIndex((c) => c.id === id),
    current = chapters[index];
  if (current?.type !== "scrolly") return chapters;
  const next: Stop = {
    ...current,
    id: newId,
    camera: structuredClone(camera),
    title: "",
    narrative: "",
    caption: "",
  };
  return [...chapters.slice(0, index + 1), next, ...chapters.slice(index + 1)];
}
export function moveStop(
  chapters: ProjectChapter[],
  id: string,
  delta: -1 | 1,
): ProjectChapter[] {
  const stops = tourStops(chapters, id),
    index = stops.findIndex((c) => c.id === id);
  if (!stops[index + delta]) return chapters;
  const next = [...chapters],
    absolute = chapters.findIndex((c) => c.id === id);
  [next[absolute], next[absolute + delta]] = [
    next[absolute + delta]!,
    next[absolute]!,
  ];
  return next;
}
