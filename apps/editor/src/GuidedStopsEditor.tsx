import {
  ActionButton,
  IconButton,
  InspectorSection,
  ItemCard,
  ItemActions,
  ReorderActions,
} from "@earth-stories/ui";
import { Trash } from "@phosphor-icons/react";
import type { Camera, ProjectChapter } from "@earth-stories/story-schema";
import { captureStop, moveStop, tourStops } from "./guidedStops";
export function GuidedStopsEditor({
  chapters,
  selectedId,
  camera,
  onChange,
  onSelect,
}: {
  chapters: ProjectChapter[];
  selectedId: string;
  camera: Camera | null;
  onChange: (chapters: ProjectChapter[]) => void;
  onSelect: (id: string) => void;
}) {
  const stops = tourStops(chapters, selectedId);
  if (!stops.length) return null;
  return (
    <InspectorSection
      title="Tour stops"
      description="Move the map, capture a stop, then add its text. Moving the map does not change a saved stop."
    >
      <ol className="guided-stops">
        {stops.map((stop, index) => (
          <li key={stop.id}>
            <ItemCard selected={stop.id === selectedId}>
              <button
                className="chapter-link"
                type="button"
                aria-current={stop.id === selectedId ? "step" : undefined}
                onClick={() => onSelect(stop.id)}
              >
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{stop.title || `Stop ${index + 1}`}</strong>
                <small>Tour stop</small>
              </button>
              {stop.id === selectedId && (
                <ItemActions label={`Actions for stop ${index + 1}`}>
                  <ReorderActions
                    label={`stop ${index + 1}`}
                    index={index}
                    count={stops.length}
                    onMove={(direction) =>
                      onChange(moveStop(chapters, stop.id, direction))
                    }
                  />
                  <IconButton
                    size="sm"
                    tone="danger"
                    variant="ghost"
                    type="button"
                    disabled={stops.length === 1}
                    label={`Remove stop ${index + 1}`}
                    onClick={() => {
                      onChange(chapters.filter((c) => c.id !== stop.id));
                      onSelect(stops[index === 0 ? 1 : index - 1]!.id);
                    }}
                  >
                    <Trash size={16} />
                  </IconButton>
                </ItemActions>
              )}
            </ItemCard>
          </li>
        ))}
      </ol>
      <ActionButton
        size="sm"
        variant="surface"
        type="button"
        disabled={!camera}
        onClick={() => {
          if (!camera) return;
          const id = crypto.randomUUID();
          onChange(captureStop(chapters, selectedId, camera, id));
          onSelect(id);
        }}
      >
        Capture new stop
      </ActionButton>
      <ActionButton
        size="sm"
        variant="ghost"
        type="button"
        disabled={!camera}
        onClick={() => {
          if (camera)
            onChange(
              chapters.map((c) =>
                c.id === selectedId && c.type === "scrolly"
                  ? { ...c, camera: structuredClone(camera) }
                  : c,
              ),
            );
        }}
      >
        Recapture selected stop
      </ActionButton>
    </InspectorSection>
  );
}
