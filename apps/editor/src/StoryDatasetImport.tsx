import { useEffect, useRef, useState } from "react";
import type { DatasetImport, ProjectSource } from "@earth-stories/story-schema";
import { ActionButton } from "@earth-stories/ui";
import { DatasetFilePicker, DatasetImportProgress } from "./DatasetImport";
import { WorkspaceImport } from "./WorkspaceImport";
import { WorkspaceRasterPreparation } from "./WorkspaceRasterPreparation";
import { uploadWorkspaceData } from "./api";

/** Story maps use the same library originals, preparation jobs and configuration. */
export function StoryDatasetImport({
  onPrepared,
}: {
  onPrepared(source: ProjectSource): void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [bytes, setBytes] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [raw, setRaw] = useState<DatasetImport | null>(null);
  const [preparing, setPreparing] = useState<ProjectSource | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  function complete(source: ProjectSource) {
    setRaw(null);
    setPreparing(null);
    try {
      if (source.kind === "csv" || source.kind === "image")
        throw Error(
          "This dataset is in your library, but cannot be used as a map layer. For CSV/TSV, prepare coordinates or WKT geometry instead of a table-only copy.",
        );
      onPrepared(source);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not add the prepared dataset.",
      );
    }
  }
  async function upload() {
    if (!file || uploading) return;
    const request = new AbortController();
    controller.current = request;
    setUploading(true);
    setBytes(0);
    setError(null);
    try {
      const result = await uploadWorkspaceData(file, setBytes, request.signal);
      if (request.signal.aborted) return;
      if (result.kind === "dataset-import") setRaw(result);
      else if (result.kind === "cog" || /\.zip$/i.test(file.name))
        setPreparing(result);
      else complete(result);
    } catch (cause) {
      if (!request.signal.aborted)
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not upload this dataset.",
        );
    } finally {
      if (controller.current === request) {
        controller.current = null;
        setUploading(false);
      }
    }
  }
  return (
    <>
      <DatasetFilePicker
        file={file}
        onChange={setFile}
        disabled={uploading || !!raw || !!preparing}
      />
      {error && <p role="alert">{error}</p>}
      {uploading && file ? (
        <DatasetImportProgress
          filename={file.name}
          stage="uploading"
          uploaded={bytes}
          total={file.size}
        />
      ) : null}
      {uploading ? (
        <ActionButton
          type="button"
          variant="ghost"
          onClick={() => controller.current?.abort()}
        >
          Cancel upload
        </ActionButton>
      ) : !raw && !preparing ? (
        <ActionButton
          type="button"
          variant="surface"
          disabled={!file}
          onClick={() => void upload()}
        >
          Add dataset
        </ActionButton>
      ) : null}
      {raw ? (
        <WorkspaceImport
          key={raw.id}
          item={raw}
          onUpdated={setRaw}
          onClose={() => setRaw(null)}
          onPrepared={complete}
        />
      ) : null}
      {preparing ? (
        <WorkspaceRasterPreparation
          key={preparing.id}
          source={preparing}
          openRequest={1}
          onPrepared={complete}
        />
      ) : null}
    </>
  );
}
