import { useEffect, useRef, useState } from "react";
import type { DatasetImport, ProjectSource } from "@earth-stories/story-schema";
import { ActionButton } from "@earth-stories/ui";
import { DatasetFilePicker, DatasetImportProgress } from "./DatasetImport";
import { WorkspaceImport } from "./WorkspaceImport";
import { WorkspaceRasterPreparation } from "./WorkspaceRasterPreparation";
import { uploadWorkspaceData } from "./api";

type Imported = DatasetImport | ProjectSource;
type Row = {
  id: string;
  file: File;
  status:
    | "queued"
    | "uploading"
    | "failed"
    | "cancelled"
    | "configure"
    | "preparing"
    | "attaching"
    | "ready";
  bytes: number;
  result?: Imported;
  prepared?: ProjectSource;
  error?: string;
  preparationStatus?: string;
};

export function DatasetUploadQueue({
  onImported,
  onPrepared,
  buttonLabel,
  actionPlacement = "inline",
  onComplete,
}: {
  onImported?: (result: Imported) => void;
  onPrepared: (
    source: ProjectSource,
    batchIndex: number,
  ) => void | Promise<void>;
  buttonLabel?: string;
  actionPlacement?: "inline" | "footer";
  onComplete?: () => void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [details, setDetails] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const callbacks = useRef({ onImported, onPrepared, onComplete });
  callbacks.current = { onImported, onPrepared, onComplete };
  const completing = useRef(new Set<string>());
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controller.current?.abort();
    };
  }, []);
  function update(id: string, patch: Partial<Row>) {
    if (mounted.current)
      setRows((current) =>
        current.map((row) => (row.id === id ? { ...row, ...patch } : row)),
      );
  }
  async function complete(row: Row, source: ProjectSource, index: number) {
    if (completing.current.has(row.id) || !mounted.current) return;
    completing.current.add(row.id);
    update(row.id, { status: "attaching", prepared: source, error: undefined });
    try {
      await callbacks.current.onPrepared(source, index);
      update(row.id, { status: "ready" });
      setDetails((current) => (current === row.id ? null : current));
    } catch (cause) {
      update(row.id, {
        status: "failed",
        error:
          cause instanceof Error
            ? cause.message
            : "Could not add this dataset.",
      });
    } finally {
      completing.current.delete(row.id);
    }
  }
  useEffect(() => {
    if (controller.current) return;
    const row = rows.find((item) => item.status === "queued");
    if (!row) return;
    const request = new AbortController();
    controller.current = request;
    update(row.id, { status: "uploading", bytes: 0, error: undefined });
    void (async () => {
      try {
        const result = await uploadWorkspaceData(
          row.file,
          (bytes) => {
            if (!request.signal.aborted) update(row.id, { bytes });
          },
          request.signal,
        );
        if (!mounted.current || request.signal.aborted) return;
        callbacks.current.onImported?.(result);
        const status =
          result.kind === "dataset-import"
            ? "configure"
            : result.kind === "cog" || /\.zip$/i.test(row.file.name)
              ? "preparing"
              : "attaching";
        update(row.id, { result, status });
        if (status === "attaching")
          await complete(row, result as ProjectSource, rows.indexOf(row));
        else if (rows.length === 1) setDetails(row.id);
      } catch (cause) {
        update(row.id, {
          status: request.signal.aborted ? "cancelled" : "failed",
          error: request.signal.aborted
            ? undefined
            : cause instanceof Error
              ? cause.message
              : "Could not copy this file.",
        });
      } finally {
        if (controller.current === request) controller.current = null;
        // Trigger the next queued copy even when this request was cancelled.
        if (mounted.current) setRows((current) => [...current]);
      }
    })();
  }, [rows]);

  const completedCount = useRef(0);
  useEffect(() => {
    if (
      files.length ||
      !rows.length ||
      rows.some((row) => row.status !== "ready")
    )
      return;
    if (completedCount.current === rows.length) return;
    completedCount.current = rows.length;
    callbacks.current.onComplete?.();
  }, [rows, files.length]);

  function addFiles() {
    setRows((current) => [
      ...current,
      ...files.map((file): Row => ({
        id: crypto.randomUUID(),
        file,
        status: "queued",
        bytes: 0,
      })),
    ]);
    setFiles([]);
  }
  const addButton = (
    <ActionButton
      type="button"
      variant="solid"
      disabled={!files.length}
      onClick={addFiles}
    >
      {buttonLabel ?? (files.length > 1 ? "Add datasets" : "Add dataset")}
    </ActionButton>
  );
  return (
    <div className="dataset-upload-queue">
      <DatasetFilePicker files={files} onChange={setFiles} />
      {actionPlacement === "inline" ? addButton : null}
      {rows.length ? (
        <p role="status">
          {rows.filter((row) => row.status === "ready").length} of {rows.length}{" "}
          datasets ready. Files are copied one at a time.
        </p>
      ) : null}
      {rows.some(
        (row) => !["ready", "failed", "cancelled"].includes(row.status),
      ) ? (
        <p>
          Closing this panel stops remaining file copies. Already copied
          originals and preparation jobs remain in the Data library.
        </p>
      ) : null}
      <ul className="dataset-upload-queue__rows" aria-label="Dataset uploads">
        {rows.map((row, index) => (
          <li key={row.id}>
            <strong>{row.file.name}</strong>
            <span>
              {row.status === "configure"
                ? "Needs configuration"
                : row.status === "preparing"
                  ? (row.preparationStatus ?? "Queued for preparation")
                  : row.status === "attaching"
                    ? "Adding dataset"
                    : row.status.charAt(0).toUpperCase() + row.status.slice(1)}
            </span>
            {row.status === "uploading" ? (
              <DatasetImportProgress
                filename={row.file.name}
                raster={/\.tiff?$/i.test(row.file.name)}
                vector={/\.zip$/i.test(row.file.name)}
                stage="uploading"
                uploaded={row.bytes}
                total={row.file.size}
              />
            ) : null}
            {row.error ? (
              <p role="alert">
                {row.file.name}: {row.error}
              </p>
            ) : null}
            {row.status === "queued" || row.status === "uploading" ? (
              <ActionButton
                type="button"
                variant="ghost"
                aria-label={`Cancel ${row.file.name}`}
                onClick={() => {
                  if (row.status === "uploading") controller.current?.abort();
                  update(row.id, { status: "cancelled" });
                }}
              >
                Cancel
              </ActionButton>
            ) : null}
            {row.status === "failed" || row.status === "cancelled" ? (
              <ActionButton
                type="button"
                variant="surface"
                aria-label={`Retry ${row.file.name}`}
                onClick={() =>
                  row.prepared
                    ? void complete(row, row.prepared, index)
                    : update(row.id, { status: "queued", error: undefined })
                }
              >
                Retry
              </ActionButton>
            ) : null}
            {row.status === "configure" || row.status === "preparing" ? (
              <ActionButton
                type="button"
                variant="surface"
                onClick={() => setDetails(row.id)}
              >
                {row.status === "configure"
                  ? `Configure ${row.file.name}`
                  : `Preparation details for ${row.file.name}`}
              </ActionButton>
            ) : null}
            {row.result?.kind === "dataset-import" &&
            row.status === "configure" &&
            details === row.id ? (
              <WorkspaceImport
                item={row.result}
                completeAutomatically={!!onComplete}
                onClose={() => setDetails(null)}
                onUpdated={(result) => {
                  update(row.id, { result });
                  callbacks.current.onImported?.(result);
                }}
                onPrepared={(source) => void complete(row, source, index)}
              />
            ) : null}
            {row.result &&
            row.result.kind !== "dataset-import" &&
            row.status === "preparing" ? (
              <WorkspaceRasterPreparation
                source={row.result}
                completeAutomatically={!!onComplete}
                openRequest={details === row.id ? 1 : 0}
                onOpenChange={(open) => {
                  if (!open)
                    setDetails((current) =>
                      current === row.id ? null : current,
                    );
                }}
                onStatus={(status) =>
                  setRows((current) =>
                    current.map((item) =>
                      item.id === row.id && item.preparationStatus !== status
                        ? { ...item, preparationStatus: status }
                        : item,
                    ),
                  )
                }
                onPrepared={(source) => void complete(row, source, index)}
              />
            ) : null}
          </li>
        ))}
      </ul>
      {actionPlacement === "footer" ? (
        <div className="workspace-data-form__submit">{addButton}</div>
      ) : null}
    </div>
  );
}
