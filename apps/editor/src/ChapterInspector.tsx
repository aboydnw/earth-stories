import type { ReactNode } from "react";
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

export function ChapterInspector({
  chapter,
  tourControls,
  sources,
  sourceUsage,
  currentCamera,
  onUpdateChapter,
  onEditSource,
  onUpdateSource,
  onAddData,
  onUploadFile,
  onSettingsOpenChange,
  onPreviewCamera,
  projectId,
  allowLayout = true,
}: {
  chapter: ProjectChapter | null;
  tourControls?: ReactNode;
  sources: ProjectSource[];
  sourceUsage: Record<string, number>;
  currentCamera: Camera | null;
  onUpdateChapter: (next: ProjectChapter) => void;
  onEditSource: (sourceId: string) => void;
  onUpdateSource?: (source: ProjectSource) => void;
  onSettingsOpenChange?: (open: boolean) => void;
  onUploadFile?: (file: File, chapterId: string) => Promise<void>;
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
  const layerControls = (chapter.type === "map" ||
    chapter.type === "scrolly" ||
    chapter.type === "flyover") && (
    <MapLayerStyleEditor
      chapter={chapter}
      onSettingsOpenChange={onSettingsOpenChange}
      sources={sources}
      sourceUsage={sourceUsage}
      onChange={onUpdateChapter}
      onEditSource={onEditSource}
      onUpdateSource={onUpdateSource}
      onAddData={onAddData}
    />
  );
  return (
    <div className="chapter-inspector">
      {tourControls}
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
          layerControls={layerControls}
          sources={sources}
          chapter={chapter}
          onChange={onUpdateChapter}
        />
      ) : null}
      {chapter.type === "image" ? (
        <ImageChapterEditor
          sources={sources}
          sourceUsage={sourceUsage}
          onUpdateSource={onUpdateSource}
          chapter={chapter}
          projectId={projectId}
          onUploadFile={onUploadFile}
          onChange={onUpdateChapter}
        />
      ) : null}
      {chapter.type === "video" ? (
        <VideoChapterEditor chapter={chapter} onChange={onUpdateChapter} />
      ) : null}
      {chapter.type === "chart" ? (
        <ChartChapterEditor
          onUpdateSource={onUpdateSource}
          {...common}
          chapter={chapter}
          onChange={onUpdateChapter}
        />
      ) : null}
      {chapter.type === "flyover" ? (
        <FlyoverChapterEditor
          layerControls={layerControls}
          chapter={chapter}
          currentCamera={currentCamera}
          onChange={onUpdateChapter}
          onPreviewCamera={onPreviewCamera ?? (() => undefined)}
        />
      ) : null}
      {allowLayout && (
        <ChapterLayoutEditor chapter={chapter} onChange={onUpdateChapter} />
      )}
    </div>
  );
}
