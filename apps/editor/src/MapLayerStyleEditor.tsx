import { IconButton } from "@earth-stories/ui";
import { awaitsFirstMapLayer } from "./chapterDataTarget";
import { ArrowDown, ArrowUp, DotsThree, Plus } from "@phosphor-icons/react";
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
  onAddData,
}: {
  chapter: MapChapter;
  sources: ProjectSource[];
  sourceUsage: Record<string, number>;
  onChange: (chapter: MapChapter) => void;
  onEditSource: (id: string) => void;
  onAddData?: (mode?: "primary" | "overlay") => void;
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
  const remove = (id: string) => {
    const overrides: NonNullable<MapChapter["layerOverrides"]> = {
      ...chapter.layerOverrides,
    };
    delete overrides[id];
    onChange({
      ...chapter,
      ...(chapter.type === "flyover" && chapter.sourceId === id
        ? { sourceId: null }
        : {}),
      overlaySourceIds: (chapter.overlaySourceIds ?? []).filter(
        (item) => item !== id,
      ),
      layerOverrides: overrides,
    } as MapChapter);
  };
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
      title="Data"
      description="Layers in this map, from top to bottom."
    >
      {[...ids].reverse().map((id) => {
        const index = ids.indexOf(id);
        const source = sources.find((s) => s.id === id);
        if (!source)
          return id === chapter.sourceId &&
            awaitsFirstMapLayer(chapter, sources) ? null : (
            <div key={id}>
              <p role="alert">
                A layer is unavailable. Choose replacement data or remove it.
              </p>
              {id === chapter.sourceId ? (
                <ActionButton
                  size="sm"
                  type="button"
                  variant="surface"
                  onClick={() => onAddData?.("primary")}
                >
                  Replace unavailable layer
                </ActionButton>
              ) : (
                <ActionButton
                  size="sm"
                  type="button"
                  tone="danger"
                  variant="ghost"
                  onClick={() => remove(id)}
                >
                  Remove unavailable layer
                </ActionButton>
              )}
            </div>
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
            <div className="map-layer-style__row">
              <CheckboxField
                label="Visible"
                aria-label={`Show ${source.label}`}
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
              <div className="map-layer-style__actions">
                <IconButton
                  size="sm"
                  type="button"
                  variant="ghost"
                  disabled={index <= primaryCount}
                  onClick={() => move(index, -1)}
                  label={`Move ${source.label} down`}
                >
                  <ArrowDown size={16} />
                </IconButton>
                <IconButton
                  size="sm"
                  type="button"
                  variant="ghost"
                  disabled={index < primaryCount || index === ids.length - 1}
                  onClick={() => move(index, 1)}
                  label={`Move ${source.label} up`}
                >
                  <ArrowUp size={16} />
                </IconButton>
              </div>
            </div>
            <details className="map-layer-style__settings">
              <summary aria-label={`Settings for ${source.label}`}>
                <DotsThree size={20} />
                <span>Layer settings</span>
              </summary>
              <div className="chapter-editor-fields">
                <FormField label="Opacity">
                  <NumberInput
                    aria-label={`${source.label} opacity`}
                    min={0}
                    max={1}
                    step={0.05}
                    value={style.opacity}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (!value.trim() || !Number.isFinite(Number(value)))
                        return;
                      update(id, {
                        opacity: Math.min(1, Math.max(0, Number(value))),
                      });
                    }}
                  />
                </FormField>
                {vector && (
                  <>
                    <FormField label="Color">
                      <input
                        type="color"
                        aria-label={`${source.label} color`}
                        value={style.color}
                        onChange={(e) => update(id, { color: e.target.value })}
                      />
                    </FormField>
                  </>
                )}
                {raster && (
                  <>
                    <FormField label="Colormap">
                      <SelectInput
                        aria-label={`${source.label} colormap`}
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
                  label="Show legend"
                  aria-label={`Show ${source.label} legend`}
                  checked={
                    style.legendVisible &&
                    (id === chapter.sourceId ||
                      chapter.layerOverrides?.[id]?.presentation
                        ?.legendVisible === true)
                  }
                  onChange={(e) =>
                    update(id, { legendVisible: e.target.checked })
                  }
                />
                <FormField label="Legend title">
                  <TextInput
                    aria-label={`${source.label} legend title`}
                    value={style.legendTitle}
                    onChange={(e) =>
                      update(id, { legendTitle: e.target.value })
                    }
                  />
                </FormField>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  type="button"
                  disabled={!chapter.layerOverrides?.[id]}
                  aria-label={`Reset ${source.label} to shared defaults`}
                  onClick={() => {
                    const next: NonNullable<MapChapter["layerOverrides"]> = {
                      ...chapter.layerOverrides,
                    };
                    delete next[id];
                    onChange({ ...chapter, layerOverrides: next });
                  }}
                >
                  Reset to shared defaults
                </ActionButton>
                <details>
                  <summary>Shared source defaults</summary>
                  <p>
                    Used in {sourceUsage[id] ?? 1} chapters. Shared changes
                    affect uses that inherit these settings; local overrides
                    remain.
                  </p>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    type="button"
                    onClick={() => onEditSource(id)}
                  >
                    Edit shared source defaults
                  </ActionButton>
                </details>
                {chapter.type === "flyover" && id === chapter.sourceId && (
                  <ActionButton
                    size="sm"
                    type="button"
                    variant="ghost"
                    onClick={() => remove(id)}
                  >
                    Use basemap only
                  </ActionButton>
                )}
                {id === chapter.sourceId ? (
                  <ActionButton
                    size="sm"
                    type="button"
                    variant="surface"
                    onClick={() => onAddData?.("primary")}
                  >
                    Replace layer
                  </ActionButton>
                ) : (
                  <ActionButton
                    size="sm"
                    type="button"
                    tone="danger"
                    variant="ghost"
                    onClick={() => remove(id)}
                  >
                    Remove layer
                  </ActionButton>
                )}
              </div>
            </details>
          </fieldset>
        );
      })}
      <ActionButton
        size="sm"
        type="button"
        variant="surface"
        onClick={() =>
          onAddData?.(
            sources.some((source) => source.id === chapter.sourceId) ||
              !chapter.sourceId
              ? "overlay"
              : "primary",
          )
        }
      >
        <Plus size={16} /> Add layer
      </ActionButton>
    </InspectorSection>
  );
}
