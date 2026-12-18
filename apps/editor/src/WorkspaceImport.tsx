import { useEffect, useRef, useState } from "react";
import { ActionButton, PanelShell, TaskProgress } from "@earth-stories/ui";
import {
  datasetImportSchema,
  projectSourceSchema,
  type DatasetImport,
  type ProjectSource,
  type DatasetImportOptions,
} from "@earth-stories/story-schema";
import {
  getConversionJob,
  startWorkspaceImport,
  actOnConversionJob,
  type ConversionJobSnapshot,
} from "./api";
import { DatasetConfiguration } from "./DatasetConfiguration";
import { ProvisioningDialog } from "./ProvisioningDialog";

export function WorkspaceImport({
  item,
  onClose,
  onPrepared,
  onUpdated,
  completeAutomatically = false,
  inline = false,
  onCancelUpload,
}: {
  item: DatasetImport;
  onClose(): void;
  onPrepared(source: ProjectSource): void;
  onUpdated(item: DatasetImport): void;
  completeAutomatically?: boolean;
  inline?: boolean;
  onCancelUpload?: () => void;
}) {
  const [completed, setCompleted] = useState<ProjectSource | null>(null);
  const onPreparedRef = useRef(onPrepared);
  onPreparedRef.current = onPrepared;
  useEffect(() => {
    if (completeAutomatically && completed) onPreparedRef.current(completed);
  }, [completeAutomatically, completed]);
  const [current, setCurrent] = useState(item);
  const [job, setJob] = useState<ConversionJobSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const handled = useRef<string | null>(null);
  async function start(
    operation: "inspect" | "prepare",
    options?: DatasetImportOptions,
  ) {
    setPending(true);
    setError(null);
    try {
      setJob(await startWorkspaceImport(item.id, operation, options));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start preparation");
    } finally {
      setPending(false);
    }
  }
  useEffect(() => {
    if (!item.inspection) void start("inspect");
  }, [item.id]);
  useEffect(() => {
    if (!job) return;
    if (job.status === "succeeded" && handled.current !== job.id) {
      handled.current = job.id;
      const result = [...job.events].reverse().find((e) => e.type === "result");
      if (result?.type === "result") {
        try {
          if (result.output.source) {
            setCompleted(projectSourceSchema.parse(result.output.source));
            return;
          }
          const next = datasetImportSchema.parse(result.output.import);
          setCurrent(next);
          onUpdated(next);
        } catch (e) {
          setError(e instanceof Error ? e.message : "Invalid prepared result");
        }
      }
      return;
    }
    if (!["running", "queued"].includes(job.status)) return;
    let active = true;
    const timer = setInterval(() => {
      getConversionJob(job.id)
        .then((next) => {
          if (active) {
            setError(null);
            setJob(next);
          }
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    }, 750);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [job]);
  const active =
    pending ||
    (!!job && ["queued", "running", "awaiting-approval"].includes(job.status));
  const failure = [...(job?.events ?? [])]
    .reverse()
    .find((e) => e.type === "failure");
  const progress = [...(job?.events ?? [])]
    .reverse()
    .find((e) => e.type === "progress");
  const verifying =
    progress?.type === "progress" && progress.stage === "verifying";
  const preparing =
    progress?.type === "progress" &&
    ["preparing", "converting", "verifying"].includes(progress.stage);
  const disclosure = [...(job?.events ?? [])]
    .reverse()
    .find((e) => e.type === "provisioning-disclosure");
  async function action(kind: "cancel" | "retry" | "acknowledge") {
    if (!job) return;
    setError(null);
    try {
      setJob(await actOnConversionJob(job.id, kind));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update preparation");
    }
  }
  const content = (
    <>
      {error || failure?.type === "failure" ? (
        <p role="alert">
          {error ?? (failure?.type === "failure" ? failure.message : "")}
        </p>
      ) : null}
      {active || completed ? (
        <TaskProgress
          title={item.label}
          label="Dataset preparation progress"
          steps={[
            { id: "original", label: "Preserve original", state: "complete" },
            {
              id: "inspect",
              label: "Inspect and configure",
              state:
                current.inspection || preparing || completed
                  ? "complete"
                  : "active",
            },
            {
              id: "prepare",
              label: "Prepare map copy",
              state:
                completed || verifying
                  ? "complete"
                  : current.inspection || preparing
                    ? "active"
                    : "waiting",
              detail:
                progress?.type === "progress" ? progress.message : undefined,
            },
            {
              id: "ready",
              label: "Validate and make ready",
              state: completed ? "complete" : verifying ? "active" : "waiting",
            },
          ]}
        />
      ) : null}
      {job?.status === "awaiting-approval" &&
      disclosure?.type === "provisioning-disclosure" ? (
        <ProvisioningDialog
          disclosure={disclosure}
          onAcknowledge={() => void action("acknowledge")}
          onCancel={onCancelUpload ?? (() => void action("cancel"))}
        />
      ) : null}
      {completed ? (
        <>
          <p role="status">
            Preparation and validation passed. Your original is unchanged.
          </p>
          <ActionButton
            type="button"
            variant="solid"
            onClick={() => onPrepared(completed)}
          >
            Done
          </ActionButton>
        </>
      ) : active ? (
        inline ? null : (
          <ActionButton
            type="button"
            variant="ghost"
            disabled={!job}
            onClick={() => void action("cancel")}
          >
            Cancel preparation
          </ActionButton>
        )
      ) : current.inspection ? (
        <DatasetConfiguration
          key={current.id}
          item={current}
          onPrepare={(options) => void start("prepare", options)}
        />
      ) : (
        <ActionButton
          type="button"
          variant="surface"
          onClick={() => void start("inspect")}
        >
          Inspect again
        </ActionButton>
      )}
    </>
  );
  return inline ? (
    content
  ) : (
    <PanelShell
      open
      title={completed ? `${item.label} is ready` : `Prepare ${item.label}`}
      onOpenChange={(open) => {
        if (!open) {
          if (completed) onPrepared(completed);
          else onClose();
        }
      }}
    >
      <p>Your original is preserved. Preparation runs locally.</p>
      <a
        href={`/api/data-library/${encodeURIComponent(item.id)}/original`}
        download
      >
        Download original
      </a>
      {content}
    </PanelShell>
  );
}
