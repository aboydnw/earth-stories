import { useEffect, useRef, useState } from "react";
import type { DatasetImport, ProjectSource } from "@earth-stories/story-schema";
import { ActionButton, ConfirmDialog } from "@earth-stories/ui";
import { DatasetFilePicker, DatasetImportProgress } from "./DatasetImport";
import { WorkspaceImport } from "./WorkspaceImport";
import { WorkspaceRasterPreparation } from "./WorkspaceRasterPreparation";
import {
  uploadWorkspaceData,
  createUploadBatch,
  cancelUploadBatch,
  finishUploadBatch,
} from "./api";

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
  onCancelled,
  onActiveChange,
  cancelRequest = 0,
}: {
  onImported?: (result: Imported) => void;
  onPrepared: (
    source: ProjectSource,
    batchIndex: number,
  ) => void | Promise<void>;
  buttonLabel?: string;
  actionPlacement?: "inline" | "footer";
  onComplete?: () => void;
  onCancelled?: (removed: string[]) => void;
  onActiveChange?: (active: boolean) => void;
  cancelRequest?: number;
}) {
  const managed = !!onCancelled;
  const [active, setActive] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const stopping = useRef(false);
  const batch = useRef<Promise<{ id: string }> | null>(null);
  const batchId = useRef<string | undefined>(undefined);
  const seenCancelRequest = useRef(cancelRequest);
  useEffect(() => {
    if (seenCancelRequest.current === cancelRequest) return;
    seenCancelRequest.current = cancelRequest;
    if (active) setConfirmOpen(true);
  }, [cancelRequest, active]);
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [details, setDetails] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const callbacks = useRef({
    onImported,
    onPrepared,
    onComplete,
    onCancelled,
    onActiveChange,
  });
  callbacks.current = {
    onImported,
    onPrepared,
    onComplete,
    onCancelled,
    onActiveChange,
  };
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
    if (stopping.current || completing.current.has(row.id) || !mounted.current)
      return;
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
    if (stopping.current || controller.current) return;
    const row = rows.find((item) => item.status === "queued");
    if (!row) return;
    const request = new AbortController();
    controller.current = request;
    update(row.id, { status: "uploading", bytes: 0, error: undefined });
    void (async () => {
      try {
        const progress = (bytes: number) => {
          if (!request.signal.aborted) update(row.id, { bytes });
        };
        const result = managed
          ? await uploadWorkspaceData(
              row.file,
              progress,
              request.signal,
              batchId.current,
            )
          : await uploadWorkspaceData(row.file, progress, request.signal);
        if (!mounted.current || request.signal.aborted || stopping.current)
          return;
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
      stopping.current ||
      confirmOpen ||
      files.length ||
      !rows.length ||
      rows.some((row) => row.status !== "ready")
    )
      return;
    if (completedCount.current === rows.length) return;
    completedCount.current = rows.length;
    void (async () => {
      try {
        if (batchId.current) await finishUploadBatch(batchId.current);
        if (!stopping.current && mounted.current)
          callbacks.current.onComplete?.();
      } catch (cause) {
        if (!stopping.current && mounted.current)
          setCompletionError(
            cause instanceof Error
              ? cause.message
              : "Could not finish this upload.",
          );
      }
    })();
  }, [rows, files.length, confirmOpen]);

  async function addFiles() {
    if (!files.length || (managed && active)) return;
    if (managed) {
      setActive(true);
      callbacks.current.onActiveChange?.(true);
      batch.current = createUploadBatch();
      try {
        batchId.current = (await batch.current).id;
      } catch (cause) {
        if (!stopping.current) {
          setActive(false);
          callbacks.current.onActiveChange?.(false);
          setCompletionError(
            cause instanceof Error
              ? cause.message
              : "Could not start the upload.",
          );
        }
        return;
      }
      if (stopping.current || !mounted.current) return;
    }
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
  async function cancelBatch() {
    if (cancelling) return;
    stopping.current = true;
    setCancelling(true);
    setCancelError(null);
    controller.current?.abort();
    try {
      // Creation may still be in flight when cancellation is confirmed.
      const created = await batch.current?.catch(() => null);
      const result = created
        ? await cancelUploadBatch(created.id)
        : { removed: [] };
      callbacks.current.onCancelled?.(result.removed);
    } catch (cause) {
      setCancelError(
        cause instanceof Error
          ? cause.message
          : "Could not remove all files. Retry cancellation.",
      );
    } finally {
      if (mounted.current) setCancelling(false);
    }
  }
  const cancelButton = (
    <ActionButton
      type="button"
      variant="ghost"
      disabled={cancelling}
      onClick={() => setConfirmOpen(true)}
    >
      Cancel
    </ActionButton>
  );
  const addButton = (
    <ActionButton
      type="button"
      variant="solid"
      disabled={!files.length}
      onClick={() => void addFiles()}
    >
      {buttonLabel ?? (files.length > 1 ? "Add datasets" : "Add dataset")}
    </ActionButton>
  );
  return (
    <div className="dataset-upload-queue">
      {!managed || !active ? (
        <DatasetFilePicker files={files} onChange={setFiles} />
      ) : null}
      {actionPlacement === "inline"
        ? managed && active
          ? cancelButton
          : addButton
        : null}
      {rows.length ? (
        <p role="status">
          {rows.filter((row) => row.status === "ready").length} of {rows.length}{" "}
          datasets ready. Files are copied one at a time.
        </p>
      ) : null}
      {!managed &&
      rows.some(
        (row) => !["ready", "failed", "cancelled"].includes(row.status),
      ) ? (
        <p>
          Closing this panel stops remaining file copies. Already copied
          originals and preparation jobs remain in the Data library.
        </p>
      ) : null}
      {managed && active && !rows.length ? (
        <p role="status">Starting upload…</p>
      ) : null}
      {completionError ? (
        <>
          <p role="alert">{completionError}</p>
          {active && !stopping.current ? (
            <ActionButton
              type="button"
              variant="surface"
              onClick={() => {
                completedCount.current = 0;
                setCompletionError(null);
                setRows((current) => [...current]);
              }}
            >
              Finish upload
            </ActionButton>
          ) : null}
        </>
      ) : null}
      <ConfirmDialog
        open={confirmOpen}
        title="Cancel upload and remove files?"
        description="This stops upload and preparation and removes every dataset in this new batch, including files that are already ready. Your original files on this computer and existing datasets are not removed."
        confirmLabel="Cancel upload and remove files"
        cancelLabel={stopping.current ? "Back" : "Keep uploading"}
        loading={cancelling}
        error={cancelError}
        onConfirm={() => void cancelBatch()}
        onOpenChange={(open) => {
          setConfirmOpen(open);
        }}
      />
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
            {!managed &&
            (row.status === "queued" || row.status === "uploading") ? (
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
            {!stopping.current &&
            (row.status === "failed" || row.status === "cancelled") ? (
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
            {!managed &&
            !stopping.current &&
            (row.status === "configure" || row.status === "preparing") ? (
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
            {!stopping.current &&
            row.result?.kind === "dataset-import" &&
            row.status === "configure" &&
            (managed || details === row.id) ? (
              <WorkspaceImport
                item={row.result}
                completeAutomatically={!!onComplete}
                inline={managed}
                onCancelUpload={
                  managed ? () => setConfirmOpen(true) : undefined
                }
                onClose={() => setDetails(null)}
                onUpdated={(result) => {
                  update(row.id, { result });
                  callbacks.current.onImported?.(result);
                }}
                onPrepared={(source) => void complete(row, source, index)}
              />
            ) : null}
            {!stopping.current &&
            row.result &&
            row.result.kind !== "dataset-import" &&
            row.status === "preparing" ? (
              <WorkspaceRasterPreparation
                source={row.result}
                completeAutomatically={!!onComplete}
                inline={managed}
                onCancelUpload={
                  managed ? () => setConfirmOpen(true) : undefined
                }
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
        <div className="workspace-data-form__submit">
          {managed && active ? cancelButton : addButton}
        </div>
      ) : null}
    </div>
  );
}
