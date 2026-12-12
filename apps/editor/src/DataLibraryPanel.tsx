import { IconButton } from "@earth-stories/ui";
import type { ReactNode } from "react";
import type { ProjectSource, StoryProject } from "@earth-stories/story-schema";
import { ActionButton, FormField, TextInput } from "@earth-stories/ui";
import { Trash } from "@phosphor-icons/react";
import type { ExampleConnection } from "./api";
import {
  acceptsChapterSource,
  type ChapterDataTarget,
} from "./chapterDataTarget";

export function DataLibraryPanel({
  project,
  workspaceSources,
  connections,
  target,
  search,
  onSearch,
  loading,
  error,
  onSelect,
  onSelectShared,
  onSelectExample,
  onEdit,
  onRemove,
  children,
}: {
  project: StoryProject;
  workspaceSources: ProjectSource[];
  connections: ExampleConnection[];
  target: ChapterDataTarget | null;
  search: string;
  onSearch: (value: string) => void;
  loading: boolean;
  error: string | null;
  onSelect: (source: ProjectSource) => void;
  onSelectShared: (source: ProjectSource) => void;
  onSelectExample: (example: ExampleConnection) => void;
  onEdit: (id: string) => void;
  onRemove: (source: ProjectSource) => void;
  children: ReactNode;
}) {
  const chapter = project.chapters.find(
    (item) => item.id === target?.chapterId,
  );
  const matches = (label: string) =>
    label.toLowerCase().includes(search.toLowerCase());
  const accepts = (source: ProjectSource) =>
    matches(source.label) && (!target || acceptsChapterSource(chapter, source));
  const action =
    target?.mode === "overlay"
      ? "Add overlay"
      : target
        ? "Use for chapter"
        : "Add to story";
  const row = (source: ProjectSource, shared: boolean) => {
    const count = project.chapters.filter(
      (item) =>
        ("sourceId" in item && item.sourceId === source.id) ||
        ("overlaySourceIds" in item &&
          item.overlaySourceIds?.includes(source.id)),
    ).length;
    return (
      <article className="project-data-item" key={source.id}>
        <div>
          <span>
            {source.kind}
            {shared ? " · shared data" : ""}
          </span>
          <strong>{source.label}</strong>
          {!shared && (
            <small>
              {source.delivery} · used by {count} chapter
              {count === 1 ? "" : "s"}
            </small>
          )}
        </div>
        <div className="project-data-item__actions">
          {!shared && (
            <ActionButton
              size="sm"
              type="button"
              variant="ghost"
              onClick={() => onEdit(source.id)}
            >
              Edit details
            </ActionButton>
          )}
          <ActionButton
            size="sm"
            type="button"
            variant="surface"
            onClick={() => (shared ? onSelectShared : onSelect)(source)}
          >
            {action}
          </ActionButton>
          {!shared && (
            <IconButton
              size="sm"
              type="button"
              tone="danger"
              variant="ghost"
              onClick={() => onRemove(source)}
              disabled={count > 0}
              label={`Remove ${source.label} from the project data library`}
            >
              <Trash size={14} />
            </IconButton>
          )}
        </div>
      </article>
    );
  };
  return (
    <section>
      <h3>Data library</h3>
      <FormField label="Search data">
        <TextInput
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Find uploaded data or examples"
        />
      </FormField>
      <p>Choose from story data, shared workspace data, and public examples.</p>
      {children}
      <div className="project-data-list">
        {project.sources.filter(accepts).map((source) => row(source, false))}
        {loading && <p role="status">Loading shared data…</p>}
        {error && <p role="status">{error}</p>}
        {workspaceSources
          .filter(
            (source) =>
              !project.sources.some((existing) => existing.id === source.id) &&
              accepts(source),
          )
          .map((source) => row(source, true))}
        {connections.length > 0 && (
          <>
            {connections
              .filter(
                (example) =>
                  matches(`${example.title} ${example.kind}`) &&
                  !project.sources.some(
                    (source) =>
                      "locator" in source && source.locator === example.locator,
                  ) &&
                  (!target ||
                    (chapter &&
                      ["map", "scrolly", "flyover"].includes(chapter.type))),
              )
              .map((example) => (
                <article className="project-data-item" key={example.id}>
                  <div>
                    <span>{example.kind}</span>
                    <strong>{example.title}</strong>
                    <small>{example.description}</small>
                  </div>
                  <ActionButton
                    size="sm"
                    type="button"
                    variant="surface"
                    aria-label={`${action}: ${example.title}`}
                    onClick={() => onSelectExample(example)}
                  >
                    {action}
                  </ActionButton>
                </article>
              ))}
          </>
        )}
      </div>
    </section>
  );
}
