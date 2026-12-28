import { RAW_DATA_EXTENSIONS } from "@earth-stories/story-schema";
// Import interaction adapted from CNG Sandbox (fd4845c): FileUploader and
// ProgressTracker. Copyright (c) 2025 Anthony Boyd, MIT; see THIRD_PARTY_NOTICES.
import { useRef, useState } from "react";
import {
  ActionButton,
  FileInput,
  FormField,
  TaskProgress,
  type TaskProgressStep,
} from "@earth-stories/ui";
export const DATASET_ACCEPT =
  ".tif,.tiff,.geojson,.json,.pmtiles,.parquet,.geoparquet,.zip," +
  RAW_DATA_EXTENSIONS.map((ext) => "." + ext).join(",");
export function formatDatasetBytes(bytes: number) {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1000).toFixed(1)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
export function DatasetFilePicker({
  files,
  onChange,
  disabled = false,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  function select(incoming: File[]) {
    if (disabled || !incoming.length) return;
    const errors: string[] = [];
    const valid = incoming.filter((file) => {
      const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
      if (!DATASET_ACCEPT.split(",").includes(ext)) {
        errors.push(
          `${file.name}: choose a supported geospatial file. Use a connection for Zarr stores.`,
        );
        return false;
      }
      if (!file.size) {
        errors.push(`${file.name}: this file is empty.`);
        return false;
      }
      return true;
    });
    setError(errors.length ? errors.join(" ") : null);
    if (valid.length) {
      const combined = [...files];
      for (const file of valid) {
        if (
          !combined.some(
            (old) =>
              old.name === file.name &&
              old.size === file.size &&
              old.lastModified === file.lastModified,
          )
        )
          combined.push(file);
      }
      onChange(combined);
    }
    if (input.current) input.current.value = "";
  }
  return (
    <section
      className="dataset-import__picker"
      data-dragging={dragging}
      data-testid="dataset-drop-zone"
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        select(Array.from(event.dataTransfer.files));
      }}
    >
      <FormField
        label="Local datasets"
        hint="GeoTIFF, GeoJSON, CSV/TSV, GeoPackage, KML/KMZ, FlatGeobuf, GPX, NetCDF/HDF5, LAS/LAZ, PMTiles, GeoParquet or a zipped shapefile. Originals stay available to download. Use a connection for Zarr."
        required
      >
        <FileInput
          ref={input}
          multiple
          disabled={disabled}
          accept={DATASET_ACCEPT}
          onChange={(event) => select(Array.from(event.target.files ?? []))}
        />
      </FormField>
      <p>
        Drop files here, or choose them above. Each file becomes a separate
        dataset.
      </p>
      {files.map((file, index) => (
        <div
          className="dataset-import__selection"
          key={`${file.name}:${index}`}
        >
          <span>
            {file.name} · {formatDatasetBytes(file.size)}
          </span>
          <ActionButton
            type="button"
            variant="ghost"
            disabled={disabled}
            aria-label={`Remove ${file.name}`}
            onClick={() => onChange(files.filter((_, i) => i !== index))}
          >
            Remove
          </ActionButton>
        </div>
      ))}
      {error ? <p role="alert">{error}</p> : null}
    </section>
  );
}
type ImportStage = "uploading" | "preparing" | "verifying" | "ready" | "failed";
export function DatasetImportProgress({
  filename,
  stage,
  uploaded,
  total,
  detail,
  raster = true,
  vector = false,
}: {
  raster?: boolean;
  vector?: boolean;
  filename: string;
  stage: ImportStage;
  uploaded?: number;
  total?: number;
  detail?: string;
}) {
  const target = vector ? "PMTiles" : "COG";
  const labels =
    raster || vector
      ? ["Copy file", `Convert to ${target}`, `Validate ${target}`, "Ready"]
      : ["Copy file", "Ready"];
  const active = {
    uploading: 0,
    preparing: 1,
    verifying: 2,
    ready: 3,
    failed: 1,
  }[stage];
  const title =
    stage === "uploading"
      ? "Copying file to your workspace"
      : stage === "preparing"
        ? vector
          ? "Converting the zipped shapefile to PMTiles"
          : "Creating a Cloud Optimized GeoTIFF (COG)"
        : stage === "verifying"
          ? `Validating ${target} structure`
          : stage === "ready"
            ? "Ready to use"
            : "Preparation needs attention";
  const steps: TaskProgressStep[] = labels.map((label, index) => ({
    id: label,
    label,
    state:
      stage === "ready" || index < active
        ? "complete"
        : index > active
          ? "waiting"
          : stage === "failed"
            ? "failed"
            : "active",
    detail:
      index === active ? (
        <>
          <span>{title}</span>
          {detail ? <p>{detail}</p> : null}
          {stage === "uploading" && total !== undefined ? (
            <p>
              {formatDatasetBytes(uploaded ?? 0)} of {formatDatasetBytes(total)}
              {uploaded === total ? " · Saving file…" : ""}
            </p>
          ) : null}
        </>
      ) : undefined,
    progress:
      index === active && stage === "uploading" && total !== undefined
        ? { value: uploaded ?? 0, total, label: "File transfer" }
        : undefined,
  }));
  return (
    <TaskProgress title={filename} label={`Import ${filename}`} steps={steps} />
  );
}
