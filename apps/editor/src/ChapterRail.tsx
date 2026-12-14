import { chapterGroups } from "./guidedStops";
import {
  IconButton,
  ItemCard,
  ItemActions,
  ReorderActions,
} from "@earth-stories/ui";
import type { ReactNode, Ref } from "react";
import {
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
  const groups = chapterGroups(chapters);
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
        {groups.map((group, index) => {
          const chapter = group[0]!;
          const active =
            group.some((item) => item.id === activeChapterId) &&
            mode !== "story";
          const statuses = group.map((item) => readiness[item.id]);
          const status =
            statuses.find((item) => item?.tone === "error") ??
            statuses.find((item) => item?.tone === "pending");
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
            <ItemCard
              selected={active}
              className="chapter-item"
              key={chapter.id}
            >
              <button
                type="button"
                className="chapter-link"
                aria-current={active ? "page" : undefined}
                aria-describedby={readinessDescriptionId}
                onClick={() => {
                  onSelectChapter(active ? activeChapterId : chapter.id);
                  onRequestRegion("edit");
                }}
              >
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{chapter.title || "Untitled"}</strong>
                <small>
                  {chapter.type === "scrolly"
                    ? `Guided tour · ${group.length} ${group.length === 1 ? "stop" : "stops"}`
                    : chapter.type}
                </small>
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
                <ItemActions
                  label={`Actions for ${chapter.title || "Untitled chapter"}`}
                >
                  <ReorderActions
                    label="chapter"
                    index={index}
                    count={groups.length}
                    onMove={(direction) => onMove(chapter.id, direction)}
                  />
                  <IconButton
                    size="sm"
                    variant="ghost"
                    type="button"
                    onClick={onDuplicate}
                    label="Duplicate chapter"
                  >
                    <Copy size={16} />
                  </IconButton>
                  <IconButton
                    size="sm"
                    tone="danger"
                    variant="ghost"
                    type="button"
                    onClick={onDelete}
                    disabled={groups.length === 1}
                    label="Delete chapter"
                  >
                    <Trash size={16} />
                  </IconButton>
                </ItemActions>
              ) : null}
            </ItemCard>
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
