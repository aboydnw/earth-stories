import { useState } from "react";
import {
  ActionButton,
  FormField,
  SelectInput,
  TextInput,
} from "@earth-stories/ui";
import {
  datasetImportOptionsSchema,
  type DatasetImport,
  type DatasetImportOptions,
} from "@earth-stories/story-schema";

/** Selection semantics adapted from CNG ColumnPicker/VariablePicker, MIT. */
export function DatasetConfiguration({
  item,
  onPrepare,
}: {
  item: DatasetImport;
  onPrepare(options: DatasetImportOptions): void;
}) {
  const info = item.inspection!;
  const saved = item.options;
  const savedGeometry = saved?.kind === "table" ? saved.geometry : null;
  const [mode, setMode] = useState(
    saved?.kind === "table-only" ? "table-only" : (savedGeometry?.mode ?? "xy"),
  );
  const [x, setX] = useState(
    savedGeometry?.mode === "xy" ? savedGeometry.xColumn : "",
  );
  const [y, setY] = useState(
    savedGeometry?.mode === "xy" ? savedGeometry.yColumn : "",
  );
  const [wkt, setWkt] = useState(
    savedGeometry?.mode === "wkt" ? savedGeometry.column : "",
  );
  const [crs, setCrs] = useState(savedGeometry?.crs ?? "");
  const [layer, setLayer] = useState(
    saved?.kind === "vector" || saved?.kind === "raster-table"
      ? String(
          info.layers.findIndex(
            (l) =>
              l.name === (saved.kind === "vector" ? saved.layer : saved.table),
          ),
        )
      : info.layers.length === 1
        ? "0"
        : "",
  );
  const [variable, setVariable] = useState(
    saved?.kind === "array"
      ? String(
          info.variables.findIndex(
            (v) => v.name === saved.variable && v.group === saved.group,
          ),
        )
      : info.variables.length === 1
        ? "0"
        : "",
  );
  const [indices, setIndices] = useState<Record<string, number>>(
    saved?.kind === "array" ? saved.indices : {},
  );
  const [gpxMode, setGpxMode] = useState<"static" | "timed">(
    saved?.kind === "gpx" ? saved.mode : "static",
  );
  const [override, setOverride] = useState(
    saved?.kind === "vector" || saved?.kind === "pointcloud"
      ? (saved.crsOverride ?? "")
      : "",
  );
  const chosen = info.layers[Number(layer)];
  const array = info.variables[Number(variable)];
  let value: unknown;
  const table = ["csv", "tsv"].includes(item.format);
  const cloud = ["las", "laz"].includes(item.format);
  if (table)
    value =
      mode === "table-only"
        ? { kind: "table-only" }
        : {
            kind: "table",
            geometry:
              mode === "wkt"
                ? { mode, column: wkt, crs }
                : { mode: "xy", xColumn: x, yColumn: y, crs },
          };
  else if (item.format === "gpx") value = { kind: "gpx", mode: gpxMode };
  else if (cloud)
    value = {
      kind: "pointcloud",
      ...(override ? { crsOverride: override } : {}),
    };
  else if (info.variables.length)
    value =
      variable !== "" && array?.compatible
        ? { kind: "array", group: array.group, variable: array.name, indices }
        : null;
  else
    value =
      layer !== "" && chosen
        ? chosen.kind === "raster"
          ? { kind: "raster-table", table: chosen.name }
          : {
              kind: "vector",
              layer: chosen.name,
              ...(override ? { crsOverride: override } : {}),
            }
        : null;
  const parsed = datasetImportOptionsSchema.safeParse(value);
  const selectColumn = (
    label: string,
    current: string,
    change: (value: string) => void,
  ) => (
    <FormField label={label}>
      <SelectInput value={current} onChange={(e) => change(e.target.value)}>
        <option value="">Choose a column</option>
        {info.columns.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </SelectInput>
    </FormField>
  );
  return (
    <div className="chapter-editor-fields">
      {info.warnings.map((w) => (
        <p key={w}>{w}</p>
      ))}
      {table ? (
        <>
          <FormField label="Use this table as">
            <SelectInput value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="xy">Coordinate map</option>
              <option value="wkt">WKT geometry map</option>
              <option value="table-only">Table for charts</option>
            </SelectInput>
          </FormField>
          {mode === "xy" ? (
            <>
              {selectColumn("X / longitude column", x, setX)}
              {selectColumn("Y / latitude column", y, setY)}
            </>
          ) : mode === "wkt" ? (
            selectColumn("WKT geometry column", wkt, setWkt)
          ) : null}
          {mode !== "table-only" ? (
            <FormField label="Source CRS">
              <TextInput value={crs} onChange={(e) => setCrs(e.target.value)} />
            </FormField>
          ) : null}
          <p>
            Check the source CRS. Generic X/Y columns may use projected
            coordinates. Invalid or blank geometries must be corrected before
            import.
          </p>
        </>
      ) : null}
      {item.format === "gpx" ? (
        <FormField label="GPX display">
          <SelectInput
            value={gpxMode}
            onChange={(e) => setGpxMode(e.target.value as "static" | "timed")}
          >
            <option value="static">Static tracks, routes and waypoints</option>
            <option value="timed" disabled={!info.timed}>
              Timed track playback
            </option>
          </SelectInput>
        </FormField>
      ) : null}
      {info.layers.length ? (
        <>
          <FormField label="Layer or raster table">
            <SelectInput
              value={layer}
              onChange={(e) => setLayer(e.target.value)}
            >
              <option value="">Choose content</option>
              {info.layers.map((l, i) => (
                <option key={`${l.kind}:${l.name}`} value={i}>
                  {l.name} — {l.kind}
                </option>
              ))}
            </SelectInput>
          </FormField>
          {chosen?.kind === "vector" && !chosen.crs ? (
            <FormField label="Source CRS override">
              <TextInput
                value={override}
                onChange={(e) => setOverride(e.target.value)}
              />
            </FormField>
          ) : null}
        </>
      ) : null}
      {info.variables.length ? (
        <>
          <FormField label="Variable">
            <SelectInput
              value={variable}
              onChange={(e) => {
                setVariable(e.target.value);
                setIndices({});
              }}
            >
              <option value="">Choose a variable</option>
              {info.variables.map((v, i) => (
                <option
                  key={`${v.group}/${v.name}`}
                  value={i}
                  disabled={!v.compatible}
                >
                  {v.group}/{v.name}
                  {v.compatible ? "" : ` — ${v.reason}`}
                </option>
              ))}
            </SelectInput>
          </FormField>
          {variable !== "" && array
            ? array.dimensions.map((dim, i) =>
                [
                  "x",
                  "y",
                  "lat",
                  "lon",
                  "latitude",
                  "longitude",
                  "easting",
                  "northing",
                ].includes(dim.toLowerCase()) ? null : (
                  <FormField
                    key={dim}
                    label={`${dim} index (0–${array.shape[i] - 1})`}
                  >
                    <TextInput
                      type="number"
                      min={0}
                      max={array.shape[i] - 1}
                      value={indices[dim] ?? 0}
                      onChange={(e) =>
                        setIndices({
                          ...indices,
                          [dim]: Number(e.target.value),
                        })
                      }
                    />
                  </FormField>
                ),
              )
            : null}
          {array?.coordinates
            ? Object.entries(array.coordinates).map(([dim, coord]) => (
                <p key={dim}>
                  {dim}:{" "}
                  {coord.labels[indices[dim] ?? 0] ?? "Index unavailable"}{" "}
                  {coord.units}
                  {coord.calendar ? ` (${coord.calendar} calendar)` : ""}
                </p>
              ))
            : null}
          {array?.units ? <p>Values: {array.units}</p> : null}
          <p>
            Only this two-dimensional slice is prepared. Other variables and
            time steps remain in the original.
          </p>
        </>
      ) : null}
      {cloud ? (
        <>
          <p>
            {info.copc
              ? "This COPC will be validated and reused without conversion."
              : "The point cloud will be converted to COPC for selective map loading."}
          </p>
          <FormField label="Source CRS override (only if missing)">
            <TextInput
              value={override}
              onChange={(e) => setOverride(e.target.value)}
            />
          </FormField>
        </>
      ) : null}
      <ActionButton
        type="button"
        variant="solid"
        disabled={!parsed.success}
        onClick={() => {
          if (parsed.success) onPrepare(parsed.data);
        }}
      >
        Prepare selected data
      </ActionButton>
    </div>
  );
}
