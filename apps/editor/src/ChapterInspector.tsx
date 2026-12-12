import { ChapterLayoutEditor } from "./ChapterLayoutEditor";
import { MapLayerStyleEditor } from "./MapLayerStyleEditor";
import { IllustrationInspector } from "./IllustrationInspector";
import type {
  Camera,
  ProjectChapter,
  ProjectSource,
} from "@earth-stories/story-schema";
import { ChartChapterEditor } from "./chapter-editors/ChartChapterEditor";
import { FlyoverChapterEditor } from "./chapter-editors/FlyoverChapterEditor";
import { ImageChapterEditor } from "./chapter-editors/ImageChapterEditor";
import { MapChapterEditor } from "./chapter-editors/MapChapterEditor";
import { ProseChapterEditor } from "./chapter-editors/ProseChapterEditor";
import { VideoChapterEditor } from "./chapter-editors/VideoChapterEditor";

export interface ChapterInspectorReadiness {
  tone: "ready" | "warning" | "error";
  label: string;
}

export function ChapterInspector({
  chapter,
  sources,
  sourceUsage,
  currentCamera,
  onUpdateChapter,
  onEditSource,
  onAddData,
  onPreviewCamera,
  projectId,
  allowLayout = true,
}: {
  chapter: ProjectChapter | null;
  chapterIndex: number;
  sources: ProjectSource[];
  sourceUsage: Record<string, number>;
  readiness: ChapterInspectorReadiness;
  currentCamera: Camera | null;
  onUpdateChapter: (next: ProjectChapter) => void;
  onEditSource: (sourceId: string) => void;
  onAddData: (mode?: "primary" | "overlay") => void;
  onPreviewCamera?: (camera: Camera) => void;
  projectId?: string;
  allowLayout?: boolean;
}) {
  if (!chapter)
    return (
      <div className="chapter-inspector-empty" role="status">
        Choose a chapter to edit its content and presentation.
      </div>
    );
  const common = { sources, sourceUsage, onEditSource, onAddData };
  return (
    <div className="chapter-inspector">
      {allowLayout && (
        <ChapterLayoutEditor chapter={chapter} onChange={onUpdateChapter} />
      )}
      {(chapter.type === "map" ||
        chapter.type === "scrolly" ||
        chapter.type === "flyover") && (
        <MapLayerStyleEditor
          chapter={chapter}
          sources={sources}
          sourceUsage={sourceUsage}
          onChange={onUpdateChapter}
          onEditSource={onEditSource}
          onAddData={onAddData}
        />
      )}
      {chapter.type === "illustrated" ? (
        <IllustrationInspector
          {...common}
          chapter={chapter}
          onChange={onUpdateChapter}
        />
      ) : null}
      {chapter.type === "prose" ? (
        <ProseChapterEditor chapter={chapter} onChange={onUpdateChapter} />
      ) : null}
      {chapter.type === "map" || chapter.type === "scrolly" ? (
        <MapChapterEditor
          {...common}
          chapter={chapter}
          onChange={onUpdateChapter}
        />
      ) : null}
      {chapter.type === "image" ? (
        <ImageChapterEditor
          {...common}
          chapter={chapter}
          projectId={projectId}
          onChange={onUpdateChapter}
        />
      ) : null}
      {chapter.type === "video" ? (
        <VideoChapterEditor chapter={chapter} onChange={onUpdateChapter} />
      ) : null}
      {chapter.type === "chart" ? (
        <ChartChapterEditor
          {...common}
          chapter={chapter}
          onChange={onUpdateChapter}
        />
      ) : null}
      {chapter.type === "flyover" ? (
        <FlyoverChapterEditor
          {...common}
          chapter={chapter}
          currentCamera={currentCamera}
          onChange={onUpdateChapter}
          onPreviewCamera={onPreviewCamera ?? (() => undefined)}
        />
      ) : null}
    </div>
  );
}
