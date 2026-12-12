import { ActionButton } from "@earth-stories/ui";
import type { Camera, ProjectChapter } from "@earth-stories/story-schema";
import { InspectorSection } from "@earth-stories/ui";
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
            <ActionButton
              size="sm"
              variant="surface"
              type="button"
              aria-current={stop.id === selectedId ? "step" : undefined}
              onClick={() => onSelect(stop.id)}
            >
              {stop.title || `Stop ${index + 1}`}
            </ActionButton>
            <div>
              <ActionButton
                size="sm"
                variant="ghost"
                type="button"
                aria-label={`Move stop ${index + 1} up`}
                disabled={index === 0}
                onClick={() => onChange(moveStop(chapters, stop.id, -1))}
              >
                Up
              </ActionButton>
              <ActionButton
                size="sm"
                variant="ghost"
                type="button"
                aria-label={`Move stop ${index + 1} down`}
                disabled={index === stops.length - 1}
                onClick={() => onChange(moveStop(chapters, stop.id, 1))}
              >
                Down
              </ActionButton>
              <ActionButton
                size="sm"
                tone="danger"
                variant="ghost"
                type="button"
                disabled={stops.length === 1}
                aria-label={`Remove stop ${index + 1}`}
                onClick={() => {
                  onChange(chapters.filter((c) => c.id !== stop.id));
                  if (stop.id === selectedId)
                    onSelect(stops[index === 0 ? 1 : index - 1]!.id);
                }}
              >
                Remove
              </ActionButton>
            </div>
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
        variant="surface"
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
