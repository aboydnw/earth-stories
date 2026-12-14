import { ActionButton } from "@earth-stories/ui";
import { useEffect, useState } from "react";
import type {
  Camera,
  ProjectChapter,
  PublicationManifest,
} from "@earth-stories/story-schema";
import { LEGACY_DEFAULT_CAMERA } from "@earth-stories/story-schema";
import {
  FocusedChapterViewer,
  usesLegacyAutomaticFit,
} from "@earth-stories/viewer";
import { useChapterCameraDraft } from "./useChapterCameraDraft";

const fallbackCamera: Camera = LEGACY_DEFAULT_CAMERA;

export function ChapterCanvas({
  selectedChapter,
  focusedManifest,
  focusedError,
  savedCamera,
  onCameraCommit,
  onLiveCameraChange,
  previewCamera,
  commitInitialFit = false,
  snapshotMode = false,
  registerCameraFlush,
  awaitingLayer = false,
  awaitingMedia = false,
  onAddLayer,
}: {
  awaitingLayer?: boolean;
  awaitingMedia?: boolean;
  onAddLayer?: () => void;
  selectedChapter: ProjectChapter | null;
  focusedManifest: PublicationManifest | null;
  focusedError?: string | null;
  savedCamera: Camera | null;
  onCameraCommit: (camera: Camera) => void;
  onLiveCameraChange?: (chapterId: string, camera: Camera) => void;
  previewCamera?: Camera | null;
  commitInitialFit?: boolean;
  snapshotMode?: boolean;
  registerCameraFlush?: (flush: (() => void) | null) => void;
}) {
  const chapterCamera =
    selectedChapter && "camera" in selectedChapter
      ? selectedChapter.camera
      : fallbackCamera;
  const cameraDraft = useChapterCameraDraft({
    chapterId: selectedChapter?.id ?? "",
    camera: chapterCamera,
    savedCamera: savedCamera ?? chapterCamera,
    onCommit: onCameraCommit,
  });
  useEffect(() => {
    registerCameraFlush?.(cameraDraft.flush);
    return () => registerCameraFlush?.(null);
  }, [registerCameraFlush, cameraDraft.flush]);
  const [fitRequest, setFitRequest] = useState<{
    scope: string;
    sequence: number;
  }>();
  const [fitAvailable, setFitAvailable] = useState(false);
  const mapBound =
    selectedChapter?.type === "map" || selectedChapter?.type === "scrolly";
  const interactiveMap = mapBound || selectedChapter?.type === "flyover";
  const automaticFit = mapBound && usesLegacyAutomaticFit(chapterCamera);
  const fitScope = mapBound
    ? `${selectedChapter.id}:${selectedChapter.sourceId}`
    : "";
  const fitRequestToken =
    fitRequest?.scope === fitScope
      ? `${fitRequest.scope}:${fitRequest.sequence}`
      : undefined;

  return (
    <section className="chapter-canvas" aria-label="Chapter canvas">
      <div className="chapter-canvas__viewport">
        {awaitingMedia ? (
          <div className="chapter-canvas__state" role="status">
            <p>
              {selectedChapter?.type === "image"
                ? "Upload an image in the right sidebar to start this chapter."
                : "Choose chart data in the right sidebar to start this chapter."}
            </p>
          </div>
        ) : awaitingLayer ? (
          <div className="chapter-canvas__state" role="status">
            <p>Add a layer to start your map.</p>
            <ActionButton
              size="sm"
              variant="surface"
              type="button"
              onClick={onAddLayer}
            >
              Add a layer
            </ActionButton>
          </div>
        ) : focusedManifest && selectedChapter ? (
          <FocusedChapterViewer
            snapshotMode={snapshotMode}
            key={selectedChapter.id}
            manifest={focusedManifest}
            chapterId={selectedChapter.id}
            interactiveMap={interactiveMap}
            fitRequestToken={fitRequestToken}
            commitAutoFit={commitInitialFit}
            onFitAvailabilityChange={setFitAvailable}
            onFitCameraChange={cameraDraft.applyProgrammaticCamera}
            cameraOverride={previewCamera}
            onCameraChange={
              mapBound
                ? (camera) => {
                    if (selectedChapter.type === "map")
                      cameraDraft.onUserCameraChange(camera);
                    onLiveCameraChange?.(selectedChapter.id, camera);
                  }
                : onLiveCameraChange
                  ? (camera) => onLiveCameraChange(selectedChapter.id, camera)
                  : undefined
            }
          />
        ) : (
          <div className="chapter-canvas__state" role="status">
            {focusedError ?? "Choose a chapter to start editing."}
          </div>
        )}
      </div>

      {mapBound && !awaitingLayer ? (
        <div
          className="chapter-canvas__map-tools"
          aria-label="Map view actions"
        >
          <span aria-live="polite">
            {automaticFit && cameraDraft.status === "idle"
              ? "Using automatic fit"
              : cameraDraft.status === "changed"
                ? "View changed"
                : cameraDraft.status === "updated"
                  ? "View updated"
                  : "View ready"}
          </span>
          <ActionButton
            size="sm"
            variant="ghost"
            type="button"
            aria-label="Undo view change"
            disabled={!cameraDraft.canUndo}
            onClick={cameraDraft.undo}
          >
            Undo
          </ActionButton>
          <ActionButton
            size="sm"
            variant="surface"
            type="button"
            disabled={!fitAvailable}
            onClick={() =>
              setFitRequest((value) => ({
                scope: fitScope,
                sequence: value?.scope === fitScope ? value.sequence + 1 : 1,
              }))
            }
          >
            {automaticFit ? "Use fitted view" : "Fit to data"}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="ghost"
            type="button"
            onClick={cameraDraft.resetToSaved}
          >
            Reset to saved view
          </ActionButton>
        </div>
      ) : null}
    </section>
  );
}
