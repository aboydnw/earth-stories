import { IconButton } from "@earth-stories/ui";
import type { ReactNode, Ref } from "react";
import {
  ArrowDown,
  ArrowUp,
  CircleDashed,
  Copy,
  Database,
  GearSix,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import type { ProjectChapter } from "@earth-stories/story-schema";
import type { EditorRegion } from "./EditorViewTabs";

export type ChapterRailMode = "chapter" | "story" | "data";
export interface ChapterRailReadiness {
  tone: "ready" | "pending" | "warning" | "error";
  label: string;
  findings?: Array<{ message: string }>;
}

export function ChapterRail({
  projectTitle,
  chapters,
  activeChapterId,
  mode,
  readiness,
  onStory,
  onStoryData,
  onSelectChapter,
  onRequestRegion,
  onMove,
  onDuplicate,
  onDelete,
  addChapter,
  addChapterRef,
}: {
  projectTitle: string;
  chapters: ProjectChapter[];
  activeChapterId: string;
  mode: ChapterRailMode;
  readiness: Record<string, ChapterRailReadiness | undefined>;
  onStory: () => void;
  onStoryData: () => void;
  onSelectChapter: (chapterId: string) => void;
  onRequestRegion: (region: EditorRegion) => void;
  onMove: (chapterId: string, direction: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  addChapter: ReactNode;
  addChapterRef?: Ref<HTMLDivElement>;
}) {
  return (
    <aside className="editor-rail">
      <div className="project-label">
        <strong>{projectTitle || "Untitled story"}</strong>
        <button
          className={mode === "story" ? "rail-mode is-active" : "rail-mode"}
          type="button"
          aria-current={mode === "story" ? "page" : undefined}
          onClick={onStory}
        >
          <GearSix size={16} />
          <span>
            <strong>Story settings</strong>
            <small>Title, theme, basemap and credits</small>
          </span>
        </button>
      </div>
      <nav aria-label="Story chapters">
        <div className="rail-section-heading">
          <p>Chapters</p>
        </div>
        {chapters.map((chapter, index) => {
          const active = chapter.id === activeChapterId && mode !== "story";
          const status = ["error", "pending"].includes(
            readiness[chapter.id]?.tone ?? "",
          )
            ? readiness[chapter.id]
            : undefined;
          const StatusIcon =
            status?.tone === "pending" ? CircleDashed : WarningCircle;
          const readinessText = status
            ? [
                status.label,
                ...(status.findings ?? []).map(({ message }) => message),
              ]
            : [];
          const readinessDescriptionId = status
            ? `chapter-readiness-${encodeURIComponent(chapter.id)}`
            : undefined;
          return (
            <div
              className={active ? "chapter-item is-active" : "chapter-item"}
              key={chapter.id}
            >
              <button
                type="button"
                className="chapter-link"
                aria-current={active ? "page" : undefined}
                aria-describedby={readinessDescriptionId}
                onClick={() => {
                  onSelectChapter(chapter.id);
                  onRequestRegion("edit");
                }}
              >
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{chapter.title || "Untitled"}</strong>
                <small>{chapter.type}</small>
                {status ? (
                  <small
                    className="chapter-item__readiness"
                    data-tone={status.tone}
                    title={readinessText.join("\n")}
                  >
                    <StatusIcon size={14} aria-hidden="true" />
                  </small>
                ) : null}
              </button>
              {readinessDescriptionId ? (
                <span
                  className="chapter-item__readiness-detail"
                  id={readinessDescriptionId}
                >
                  {readinessText.join(" ")}
                </span>
              ) : null}
              {active ? (
                <div
                  className="chapter-item__actions"
                  role="group"
                  aria-label={`Actions for ${chapter.title || "Untitled chapter"}`}
                >
                  <IconButton
                    size="sm"
                    variant="ghost"
                    type="button"
                    onClick={() => onMove(chapter.id, -1)}
                    disabled={index === 0}
                    label="Move chapter up"
                  >
                    <ArrowUp size={14} />
                  </IconButton>
                  <IconButton
                    size="sm"
                    variant="ghost"
                    type="button"
                    onClick={() => onMove(chapter.id, 1)}
                    disabled={index === chapters.length - 1}
                    label="Move chapter down"
                  >
                    <ArrowDown size={14} />
                  </IconButton>
                  <IconButton
                    size="sm"
                    variant="ghost"
                    type="button"
                    onClick={onDuplicate}
                    label="Duplicate chapter"
                  >
                    <Copy size={14} />
                  </IconButton>
                  <IconButton
                    size="sm"
                    tone="danger"
                    variant="ghost"
                    type="button"
                    onClick={onDelete}
                    disabled={chapters.length === 1}
                    label="Delete chapter"
                  >
                    <Trash size={14} />
                  </IconButton>
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>
      <div className="chapter-add" ref={addChapterRef}>
        {addChapter}
      </div>
      <button
        className={
          mode === "data"
            ? "rail-mode rail-mode--data is-active"
            : "rail-mode rail-mode--data"
        }
        type="button"
        aria-current={mode === "data" ? "page" : undefined}
        onClick={onStoryData}
      >
        <Database size={16} />
        <span>
          <strong>Story data</strong>
          <small>Import or connect a source</small>
        </span>
      </button>
    </aside>
  );
}
