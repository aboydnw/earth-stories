import { useState } from "react";
import type {
  GenerationJob,
  WorkflowSummary,
  WorkflowPhase,
} from "@earth-stories/story-schema";
const labels: Record<WorkflowPhase, string> = {
  inspecting: "Reading story and artwork",
  directing: "Planning artwork",
  building: "Building artwork",
  rendering: "Preparing previews",
  reviewing: "Checking previews",
  revising: "Refining artwork",
  assembling: "Preparing your changes",
  complete: "Artwork ready for review",
};
export function workflowPhaseLabel(workflow: WorkflowSummary) {
  return `${labels[workflow.phase]}${workflow.sceneCount ? ` · ${workflow.scenesComplete} of ${workflow.sceneCount} scenes built` : ""}`;
}
function ReviewImage({ src, label }: { src: string; label: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <p role="status">
      {label} could not be loaded. Reload the review to try again.
    </p>
  ) : (
    <img
      src={src}
      alt={label}
      onError={() => setFailed(true)}
      style={{ maxWidth: "100%", height: "auto" }}
      loading="lazy"
    />
  );
}
export function ArtworkVisualReview({ job }: { job: GenerationJob }) {
  const w = job.workflow;
  if (!w) return null;
  const matching = w.reviewedDigest === job.candidate?.digest;
  return (
    <section aria-label="Visual review">
      <h3>
        {w.reviewStatus === "complete" && matching
          ? "Visual review completed"
          : "Visual review incomplete"}
      </h3>
      <p>
        Model review is guidance for your inspection; it does not verify facts
        or guarantee artistic quality.
      </p>
      {w.notes.map((n, i) => (
        <p key={i}>{n}</p>
      ))}
      {w.findings.length ? (
        <ul>
          {w.findings.map((f, i) => (
            <li key={`${f.id}-${i}`}>
              <strong>
                {f.severity === "high" ? "Unresolved: " : ""}
                {f.category}
              </strong>{" "}
              · {f.observation} {f.correction}
            </li>
          ))}
        </ul>
      ) : null}
      {matching ? (
        <details>
          <summary>Rendered review previews</summary>
          {w.previews?.map((f) => (
            <ReviewImage
              key={f.id}
              src={`/api/generation/jobs/${encodeURIComponent(job.id)}/${f.path}`}
              label={`${f.view} ${f.mode} · ${f.target.kind} ${f.target.id}`}
            />
          ))}
        </details>
      ) : null}
      <details>
        <summary>Generation usage</summary>
        <p>
          {w.calls} model requests across this job. {w.unknownUsage} requests
          have unknown usage.
        </p>
        <ul>
          {Object.entries(w.usage).map(([k, v]) => (
            <li key={k}>
              {k.replaceAll("_", " ")}: {v}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
