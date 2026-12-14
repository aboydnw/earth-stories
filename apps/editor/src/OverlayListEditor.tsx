import { ActionButton } from "@earth-stories/ui";
import type { ProjectSource } from "@earth-stories/story-schema";

export function OverlayListEditor({
  overlaySourceIds,
  sources,
  onChange,
  onEditSource,
  onAddData,
}: {
  primarySourceId: string | null;
  overlaySourceIds: string[];
  sources: ProjectSource[];
  onChange: (ids: string[]) => void;
  onEditSource: (id: string) => void;
  onAddData: (mode?: "primary" | "overlay") => void;
}) {
  return (
    <div className="overlay-list-editor">
      {overlaySourceIds.map((id) => {
        const source = sources.find((candidate) => candidate.id === id);
        return (
          <div className="overlay-list-editor__row" key={id}>
            <div>
              <strong>{source?.label ?? "Missing source"}</strong>
              <small>{source?.kind ?? id}</small>
            </div>
            {source ? (
              <ActionButton
                size="sm"
                variant="ghost"
                type="button"
                onClick={() => onEditSource(id)}
              >
                Shared settings
              </ActionButton>
            ) : null}
            <ActionButton
              size="sm"
              tone="danger"
              variant="ghost"
              type="button"
              onClick={() =>
                onChange(overlaySourceIds.filter((sourceId) => sourceId !== id))
              }
            >
              Remove
            </ActionButton>
          </div>
        );
      })}
      {!overlaySourceIds.length ? (
        <p className="empty-copy">No overlays selected.</p>
      ) : null}
      <ActionButton
        size="sm"
        variant="surface"
        type="button"
        onClick={() => onAddData("overlay")}
      >
        Add overlay
      </ActionButton>
    </div>
  );
}
