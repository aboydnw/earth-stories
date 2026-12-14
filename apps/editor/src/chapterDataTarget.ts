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

export const emptyChapterSourceId = (chapterId: string) =>
  `missing-${chapterId}`;

/** Only generated empty chapters are pending; broken authored references remain errors. */
export function awaitsFirstSource(
  chapter: ProjectChapter | null | undefined,
  sources: ProjectSource[],
) {
  return Boolean(
    chapter &&
    (chapter.type === "map" ||
      chapter.type === "scrolly" ||
      chapter.type === "image" ||
      chapter.type === "chart") &&
    chapter.sourceId === emptyChapterSourceId(chapter.id) &&
    !sources.some((source) => source.id === chapter.sourceId),
  );
}

export function chartFileAccept(
  chapter: Extract<ProjectChapter, { type: "chart" }>,
) {
  return chapter.series.kind === "table"
    ? ".csv"
    : chapter.series.kind === "histogram"
      ? ".tif,.tiff"
      : ".nc,.netcdf,.h5,.hdf5";
}
