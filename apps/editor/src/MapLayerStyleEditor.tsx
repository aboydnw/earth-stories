import {
  COLORMAP_NAMES,
  mapLayerIds,
  sourcePresentationSchema,
  type ProjectChapter,
  type ProjectSource,
  type SourcePresentation,
} from "@earth-stories/story-schema";
import {
  ActionButton,
  CheckboxField,
  FormField,
  InspectorSection,
  NumberInput,
  SelectInput,
  TextInput,
} from "@earth-stories/ui";
type MapChapter = Extract<
  ProjectChapter,
  { type: "map" | "scrolly" | "flyover" }
>;
export function MapLayerStyleEditor({
  chapter,
  sources,
  sourceUsage,
  onChange,
  onEditSource,
}: {
  chapter: MapChapter;
  sources: ProjectSource[];
  sourceUsage: Record<string, number>;
  onChange: (chapter: MapChapter) => void;
  onEditSource: (id: string) => void;
}) {
  const ids = mapLayerIds(chapter);
  const primaryCount = chapter.sourceId ? 1 : 0;
  const update = (id: string, patch: Partial<SourcePresentation>) =>
    onChange({
      ...chapter,
      layerOverrides: {
        ...chapter.layerOverrides,
        [id]: {
          ...chapter.layerOverrides?.[id],
          presentation: {
            ...chapter.layerOverrides?.[id]?.presentation,
            ...patch,
          },
        },
      },
    });
  const move = (index: number, delta: number) => {
    const next = [...(chapter.overlaySourceIds ?? [])];
    index -= primaryCount;
    if (index < 0 || index + delta < 0 || index + delta >= next.length) return;
    [next[index], next[index + delta]] = [next[index + delta]!, next[index]!];
    onChange({
      ...chapter,
      overlaySourceIds: next,
    });
  };
  return (
    <InspectorSection
      title="Layers & style"
      description="Appearance changes affect this map only. The primary layer stays at the bottom; overlays can be reordered above it."
    >
      {ids.map((id, index) => {
        const source = sources.find((s) => s.id === id);
        if (!source)
          return (
            <p key={id} role="status">
              Missing layer: {id}
            </p>
          );
        const style = {
          ...sourcePresentationSchema.parse({}),
          ...source.presentation,
          ...chapter.layerOverrides?.[id]?.presentation,
        };
        const vector =
          source.kind === "local-geojson" ||
          source.kind === "geoparquet" ||
          (source.kind === "pmtiles" && source.tileType === "vector");
        const raster = source.kind === "cog" || source.kind === "zarr";
        return (
          <fieldset key={id} className="map-layer-style">
            <legend>{source.label}</legend>
            <CheckboxField
              label={`Show ${source.label}`}
              checked={chapter.layerOverrides?.[id]?.visible !== false}
              onChange={(e) =>
                onChange({
                  ...chapter,
                  layerOverrides: {
                    ...chapter.layerOverrides,
                    [id]: {
                      ...chapter.layerOverrides?.[id],
                      visible: e.target.checked,
                    },
                  },
                })
              }
            />
            <FormField label={`${source.label} opacity`}>
              <NumberInput
                min={0}
                max={1}
                step={0.05}
                value={style.opacity}
                onChange={(e) => {
                  const value = e.target.value;
                  if (!value.trim() || !Number.isFinite(Number(value))) return;
                  update(id, {
                    opacity: Math.min(1, Math.max(0, Number(value))),
                  });
                }}
              />
            </FormField>
            {vector && (
              <>
                <FormField label={`${source.label} color`}>
                  <input
                    type="color"
                    value={style.color}
                    onChange={(e) => update(id, { color: e.target.value })}
                  />
                </FormField>
                <FormField label={`${source.label} stroke`}>
                  <input
                    type="color"
                    value={style.strokeColor}
                    onChange={(e) =>
                      update(id, { strokeColor: e.target.value })
                    }
                  />
                </FormField>
              </>
            )}
            {raster && (
              <>
                <FormField label={`${source.label} colormap`}>
                  <SelectInput
                    value={style.colormap}
                    onChange={(e) =>
                      update(id, {
                        colormap: e.target
                          .value as SourcePresentation["colormap"],
                      })
                    }
                  >
                    {COLORMAP_NAMES.map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </SelectInput>
                </FormField>
                <CheckboxField
                  label="Reverse colormap"
                  checked={style.colormapReversed}
                  onChange={(e) =>
                    update(id, { colormapReversed: e.target.checked })
                  }
                />
              </>
            )}
            <CheckboxField
              label={`Show ${source.label} legend`}
              checked={
                style.legendVisible &&
                (id === chapter.sourceId ||
                  chapter.layerOverrides?.[id]?.presentation?.legendVisible ===
                    true)
              }
              onChange={(e) => update(id, { legendVisible: e.target.checked })}
            />
            <FormField label={`${source.label} legend title`}>
              <TextInput
                value={style.legendTitle}
                onChange={(e) => update(id, { legendTitle: e.target.value })}
              />
            </FormField>
            <div className="map-layer-style__actions">
              <ActionButton
                type="button"
                disabled={index <= primaryCount}
                onClick={() => move(index, -1)}
              >
                Move {source.label} down
              </ActionButton>
              <ActionButton
                type="button"
                disabled={index < primaryCount || index === ids.length - 1}
                onClick={() => move(index, 1)}
              >
                Move {source.label} up
              </ActionButton>
            </div>
            <ActionButton
              type="button"
              disabled={!chapter.layerOverrides?.[id]}
              onClick={() => {
                const next: NonNullable<MapChapter["layerOverrides"]> = {
                  ...chapter.layerOverrides,
                };
                delete next[id];
                onChange({ ...chapter, layerOverrides: next });
              }}
            >
              Reset {source.label} to shared defaults
            </ActionButton>
            <details>
              <summary>Shared source defaults</summary>
              <p>
                Used in {sourceUsage[id] ?? 1} chapters. Shared changes affect
                uses that inherit these settings; local overrides remain.
              </p>
              <ActionButton type="button" onClick={() => onEditSource(id)}>
                Edit shared source defaults
              </ActionButton>
            </details>
          </fieldset>
        );
      })}
      {!ids.length && <p>No layers yet. Choose data for this map.</p>}
    </InspectorSection>
  );
}
