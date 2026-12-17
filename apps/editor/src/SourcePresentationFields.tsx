import { CategoryFields } from "./CategoryFields";
import {
  COLORMAP_NAMES,
  colormapGradient,
  type ProjectSource,
} from "@earth-stories/story-schema";
import {
  ActionButton,
  CheckboxField,
  CollapsibleSection,
  FormField,
  NumberInput,
  SelectInput,
  TextInput,
} from "@earth-stories/ui";

export const DEFAULT_PRESENTATION = {
  opacity: 0.85,
  color: "#cf3f02",
  strokeColor: "#443f3f",
  radius: 6,
  sourceLayer: null,
  rasterBand: 1,
  rescale: null,
  colormap: "viridis" as const,
  colormapReversed: false,
  legendTitle: "",
  legendVisible: true,
  symbolProperty: null,
  categoryColors: {} as Record<string, string>,
  filterProperty: null,
  filterValue: null,
};

export function SourcePresentationFields({
  source,
  onChange,
}: {
  source: ProjectSource;
  onChange: (next: ProjectSource) => void;
}) {
  const value = { ...DEFAULT_PRESENTATION, ...source.presentation };
  const update = (
    partial: Partial<import("@earth-stories/story-schema").SourcePresentation>,
  ) => onChange({ ...source, presentation: { ...value, ...partial } });
  return (
    <>
      <CollapsibleSection
        title="Map appearance"
        summary={`${Math.round(value.opacity * 100)}% opacity${source.kind === "cog" || source.kind === "zarr" ? ` · ${value.colormap}` : ""}`}
      >
        <div className="chapter-editor-fields">
          <FormField label="Opacity">
            <NumberInput
              min={0}
              max={1}
              step={0.05}
              value={value.opacity}
              onChange={(event) =>
                update({ opacity: Number(event.target.value) })
              }
            />
          </FormField>
          <FormField label="Fill color">
            <TextInput
              type="color"
              value={value.color}
              onChange={(event) => update({ color: event.target.value })}
            />
          </FormField>

          <FormField label="Point radius">
            <NumberInput
              min={1}
              max={40}
              value={value.radius}
              onChange={(event) =>
                update({ radius: Number(event.target.value) })
              }
            />
          </FormField>
          {source.kind === "cog" || source.kind === "zarr" ? (
            <FormField label="Colormap">
              <SelectInput
                value={value.colormap}
                onChange={(event) =>
                  update({
                    colormap: event.target.value as typeof value.colormap,
                  })
                }
              >
                {COLORMAP_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          ) : null}
          {source.kind === "cog" || source.kind === "zarr" ? (
            <div className="source-colormap-controls">
              <div
                className="source-colormap-swatch"
                aria-hidden="true"
                style={{
                  background: colormapGradient(
                    value.colormap,
                    value.colormapReversed,
                  ),
                }}
              />
              <CheckboxField
                label="Reverse colormap"
                checked={value.colormapReversed}
                onChange={(event) =>
                  update({ colormapReversed: event.target.checked })
                }
              />
            </div>
          ) : null}
          {source.kind === "pmtiles" && source.tileType === "vector" ? (
            <FormField label="Source layer">
              <TextInput
                value={value.sourceLayer ?? ""}
                onChange={(event) =>
                  update({ sourceLayer: event.target.value || null })
                }
              />
            </FormField>
          ) : null}
        </div>
      </CollapsibleSection>
      <CollapsibleSection
        title="Filtering and legend"
        summary={value.legendVisible ? "Legend visible" : "Legend hidden"}
      >
        <div className="chapter-editor-fields">
          <FormField
            label="Filter property"
            hint="Name of the data field to match. Leave blank to show all features."
          >
            <TextInput
              value={value.filterProperty ?? ""}
              onChange={(event) =>
                update({ filterProperty: event.target.value || null })
              }
            />
          </FormField>
          <FormField
            label="Filter value"
            hint="Only features whose field equals this value will be shown."
          >
            <TextInput
              value={value.filterValue ?? ""}
              onChange={(event) =>
                update({ filterValue: event.target.value || null })
              }
            />
          </FormField>
          <CheckboxField
            label="Show legend"
            checked={value.legendVisible}
            onChange={(event) =>
              update({ legendVisible: event.target.checked })
            }
          />
          <FormField
            label="Category property"
            hint="Name of the data field whose values determine feature colors."
          >
            <TextInput
              value={value.symbolProperty ?? ""}
              onChange={(event) =>
                update({ symbolProperty: event.target.value || null })
              }
            />
          </FormField>
          <CategoryFields
            key={source.id}
            value={value}
            raster={source.kind === "cog"}
            onChange={update}
          />
        </div>
      </CollapsibleSection>
    </>
  );
}
