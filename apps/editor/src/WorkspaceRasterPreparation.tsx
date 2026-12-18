import { DatasetImportProgress } from "./DatasetImport";
import { useEffect, useRef, useState } from "react";
import { ActionButton, PanelShell } from "@earth-stories/ui";
import {
  projectSourceSchema,
  type ProjectSource,
} from "@earth-stories/story-schema";
import {
  actOnConversionJob,
  getConversionJob,
  startWorkspaceRasterPreparation,
  useOriginalWorkspaceRaster,
  type ConversionJobSnapshot,
} from "./api";
import { isMissingJobError } from "./httpErrors";
import { ProvisioningDialog } from "./ProvisioningDialog";

export function WorkspaceRasterPreparation({
  source,
  openRequest,
  onPrepared,
  onOpenChange,
  onStatus,
  completeAutomatically = false,
  inline = false,
  onCancelUpload,
}: {
  source: ProjectSource;
  openRequest: number;
  onPrepared(source: ProjectSource): void;
  onOpenChange?: (open: boolean) => void;
  onStatus?: (status: string) => void;
  completeAutomatically?: boolean;
  inline?: boolean;
  onCancelUpload?: () => void;
}) {
  const vector = source.kind === "pmtiles";
  const target = vector ? "PMTiles" : "COG";
  const [open, setOpen] = useState(false);
  const [job, setJob] = useState<ConversionJobSnapshot | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedSource, setCompletedSource] = useState<ProjectSource | null>(
    null,
  );
  const handled = useRef<string | null>(null);
  const onPreparedRef = useRef(onPrepared);
  onPreparedRef.current = onPrepared;
  const statusRef = useRef(onStatus);
  statusRef.current = onStatus;
  useEffect(() => {
    statusRef.current?.(
      error
        ? "Needs attention"
        : job?.status === "awaiting-approval"
          ? "Needs approval"
          : job?.status === "failed"
            ? "Preparation failed"
            : job?.status === "cancelled"
              ? "Preparation cancelled"
              : job?.status === "succeeded"
                ? "Ready"
                : job?.status === "running"
                  ? "Preparing"
                  : "Queued for preparation",
    );
  }, [job?.status, error]);
  function changeOpen(value: boolean) {
    setOpen(value);
    onOpenChange?.(value);
  }
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function action(kind?: "acknowledge" | "cancel" | "retry" | "check") {
    setPending(true);
    setError(null);
    try {
      const next =
        job && kind
          ? kind === "check"
            ? await getConversionJob(job.id)
            : await actOnConversionJob(job.id, kind)
          : await startWorkspaceRasterPreparation(source.id);
      if (mounted.current) setJob(next);
    } catch (cause) {
      if (mounted.current) {
        if (isMissingJobError(cause)) setJob(null);
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not prepare this raster.",
        );
      }
    } finally {
      if (mounted.current) setPending(false);
    }
  }

  async function useOriginal() {
    setPending(true);
    setError(null);
    try {
      const original = await useOriginalWorkspaceRaster(source.id);
      if (mounted.current) onPreparedRef.current(original);
    } catch (cause) {
      if (mounted.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not use the original.",
        );
    } finally {
      if (mounted.current) setPending(false);
    }
  }

  useEffect(() => {
    if (!job || error || pending) return;
    if (job.status === "succeeded" && handled.current !== job.id) {
      handled.current = job.id;
      try {
        const result = [...job.events]
          .reverse()
          .find((event) => event.type === "result");
        if (result?.type !== "result")
          throw new Error("The prepared copy was not returned.");
        setCompletedSource(projectSourceSchema.parse(result.output.source));
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not open the prepared copy.",
        );
      }
      return;
    }
    if (job.status !== "running" && job.status !== "queued") return;
    let active = true;
    const timer = setTimeout(() => {
      getConversionJob(job.id)
        .then((next) => {
          if (active) setJob(next);
        })
        .catch((cause) => {
          if (active) {
            if (isMissingJobError(cause)) setJob(null);
            setError(
              cause instanceof Error
                ? cause.message
                : "Could not check preparation progress.",
            );
          }
        });
    }, 750);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [job, error, pending]);

  useEffect(() => {
    if (completedSource && (!open || completeAutomatically))
      onPreparedRef.current(completedSource);
  }, [completedSource, open, completeAutomatically]);

  const requested = useRef(-1);
  useEffect(() => {
    if (requested.current === openRequest) return;
    requested.current = openRequest;
    setOpen(openRequest > 0);
    if (!job && !pending && !error) void action();
  }, [openRequest]);

  const disclosure = [...(job?.events ?? [])]
    .reverse()
    .find((event) => event.type === "provisioning-disclosure");
  const progress = [...(job?.events ?? [])]
    .reverse()
    .find((event) => event.type === "progress");
  const failure = [...(job?.events ?? [])]
    .reverse()
    .find((event) => event.type === "failure");
  const busy = job?.status === "running" || job?.status === "queued";
  const failed = job?.status === "failed" || job?.status === "cancelled";
  const content = (
    <>
      <DatasetImportProgress
        filename={source.label}
        vector={vector}
        stage={
          completedSource
            ? "ready"
            : failed
              ? "failed"
              : progress?.type === "progress" && progress.stage === "verifying"
                ? "verifying"
                : "preparing"
        }
        detail={
          completedSource
            ? `${target} validation passed. Your original file is preserved.`
            : failed
              ? vector
                ? "Your original ZIP is preserved. Check the archive and upload it again, or retry if conversion was interrupted."
                : "Your original is preserved. Retry preparation or use it without optimization."
              : inline
                ? "Your original file is unchanged. Cancel removes this entire upload batch."
                : "Your original is preserved. You can close this panel while preparation continues."
        }
      />
      {error || (failed && failure?.type === "failure") ? (
        <p role="alert">
          {error ??
            (failure?.type === "failure"
              ? failure.message
              : "Preparation failed.")}
        </p>
      ) : null}
      {job?.status === "awaiting-approval" &&
      disclosure?.type === "provisioning-disclosure" ? (
        <fieldset disabled={pending}>
          <ProvisioningDialog
            disclosure={disclosure}
            returnHint="Open this dataset in Data to review the installation."
            onAcknowledge={() => void action("acknowledge")}
            onCancel={onCancelUpload ?? (() => void action("cancel"))}
          />
        </fieldset>
      ) : null}
      {busy && !inline ? (
        <ActionButton
          variant="ghost"
          type="button"
          disabled={pending}
          onClick={() => void action("cancel")}
        >
          Cancel preparation
        </ActionButton>
      ) : null}
      {failed ? (
        <ActionButton
          variant="surface"
          type="button"
          disabled={pending}
          onClick={() => void action("retry")}
        >
          Retry preparation
        </ActionButton>
      ) : null}
      {error && !failed ? (
        <ActionButton
          variant="surface"
          type="button"
          disabled={pending}
          onClick={() => void action(job ? "check" : undefined)}
        >
          {job ? "Check preparation" : "Retry preparation"}
        </ActionButton>
      ) : null}
      {!vector &&
      (failed || (error && !busy && job?.status !== "awaiting-approval")) ? (
        <>
          <p>
            You can use the original TIFF without optimization. Large files may
            load slowly; unsupported files may still fail to display.
          </p>
          <ActionButton
            variant="surface"
            type="button"
            disabled={pending}
            onClick={() => void useOriginal()}
          >
            Use original as-is
          </ActionButton>
        </>
      ) : null}
      {job?.status === "cancelled" && !failure ? (
        <p>Preparation cancelled. Your original is unchanged.</p>
      ) : null}
    </>
  );
  return inline ? (
    content
  ) : (
    <PanelShell
      open={open}
      onOpenChange={changeOpen}
      title={completedSource ? `${target} ready` : `Convert to ${target}`}
      footer={
        completedSource ? (
          <ActionButton
            type="button"
            variant="solid"
            onClick={() => changeOpen(false)}
          >
            Open map
          </ActionButton>
        ) : null
      }
    >
      {content}
    </PanelShell>
  );
}
