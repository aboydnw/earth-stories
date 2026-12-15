// Import interaction adapted from CNG Sandbox (fd4845c): FileUploader and
// ProgressTracker. Copyright (c) 2025 Anthony Boyd, MIT; see THIRD_PARTY_NOTICES.
import { useRef, useState } from "react";
import {
  ActionButton,
  FileInput,
  FormField,
  ProgressPresentation,
} from "@earth-stories/ui";
export const DATASET_ACCEPT = ".tif,.tiff,.geojson,.json,.pmtiles,.parquet";
export function formatDatasetBytes(bytes: number) {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1000).toFixed(1)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
export function DatasetFilePicker({
  file,
  onChange,
  disabled = false,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  function select(files: File[]) {
    if (disabled) return;
    if (files.length !== 1) {
      setError("Choose one dataset at a time.");
      return;
    }
    const next = files[0];
    const ext = next.name.slice(next.name.lastIndexOf(".")).toLowerCase();
    if (!DATASET_ACCEPT.split(",").includes(ext)) {
      setError(
        "This file type is not supported here. Choose GeoTIFF, GeoJSON, PMTiles or GeoParquet.",
      );
      return;
    }
    if (!next.size) {
      setError("This file is empty. Choose a dataset with data.");
      return;
    }
    setError(null);
    onChange(next);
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
        label="Local dataset"
        hint="GeoTIFF, GeoJSON, PMTiles or GeoParquet. TIFFs are optimized automatically; your original stays available to download."
        required
      >
        <FileInput
          ref={input}
          disabled={disabled}
          accept={DATASET_ACCEPT}
          onChange={(event) => select(Array.from(event.target.files ?? []))}
        />
      </FormField>
      <p>Drop a file here, or choose one above.</p>
      {file ? (
        <div className="dataset-import__selection">
          <span>
            {file.name} · {formatDatasetBytes(file.size)}
          </span>
          <ActionButton
            type="button"
            variant="ghost"
            disabled={disabled}
            onClick={() => {
              onChange(null);
              if (input.current) input.current.value = "";
            }}
          >
            Remove file
          </ActionButton>
        </div>
      ) : null}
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
}: {
  filename: string;
  stage: ImportStage;
  uploaded?: number;
  total?: number;
  detail?: string;
}) {
  const labels = ["Copy file", "Prepare map", "Verify", "Ready"];
  const active = {
    uploading: 0,
    preparing: 1,
    verifying: 2,
    ready: 3,
    failed: 1,
  }[stage];
  return (
    <section
      className="dataset-import__progress"
      aria-label={`Import ${filename}`}
    >
      <strong>{filename}</strong>
      <ol aria-label="Import stages">
        {labels.map((label, index) => (
          <li key={label} aria-current={index === active ? "step" : undefined}>
            {index < active ? "✓ " : ""}
            {label}
          </li>
        ))}
      </ol>
      <ProgressPresentation
        stage={
          stage === "uploading"
            ? "downloading"
            : stage === "preparing"
              ? "converting"
              : stage === "failed"
                ? "waiting"
                : stage
        }
        title={
          stage === "uploading"
            ? "Copying file to your workspace"
            : stage === "preparing"
              ? "Preparing faster maps"
              : stage === "verifying"
                ? "Checking prepared data"
                : stage === "ready"
                  ? "Ready to use"
                  : "Preparation needs attention"
        }
        detail={detail}
      />
      {stage === "uploading" && total !== undefined ? (
        <div>
          <progress
            aria-label="File transfer"
            max={total || 1}
            value={uploaded ?? 0}
          />
          <p>
            {formatDatasetBytes(uploaded ?? 0)} of {formatDatasetBytes(total)}
            {uploaded === total ? " · Saving file…" : ""}
          </p>
        </div>
      ) : null}
    </section>
  );
}
