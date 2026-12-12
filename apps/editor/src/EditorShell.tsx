import { ActionButton } from "@earth-stories/ui";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { EditorViewTabs, type EditorRegion } from "./EditorViewTabs";

const compactEditorQuery = "(max-width: 960px)";
const labels: Record<EditorRegion, string> = {
  chapters: "Chapters",
  canvas: "Canvas",
  edit: "Edit",
};

function useCompactEditor() {
  const [compact, setCompact] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia(compactEditorQuery).matches,
  );

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(compactEditorQuery);
    const update = () => setCompact(query.matches);
    query.addEventListener("change", update);
    update();
    return () => query.removeEventListener("change", update);
  }, []);

  return compact;
}

export function EditorShell({
  region,
  onRegionChange,
  chapters,
  canvas,
  inspector,
  guidance,
  error,
  canExpandMap = false,
}: {
  region: EditorRegion;
  onRegionChange: (region: EditorRegion) => void;
  chapters: ReactNode;
  canvas: ReactNode;
  inspector: ReactNode;
  guidance?: ReactNode;
  error?: ReactNode;
  canExpandMap?: boolean;
}) {
  const compact = useCompactEditor();
  const [expanded, setExpanded] = useState(false);
  const expandTrigger = useRef<HTMLButtonElement>(null);
  const previousRegion = useRef(region);
  useEffect(() => {
    if (!canExpandMap) setExpanded(false);
  }, [canExpandMap]);
  const close = () => {
    setExpanded(false);
    onRegionChange(previousRegion.current);
    expandTrigger.current?.focus();
  };

  const content: Record<EditorRegion, ReactNode> = {
    chapters,
    canvas,
    edit: inspector,
  };

  return (
    <div
      className={`chapter-editor-shell${expanded ? " chapter-editor-shell--expanded" : ""}`}
      onKeyDown={(event) => {
        if (expanded && event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
      data-layout={compact ? "tabs" : "grid"}
    >
      {canExpandMap && (
        <div className="chapter-editor-shell__expand">
          <ActionButton
            size="sm"
            variant="ghost"
            ref={expandTrigger}
            type="button"
            aria-expanded={expanded}
            onClick={() => {
              if (expanded) close();
              else {
                previousRegion.current = region;
                setExpanded(true);
                onRegionChange("canvas");
              }
            }}
          >
            {expanded ? "Close expanded map" : "Expand map"}
          </ActionButton>
        </div>
      )}
      {guidance ? (
        <div className="chapter-editor-shell__guidance">{guidance}</div>
      ) : null}
      {error ? (
        <div className="chapter-editor-shell__error">{error}</div>
      ) : null}
      {compact && !expanded && (
        <EditorViewTabs active={region} onChange={onRegionChange} />
      )}
      {(Object.keys(content) as EditorRegion[]).map((panel) => (
        <section
          key={panel}
          className={`chapter-editor-shell__panel chapter-editor-shell__panel--${panel}`}
          hidden={
            (expanded && panel === "chapters") ||
            (compact && !expanded && panel !== region)
          }
          id={`editor-region-${panel}`}
          role={compact && !expanded ? "tabpanel" : undefined}
          tabIndex={compact ? 0 : undefined}
          aria-labelledby={
            compact && !expanded ? `editor-tab-${panel}` : undefined
          }
          aria-label={compact && !expanded ? undefined : labels[panel]}
        >
          {content[panel]}
        </section>
      ))}
    </div>
  );
}
