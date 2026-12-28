import { useState } from "react";
import type {
  ProjectChapter,
  ProjectSource,
  RasterTimeline,
} from "@earth-stories/story-schema";
import {
  ActionButton,
  CollapsibleSection,
  FormField,
  TextInput,
  SelectInput,
  CheckboxField,
  NumberInput,
} from "@earth-stories/ui";
type Chapter = Extract<ProjectChapter, { type: "map" | "scrolly" }>;
export function RasterTimelineEditor({
  chapter,
  sources,
  onChange,
}: {
  chapter: Chapter;
  sources: ProjectSource[];
  onChange: (chapter: Chapter) => void;
}) {
  const [candidate, setCandidate] = useState("");
  const timeline = chapter.rasterTimeline;
  const primary = sources.find((s) => s.id === chapter.sourceId);
  if (primary?.kind !== "cog") return null;
  const available = sources.filter(
    (s) =>
      s.kind === "cog" &&
      s.id !== chapter.sourceId &&
      !timeline?.frames.some((f) => f.sourceId === s.id) &&
      !chapter.overlaySourceIds?.includes(s.id),
  );
  const save = (next: RasterTimeline | undefined) =>
    onChange({
      ...chapter,
      rasterTimeline: next,
      sourceId:
        next?.frames.find((f) => f.id === next.initialFrameId)?.sourceId ??
        chapter.sourceId,
    });
  const style = {
    ...primary.presentation,
    ...chapter.layerOverrides?.[primary.id]?.presentation,
  };
  const comparable =
    style.rasterMode === "categorical" ||
    (style.rasterMode !== "continuous" &&
      Object.keys(style.categoryColors ?? {}).length > 0) ||
    !!style.rescale;
  const add = () => {
    const source = available.find(
      (s) => s.id === (candidate || available[0]?.id),
    );
    if (!source) return;
    const frame = {
      id: crypto.randomUUID(),
      sourceId: source.id,
      label: source.label.slice(0, 100),
    };
    const first = {
      id: crypto.randomUUID(),
      sourceId: primary.id,
      label: primary.label.slice(0, 100),
    };
    save(
      timeline
        ? { ...timeline, frames: [...timeline.frames, frame] }
        : { frames: [first, frame], initialFrameId: first.id },
    );
    setCandidate("");
  };
  return (
    <CollapsibleSection
      title="Raster timeline"
      summary={
        timeline
          ? `${timeline.frames.length} frames`
          : "Compare prepared rasters"
      }
    >
      <p>
        Use explicit years or labels. All frames use the starting raster’s
        colors, band and scale. Rasters are independently georeferenced; this
        does not align or resample pixels.
      </p>
      {!comparable ? (
        <p role="status">
          Set class colors or an explicit minimum and maximum in Layer settings
          before comparing rasters, so every frame uses the same scale.
        </p>
      ) : null}
      {timeline?.frames.map((frame, index) => (
        <fieldset key={frame.id}>
          <legend>
            {sources.find((s) => s.id === frame.sourceId)?.label ??
              "Unavailable raster"}
          </legend>
          <FormField label={`Frame ${index + 1} label`}>
            <TextInput
              value={frame.label}
              maxLength={100}
              onChange={(e) =>
                save({
                  ...timeline,
                  frames: timeline.frames.map((f) =>
                    f.id === frame.id ? { ...f, label: e.target.value } : f,
                  ),
                })
              }
            />
          </FormField>
          <ActionButton
            type="button"
            variant="ghost"
            disabled={index === 0}
            onClick={() => {
              const frames = [...timeline.frames];
              [frames[index - 1], frames[index]] = [
                frames[index]!,
                frames[index - 1]!,
              ];
              save({ ...timeline, frames });
            }}
          >
            Move earlier
          </ActionButton>
          <ActionButton
            type="button"
            variant="ghost"
            onClick={() => {
              const frames = timeline.frames.filter((f) => f.id !== frame.id);
              save(
                frames.length < 2
                  ? undefined
                  : {
                      ...timeline,
                      frames,
                      initialFrameId:
                        timeline.initialFrameId === frame.id
                          ? frames[0]!.id
                          : timeline.initialFrameId,
                      comparison: undefined,
                    },
              );
            }}
          >
            Remove frame
          </ActionButton>
        </fieldset>
      ))}
      {available.length > 0 && (timeline?.frames.length ?? 0) < 64 ? (
        <div>
          <FormField label="Prepared raster">
            <SelectInput
              value={candidate || available[0]?.id}
              onChange={(e) => setCandidate(e.target.value)}
            >
              {available.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <ActionButton
            type="button"
            variant="surface"
            disabled={!comparable}
            onClick={add}
          >
            {timeline ? "Add frame" : "Create timeline"}
          </ActionButton>
        </div>
      ) : (
        <p>
          Add another prepared raster through Add data to extend this timeline.
        </p>
      )}
      {timeline ? (
        <>
          <FormField label="Starting frame">
            <SelectInput
              value={timeline.initialFrameId}
              onChange={(e) =>
                save({ ...timeline, initialFrameId: e.target.value })
              }
            >
              {timeline.frames.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <CheckboxField
            label="Start with swipe comparison"
            checked={!!timeline.comparison}
            onChange={(e) =>
              save({
                ...timeline,
                comparison: e.target.checked
                  ? {
                      leftFrameId: timeline.frames[0]!.id,
                      rightFrameId: timeline.frames[1]!.id,
                      position: 0.5,
                    }
                  : undefined,
              })
            }
          />
          {timeline.comparison ? (
            <>
              {(["leftFrameId", "rightFrameId"] as const).map((key, index) => (
                <FormField
                  key={key}
                  label={index === 0 ? "Left frame" : "Right frame"}
                >
                  <SelectInput
                    value={timeline.comparison![key]}
                    onChange={(e) =>
                      save({
                        ...timeline,
                        comparison: {
                          ...timeline.comparison!,
                          [key]: e.target.value,
                        },
                      })
                    }
                  >
                    {timeline.frames
                      .filter(
                        (f) =>
                          f.id !==
                          timeline.comparison![
                            index === 0 ? "rightFrameId" : "leftFrameId"
                          ],
                      )
                      .map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                  </SelectInput>
                </FormField>
              ))}
              <FormField label="Divider position (%)">
                <NumberInput
                  min={0}
                  max={100}
                  value={timeline.comparison.position * 100}
                  onChange={(e) =>
                    save({
                      ...timeline,
                      comparison: {
                        ...timeline.comparison!,
                        position: Math.max(
                          0,
                          Math.min(1, Number(e.target.value) / 100),
                        ),
                      },
                    })
                  }
                />
              </FormField>
            </>
          ) : null}
          <ActionButton
            type="button"
            variant="ghost"
            onClick={() => save(undefined)}
          >
            Disable timeline
          </ActionButton>
        </>
      ) : null}
    </CollapsibleSection>
  );
}
