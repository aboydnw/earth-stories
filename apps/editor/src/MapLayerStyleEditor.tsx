import { useEffect, useState } from "react";
import {
  IconButton,
  ActionButton,
  CheckboxField,
  FormField,
  InspectorSection,
  NumberInput,
  SelectInput,
  PanelShell,
} from "@earth-stories/ui";
import { awaitsFirstSource, emptyChapterSourceId } from "./chapterDataTarget";
import {
  ArrowDown,
  ArrowUp,
  GearSix,
  Trash,
  Plus,
} from "@phosphor-icons/react";
import {
  COLORMAP_NAMES,
  mapLayerIds,
  sourcePresentationSchema,
  type ProjectChapter,
  type ProjectSource,
  type SourcePresentation,
} from "@earth-stories/story-schema";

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
  onSettingsOpenChange,
}: {
  chapter: MapChapter;
  sources: ProjectSource[];
  sourceUsage: Record<string, number>;
  onChange: (chapter: MapChapter) => void;
  onEditSource: (id: string) => void;
  onSettingsOpenChange?: (open: boolean) => void;
  onAddData?: (mode?: "primary" | "overlay") => void;
}) {
  const [editing, setEditing] = useState<{
    chapterId: string;
    id: string;
    override: NonNullable<MapChapter["layerOverrides"]>[string] | undefined;
  } | null>(null);
  const isEditing = editing?.chapterId === chapter.id;
  useEffect(() => {
    onSettingsOpenChange?.(isEditing);
    return () => onSettingsOpenChange?.(false);
  }, [isEditing, onSettingsOpenChange]);
  const ids = mapLayerIds(chapter);
  const primaryCount = chapter.sourceId ? 1 : 0;
  const update = (id: string, patch: Partial<SourcePresentation>) =>
    setEditing((current) =>
      current?.id === id
        ? {
            ...current,
            override: {
              ...current.override,
              presentation: { ...current.override?.presentation, ...patch },
            },
          }
        : current,
    );
  const save = () => {
    if (
      !editing ||
      editing.chapterId !== chapter.id ||
      !ids.includes(editing.id)
    )
      return;
    const overrides: NonNullable<MapChapter["layerOverrides"]> = {
      ...chapter.layerOverrides,
    };
    if (editing.override) overrides[editing.id] = editing.override;
    else delete overrides[editing.id];
    onChange({ ...chapter, layerOverrides: overrides });
    setEditing(null);
  };
  const remove = (id: string) => {
    const overrides: NonNullable<MapChapter["layerOverrides"]> = {
      ...chapter.layerOverrides,
    };
    delete overrides[id];
    onChange({
      ...chapter,
      ...(chapter.sourceId === id
        ? {
            sourceId:
              chapter.type === "flyover"
                ? null
                : (chapter.overlaySourceIds?.[0] ??
                  emptyChapterSourceId(chapter.id)),
          }
        : {}),
      overlaySourceIds: (chapter.overlaySourceIds ?? []).filter(
        (item) =>
          item !== id &&
          !(
            chapter.type !== "flyover" &&
            chapter.sourceId === id &&
            item === chapter.overlaySourceIds?.[0]
          ),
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
            awaitsFirstSource(chapter, sources) ? null : (
            <div key={id}>
              <p role="alert">
                A layer is unavailable. Choose replacement data or remove it.
              </p>
              {id === chapter.sourceId ? (
                <ActionButton
                  size="sm"
                  type="button"
                  variant="surface"
                  onClick={() => {
                    setEditing(null);
                    onAddData?.("primary");
                  }}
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
          ...(editing?.id === id && editing.chapterId === chapter.id
            ? editing.override?.presentation
            : chapter.layerOverrides?.[id]?.presentation),
        };
        const vector =
          source.kind === "local-geojson" ||
          source.kind === "geoparquet" ||
          (source.kind === "pmtiles" && source.tileType === "vector");
        const raster = source.kind === "cog" || source.kind === "zarr";
        return (
          <article
            key={id}
            className="map-layer-style"
            aria-label={source.label}
          >
            <strong>{source.label}</strong>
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
                <IconButton
                  size="sm"
                  type="button"
                  variant="ghost"
                  label={`Settings for ${source.label}`}
                  onClick={() =>
                    setEditing({
                      chapterId: chapter.id,
                      id,
                      override: chapter.layerOverrides?.[id],
                    })
                  }
                >
                  <GearSix size={16} />
                </IconButton>
                <IconButton
                  size="sm"
                  type="button"
                  variant="ghost"
                  tone="danger"
                  label={
                    id === chapter.sourceId && chapter.type === "flyover"
                      ? "Use basemap only"
                      : `Remove ${source.label}`
                  }
                  onClick={() => remove(id)}
                >
                  <Trash size={16} />
                </IconButton>
              </div>
            </div>
            <PanelShell
              open={editing?.id === id && editing.chapterId === chapter.id}
              title={`Layer settings: ${source.label}`}
              onOpenChange={(open) => {
                if (!open) setEditing(null);
              }}
              footer={
                <>
                  <ActionButton
                    type="button"
                    variant="ghost"
                    onClick={() => setEditing(null)}
                  >
                    Cancel
                  </ActionButton>
                  <ActionButton type="button" variant="solid" onClick={save}>
                    Save changes
                  </ActionButton>
                </>
              }
            >
              <div className="chapter-editor-fields layer-settings-fields">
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
                      editing?.override?.presentation?.legendVisible === true)
                  }
                  onChange={(e) =>
                    update(id, { legendVisible: e.target.checked })
                  }
                />
                <ActionButton
                  size="sm"
                  variant="ghost"
                  type="button"
                  disabled={!editing?.override}
                  aria-label={`Reset ${source.label} to shared defaults`}
                  onClick={() =>
                    setEditing((current) =>
                      current ? { ...current, override: undefined } : null,
                    )
                  }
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
                    onClick={() => {
                      setEditing(null);
                      onEditSource(id);
                    }}
                  >
                    Edit shared source defaults
                  </ActionButton>
                </details>
                {id === chapter.sourceId ? (
                  <ActionButton
                    size="sm"
                    type="button"
                    variant="surface"
                    onClick={() => {
                      setEditing(null);
                      onAddData?.("primary");
                    }}
                  >
                    Replace layer
                  </ActionButton>
                ) : null}
              </div>
            </PanelShell>
          </article>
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
