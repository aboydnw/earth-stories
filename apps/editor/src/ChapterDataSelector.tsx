import type { ProjectSource } from "@earth-stories/story-schema";
import { ActionButton, StatusBadge } from "@earth-stories/ui";

export function ChapterDataSelector({
  sourceId,
  sources,
  usageCount,
  onEditSource,
  onAddData,
}: {
  sourceId: string | null;
  sources: ProjectSource[];
  usageCount: number;
  onEditSource?: (sourceId: string) => void;
  onAddData: () => void;
}) {
  const source = sources.find(({ id }) => id === sourceId);
  return (
    <div className="chapter-data-selector">
      {source ? (
        <div className="chapter-data-selector__summary">
          <div>
            <StatusBadge tone="neutral">{source.kind}</StatusBadge>
            <strong>{source.label}</strong>
            <small>
              {source.delivery} · used by {usageCount} chapter
              {usageCount === 1 ? "" : "s"}
            </small>
          </div>
          <div className="chapter-data-selector__actions">
            <ActionButton
              size="sm"
              variant="surface"
              type="button"
              onClick={() => onAddData()}
            >
              Change
            </ActionButton>
            {onEditSource && (
              <ActionButton
                size="sm"
                variant="ghost"
                type="button"
                onClick={() => onEditSource(source.id)}
              >
                Edit source
              </ActionButton>
            )}
          </div>
        </div>
      ) : (
        <div className="chapter-data-selector__missing" role="status">
          <strong>Choose data</strong>
          <span>
            This chapter cannot render until it has a compatible source.
          </span>
          <ActionButton
            size="sm"
            variant="surface"
            type="button"
            onClick={() => onAddData()}
          >
            Choose data
          </ActionButton>
        </div>
      )}
    </div>
  );
}
