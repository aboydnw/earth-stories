import { useEffect, useRef, useState } from "react";
import type { SourcePresentation } from "@earth-stories/story-schema";
import {
  ActionButton,
  FormField,
  SelectInput,
  TextInput,
} from "@earth-stories/ui";

export function CategoryFields({
  value,
  raster,
  onChange,
}: {
  value: SourcePresentation;
  raster: boolean;
  onChange: (patch: Partial<SourcePresentation>) => void;
}) {
  const [rows, setRows] = useState(() =>
    Object.entries(value.categoryColors).map(([name, color]) => ({
      name,
      color,
      label: value.categoryLabels?.[name] ?? "",
    })),
  );
  const signature = JSON.stringify([
    value.categoryColors,
    value.categoryLabels,
  ]);
  const emitted = useRef(signature);
  useEffect(() => {
    if (signature !== emitted.current) {
      setRows(
        Object.entries(value.categoryColors).map(([name, color]) => ({
          name,
          color,
          label: value.categoryLabels?.[name] ?? "",
        })),
      );
      setError(null);
      emitted.current = signature;
    }
  }, [signature]);
  const [error, setError] = useState<string | null>(null);
  function change(next: typeof rows) {
    setRows(next);
    const filled = next.filter((r) => r.name.trim());
    const keys = filled.map((r) =>
      raster ? String(Number(r.name)) : r.name.trim(),
    );
    if (raster && filled.some((r) => !Number.isFinite(Number(r.name)))) {
      setError("Raster class values must be finite numbers.");
      return;
    }
    if (new Set(keys).size !== keys.length) {
      setError("Each category must have a different value.");
      return;
    }
    setError(null);
    const patch = {
      categoryColors: Object.fromEntries(
        filled.map((r, i) => [keys[i]!, r.color]),
      ),
      categoryLabels: Object.fromEntries(
        filled
          .filter((r) => r.label.trim())
          .map((r) => [
            raster ? String(Number(r.name)) : r.name.trim(),
            r.label.trim(),
          ]),
      ),
    };
    emitted.current = JSON.stringify([
      patch.categoryColors,
      patch.categoryLabels,
    ]);
    onChange(patch);
  }
  return (
    <fieldset className="category-colors">
      <legend>Category colors</legend>
      {raster && (
        <FormField label="Raster rendering">
          <SelectInput
            value={value.rasterMode ?? "auto"}
            onChange={(e) =>
              onChange({
                rasterMode: e.target.value as SourcePresentation["rasterMode"],
              })
            }
          >
            <option value="auto">Automatic</option>
            <option value="continuous">Continuous</option>
            <option value="categorical">Categorical</option>
          </SelectInput>
        </FormField>
      )}
      <p>
        Match each data value to a color and optional label. Other values use
        the fill color. NoData stays transparent.
      </p>
      {raster && value.rasterMode === "continuous" && (
        <p>
          Class definitions are kept for switching back to categorical
          rendering.
        </p>
      )}
      {rows.map((row, index) => (
        <div className="category-colors__row" key={index}>
          <FormField label={`Category value ${index + 1}`}>
            <TextInput
              value={row.name}
              onChange={(e) =>
                change(
                  rows.map((r, i) =>
                    i === index ? { ...r, name: e.target.value } : r,
                  ),
                )
              }
            />
          </FormField>
          <FormField label={`Category label ${index + 1}`}>
            <TextInput
              maxLength={200}
              value={row.label}
              onChange={(e) =>
                change(
                  rows.map((r, i) =>
                    i === index ? { ...r, label: e.target.value } : r,
                  ),
                )
              }
            />
          </FormField>
          <FormField label={`Category color ${index + 1}`}>
            <TextInput
              type="color"
              value={row.color}
              onChange={(e) =>
                change(
                  rows.map((r, i) =>
                    i === index ? { ...r, color: e.target.value } : r,
                  ),
                )
              }
            />
          </FormField>
          <ActionButton
            type="button"
            variant="ghost"
            tone="danger"
            aria-label={`Remove category ${index + 1}`}
            onClick={() => change(rows.filter((_, i) => i !== index))}
          >
            Remove
          </ActionButton>
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
      <ActionButton
        type="button"
        variant="surface"
        onClick={() =>
          setRows([...rows, { name: "", label: "", color: value.color }])
        }
      >
        Add category
      </ActionButton>
    </fieldset>
  );
}
