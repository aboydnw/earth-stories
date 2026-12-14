import { supportsTimeseriesChart } from "@earth-stories/story-schema";
import type {
  ProjectChapter,
  ProjectSource,
} from "@earth-stories/story-schema";

export interface ChapterDataTarget {
  chapterId: string;
  mode: "primary" | "overlay";
}

export function acceptsChapterSource(
  chapter: ProjectChapter | undefined,
  source: ProjectSource,
) {
  if (!chapter) return false;
  if (chapter.type === "image") return source.kind === "image";
  if (chapter.type === "chart")
    return chapter.series.kind === "table"
      ? source.kind === "csv"
      : chapter.series.kind === "histogram"
        ? source.kind === "cog"
        : supportsTimeseriesChart(source);
  return (
    (chapter.type === "map" ||
      chapter.type === "scrolly" ||
      chapter.type === "flyover") &&
    source.kind !== "image" &&
    source.kind !== "csv"
  );
}

export function assignChapterSource(
  chapters: ProjectChapter[],
  source: ProjectSource,
  target: ChapterDataTarget,
): ProjectChapter[] {
  return chapters.map((chapter) => {
    if (
      chapter.id !== target.chapterId ||
      !acceptsChapterSource(chapter, source)
    )
      return chapter;
    if (target.mode === "overlay") {
      if (
        !(
          chapter.type === "map" ||
          chapter.type === "scrolly" ||
          chapter.type === "flyover"
        ) ||
        chapter.sourceId === source.id
      )
        return chapter;
      return {
        ...chapter,
        overlaySourceIds: [
          ...new Set([...(chapter.overlaySourceIds ?? []), source.id]),
        ],
      };
    }
    if (!("sourceId" in chapter)) return chapter;
    return {
      ...chapter,
      sourceId: source.id,
      ...((chapter.type === "map" || chapter.type === "scrolly") &&
      ["cog", "geoparquet", "zarr", "copc"].includes(source.kind)
        ? {
            camera: {
              ...chapter.camera,
              terrain: {
                enabled: false,
                exaggeration: chapter.camera.terrain?.exaggeration ?? 1,
              },
            },
          }
        : {}),
      ...("overlaySourceIds" in chapter
        ? {
            overlaySourceIds:
              chapter.overlaySourceIds?.filter((id) => id !== source.id) ?? [],
          }
        : {}),
    };
  });
}

export const emptyMapSourceId = (chapterId: string) => `missing-${chapterId}`;

/** Exact placeholder created by addMapChapter; broken authored references are errors. */
export function awaitsFirstMapLayer(
  chapter: ProjectChapter | null | undefined,
  sources: ProjectSource[],
) {
  return Boolean(
    chapter &&
    (chapter.type === "map" || chapter.type === "scrolly") &&
    chapter.sourceId === emptyMapSourceId(chapter.id) &&
    !sources.some((source) => source.id === chapter.sourceId),
  );
}
