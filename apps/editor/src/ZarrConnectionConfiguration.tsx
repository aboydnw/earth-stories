import { useEffect, useMemo, useState } from "react";
import { FormField, SelectInput, TextInput } from "@earth-stories/ui";
import {
  projectSourceSchema,
  type ProjectSource,
} from "@earth-stories/story-schema";
import type { RemoteSourceDiscovery } from "./api";
export type ZarrConfiguration = Pick<
  Extract<ProjectSource, { kind: "zarr" }>,
  | "variable"
  | "selection"
  | "timeDimension"
  | "timesteps"
  | "geozarr"
  | "presentation"
>;

export function ZarrConnectionConfiguration({
  discovery,
  onChange,
}: {
  discovery: RemoteSourceDiscovery | null;
  onChange(value: ZarrConfiguration | null): void;
}) {
  const variables = discovery?.details.variables ?? [];
  const [labels, setLabels] = useState<string[]>([]);
  const [minimum, setMinimum] = useState("0");
  const [maximum, setMaximum] = useState("1");
  const [name, setName] = useState("");
  const [selection, setSelection] = useState<Record<string, number>>({});
  const [crs, setCrs] = useState("");
  const [transform, setTransform] = useState("");
  const [x, setX] = useState("");
  const [y, setY] = useState("");
  const selected = variables.find((v) => v.name === name);
  const timeDimension = selected?.dimensions.find(
    (d) => d.toLowerCase() === "time",
  );
  useEffect(() => {
    setLabels([]);
    if (!discovery?.url || !selected || !timeDimension || selected.name === "/")
      return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    void import("@earth-stories/viewer/zarr-coordinates")
      .then(({ readZarrCoordinate }) =>
        readZarrCoordinate(
          discovery.url,
          selected.name,
          timeDimension,
          controller.signal,
        ),
      )
      .then((value) => {
        if (!controller.signal.aborted) setLabels(value);
      })
      .catch(() => {
        /* Index labels remain explicit when coordinate access is unavailable. */
      });
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [discovery?.url, selected, timeDimension]);
  function select(value: string) {
    setName(value);
    setSelection({});
    const v = variables.find((v) => v.name === value);
    const a = v?.attributes ?? {};
    setCrs(typeof a["proj:code"] === "string" ? a["proj:code"] : "");
    setTransform(
      Array.isArray(a["spatial:transform"])
        ? JSON.stringify(a["spatial:transform"])
        : "",
    );
    const dims = a["spatial:dimensions"];
    setY(Array.isArray(dims) ? String(dims[0]) : "");
    setX(Array.isArray(dims) ? String(dims[1]) : "");
  }
  const config = useMemo(() => {
    if (!selected || !x || !y || x === y || !crs.trim() || !transform.trim())
      return null;
    try {
      const xi = selected.dimensions.indexOf(x),
        yi = selected.dimensions.indexOf(y);
      if (xi < 0 || yi < 0) return null;
      const indices = Object.fromEntries(
        selected.dimensions
          .filter((d) => d !== x && d !== y)
          .map((d) => [d, selection[d] ?? 0]),
      );
      if (
        Object.entries(indices).some(
          ([d, i]) =>
            !Number.isInteger(i) ||
            i < 0 ||
            i >= selected.shape[selected.dimensions.indexOf(d)],
        )
      )
        return null;
      const time =
        selected.dimensions.find((d) => d.toLowerCase() === "time") ?? null;
      const affine = JSON.parse(transform);
      if (
        !Array.isArray(affine) ||
        affine.length !== 6 ||
        !affine.every(Number.isFinite) ||
        affine[0] * affine[4] - affine[1] * affine[3] === 0
      )
        return null;
      if (
        !minimum.trim() ||
        !maximum.trim() ||
        !Number.isFinite(Number(minimum)) ||
        !Number.isFinite(Number(maximum)) ||
        Number(maximum) <= Number(minimum)
      )
        return null;
      const source = projectSourceSchema.parse({
        presentation: { rescale: [Number(minimum), Number(maximum)] },
        id: "zarr-configuration",
        kind: "zarr",
        label: "Zarr",
        locator: discovery?.url,
        variable: name,
        selection: indices,
        timeDimension: time,
        timesteps: time
          ? [
              {
                label:
                  labels[indices[time]] ??
                  `Index ${indices[time]} (coordinate label unavailable)`,
                index: indices[time],
              },
            ]
          : [],
        geozarr: {
          dimensions: [y, x],
          transform: affine,
          shape: [selected.shape[yi], selected.shape[xi]],
          crs,
        },
      });
      if (source.kind !== "zarr") return null;
      return {
        presentation: source.presentation,
        variable: source.variable,
        selection: source.selection,
        timeDimension: source.timeDimension,
        timesteps: source.timesteps,
        geozarr: source.geozarr,
      };
    } catch {
      return null;
    }
  }, [
    selected,
    name,
    x,
    y,
    crs,
    transform,
    selection,
    discovery?.url,
    labels,
    minimum,
    maximum,
  ]);
  useEffect(() => onChange(config), [config, onChange]);
  return (
    <div className="chapter-editor-fields">
      <p>
        Zarr stays connected. Only selected map chunks are read; no whole-store
        conversion is performed.
      </p>
      {!variables.length ? (
        <p>
          Inspect a Zarr URL first. For stores without consolidated metadata,
          enter the direct array URL above.
        </p>
      ) : null}
      <FormField label="Zarr variable">
        <SelectInput value={name} onChange={(e) => select(e.target.value)}>
          <option value="">Choose a variable</option>
          {variables.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name} ({v.shape.join(" × ")})
            </option>
          ))}
        </SelectInput>
      </FormField>
      {selected ? (
        <>
          <FormField label="Horizontal dimension">
            <SelectInput value={x} onChange={(e) => setX(e.target.value)}>
              <option value="">Choose dimension</option>
              {selected.dimensions.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </SelectInput>
          </FormField>
          <FormField label="Vertical dimension">
            <SelectInput value={y} onChange={(e) => setY(e.target.value)}>
              <option value="">Choose dimension</option>
              {selected.dimensions.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </SelectInput>
          </FormField>
          <FormField label="Zarr CRS">
            <TextInput value={crs} onChange={(e) => setCrs(e.target.value)} />
          </FormField>
          <FormField label="Spatial transform (six-number JSON array)">
            <TextInput
              value={transform}
              onChange={(e) => setTransform(e.target.value)}
              placeholder="[pixelWidth, 0, originX, 0, pixelHeight, originY]"
            />
          </FormField>
          <p>
            Review supplied spatial metadata. Enter an override only when you
            know the source grid; it will be recorded with the connection.
          </p>
          {selected.dimensions
            .filter((d) => d !== x && d !== y)
            .map((d) => (
              <FormField key={d} label={`${d} index`}>
                <TextInput
                  type="number"
                  min={0}
                  max={selected.shape[selected.dimensions.indexOf(d)] - 1}
                  value={selection[d] ?? 0}
                  onChange={(e) =>
                    setSelection({ ...selection, [d]: Number(e.target.value) })
                  }
                />
              </FormField>
            ))}
          {timeDimension && labels.length ? (
            <p>Selected coordinate: {labels[selection[timeDimension] ?? 0]}</p>
          ) : null}
          <FormField label="Color range minimum">
            <TextInput
              type="number"
              value={minimum}
              onChange={(e) => setMinimum(e.target.value)}
            />
          </FormField>
          <FormField label="Color range maximum">
            <TextInput
              type="number"
              value={maximum}
              onChange={(e) => setMaximum(e.target.value)}
            />
          </FormField>
          <p>
            Use a known data range. The app does not scan the full store for
            statistics.
          </p>
          <p>
            Index selection does not imply an observed date. Browser codec,
            chunk and CORS compatibility is checked when the map opens.
          </p>
        </>
      ) : null}
    </div>
  );
}
