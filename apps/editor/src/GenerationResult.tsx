import { useState, useEffect, type ReactNode } from "react";
import { ArtworkVisualReview } from "./ArtworkVisualReview";
import type { GenerationJob } from "@earth-stories/story-schema";
import { ActionButton, StatusNotice } from "@earth-stories/ui";
export function GenerationResult({
  job,
  accepting,
  onAccept,
  onEditInstructions,
  onDiscard,
  discarding = false,
  artworkReview,
  reviewPending = false,
  reviewError = "",
}: {
  job: GenerationJob;
  accepting: boolean;
  onAccept: (acknowledgeVisualFindings?: boolean) => void;
  onEditInstructions: () => void;
  onDiscard?: () => void;
  discarding?: boolean;
  artworkReview?: ReactNode;
  reviewPending?: boolean;
  reviewError?: string;
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  useEffect(() => setAcknowledged(false), [job.candidate?.digest]);
  const needsAcknowledgement =
    !!job.workflow &&
    (job.workflow.reviewStatus !== "complete" ||
      job.workflow.reviewedDigest !== job.candidate?.digest ||
      job.workflow.findings.some((f) => f.severity === "high"));
  const candidate = job.candidate;
  if (!candidate) return <p role="status">Your story is being prepared.</p>;
  const edits = job.artworkChanges ? [] : (job.plan?.textEdits ?? []);
  const supportingEdits = job.artworkChanges
    ? job.artworkChanges.groups
        .filter((g) => job.artworkChanges!.selectedIds.includes(g.id))
        .flatMap((g) => g.textEdits)
    : edits;
  const additions = job.plan?.chapters ?? [];
  const scenes = job.plan?.visualSequences ?? [];
  const previewHref = job.enhancement
    ? `/stories/${encodeURIComponent(job.enhancement.projectId)}/enhance/${encodeURIComponent(job.id)}/preview`
    : `/create/${encodeURIComponent(job.id)}/preview`;
  return (
    <section className="generation-result" aria-label="Generated story">
      {job.workflow ? <ArtworkVisualReview job={job} /> : null}
      {needsAcknowledgement ? (
        <label>
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
          />
          I have inspected the artwork and understand the unresolved review
          notes.
        </label>
      ) : null}
      <div
        className="story-creation__actions"
        role="group"
        aria-label="Review story"
      >
        <a
          className="generation-preview-link"
          href={previewHref}
          target="_blank"
          rel="noreferrer"
        >
          Preview story ↗
        </a>
        <ActionButton
          type="button"
          variant="solid"
          disabled={
            job.stage !== "ready" ||
            (needsAcknowledgement && !acknowledged) ||
            accepting ||
            discarding ||
            reviewPending ||
            Boolean(reviewError) ||
            Boolean(
              job.artworkChanges && !job.artworkChanges.selectedIds.length,
            )
          }
          onClick={() => onAccept(needsAcknowledgement && acknowledged)}
        >
          {accepting
            ? job.enhancement
              ? "Applying enhancements…"
              : "Creating your story…"
            : needsAcknowledgement
              ? "Apply with these review notes"
              : job.enhancement
                ? "Apply to story"
                : "Create this story"}
        </ActionButton>
        <ActionButton
          type="button"
          variant="surface"
          disabled={accepting || discarding}
          onClick={onEditInstructions}
        >
          Edit instructions
        </ActionButton>
        {onDiscard ? (
          <ActionButton
            type="button"
            tone="danger"
            variant="ghost"
            disabled={accepting || discarding}
            onClick={onDiscard}
          >
            {job.stage === "accepted"
              ? "Remove generation record"
              : job.enhancement
                ? "Discard changes"
                : "Discard result"}
          </ActionButton>
        ) : null}
      </div>
      {onDiscard ? (
        <p className="generation-discard-note">
          {job.stage === "accepted"
            ? "Removes this saved generation record. Applied changes stay in your story."
            : "Discards this generated version; your story stays unchanged."}
        </p>
      ) : null}
      {reviewError ? (
        <StatusNotice tone="danger">
          Preview unavailable: {reviewError}
        </StatusNotice>
      ) : null}
      {job.artworkChanges && !job.artworkChanges.selectedIds.length ? (
        <StatusNotice>Choose at least one change to apply.</StatusNotice>
      ) : null}
      {artworkReview}
      <div>
        <h2>{candidate.project.metadata.title}</h2>
        <p>{candidate.project.metadata.description}</p>
        <p>
          {job.artworkChanges ? (
            `${job.artworkChanges.selectedIds.length} selected artwork changes`
          ) : (
            <>
              {scenes.length} visual {scenes.length === 1 ? "scene" : "scenes"}{" "}
              · {additions.length} new{" "}
              {additions.length === 1 ? "chapter" : "chapters"}
              {job.plan?.visualAccents?.length
                ? ` · ${job.plan.visualAccents.length} companion ${job.plan.visualAccents.length === 1 ? "artwork" : "artworks"}`
                : ""}
            </>
          )}
          {job.enhancement
            ? ` · ${supportingEdits.length ? `${supportingEdits.length} supporting text ${supportingEdits.length === 1 ? "change" : "changes"}` : "Original text unchanged"}`
            : ""}
        </p>
        <p>
          {job.enhancement
            ? "Apply updates this story. If its content changed during generation, generate again before applying."
            : "Create saves an editable local story."}{" "}
          You decide when to publish.
        </p>
      </div>
      {candidate.warnings.length ? (
        <StatusNotice tone="warning" title="Review notes">
          <p>
            {candidate.warnings.length} source or review{" "}
            {candidate.warnings.length === 1 ? "note" : "notes"}. Check Sources
            used and unavailable below before applying.
          </p>
        </StatusNotice>
      ) : null}
      <details>
        <summary>Your instructions</summary>
        <p className="generation-instructions">
          {[job.brief.narrative, job.brief.visualDirection]
            .filter(Boolean)
            .join("\n\n")}
        </p>
      </details>
      <details>
        <summary>What AI changed</summary>
        <p>
          {job.stage === "accepted"
            ? "This summarizes the generated version that was saved to your story."
            : "This summarizes the generated version shown in Preview story. Nothing is saved to your story until you apply it."}
        </p>
        {scenes.map((sequence) => (
          <section key={sequence.id}>
            <h3>{sequence.alt}</h3>
            <p>
              {sequence.steps
                .map(
                  (s) =>
                    candidate.project.chapters.find((c) => c.id === s.chapterId)
                      ?.title ?? s.chapterId,
                )
                .join(" → ")}
            </p>
            <p>{sequence.caption}</p>
          </section>
        ))}
        {(job.plan?.visualAccents ?? []).map((accent) => (
          <section key={accent.id}>
            <h3>
              Companion artwork ·{" "}
              {candidate.project.chapters.find((c) => c.id === accent.chapterId)
                ?.title ?? accent.chapterId}
            </h3>
            <p>{accent.alt}</p>
          </section>
        ))}
        {additions.length ? (
          <>
            <h3>New chapters</h3>
            <ul>
              {additions.map((c) => (
                <li key={c.id}>
                  {c.title}
                  {job.enhancement
                    ? ` — ${c.afterChapterId ? `after ${candidate.project.chapters.find((x) => x.id === c.afterChapterId)?.title ?? c.afterChapterId}` : "before the first chapter"}`
                    : ""}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {!job.enhancement &&
        Object.keys(candidate.project.publication.palette ?? {}).length ? (
          <div className="generation-palette">
            {Object.entries(candidate.project.publication.palette ?? {}).map(
              ([role, color]) => (
                <div key={role}>
                  <span style={{ backgroundColor: color }} aria-hidden="true" />
                  <strong>{role}</strong>
                  <small>{color}</small>
                </div>
              ),
            )}
          </div>
        ) : null}
        <h3>Chapters in the preview</h3>
        <ol>
          {candidate.project.chapters.map((c) => (
            <li key={c.id}>{c.title}</li>
          ))}
        </ol>
        {candidate.assets.length ? (
          <div className="generation-artwork">
            {candidate.assets.map((a) => (
              <img
                key={a.id}
                src={`/api/generation/jobs/${encodeURIComponent(job.id)}/${a.path}`}
                alt={
                  a.origin === "supplied"
                    ? (a.name ?? "Supplied illustration")
                    : `Generated illustration ${a.id}`
                }
              />
            ))}
          </div>
        ) : null}
      </details>
      {edits.length ? (
        <details open data-text-changes>
          <summary>Original text changes ({edits.length})</summary>
          {edits.map((edit) => (
            <section key={edit.chapterId}>
              <h3>
                {
                  candidate.project.chapters.find(
                    (c) => c.id === edit.chapterId,
                  )?.title
                }
              </h3>
              <p>Before: {edit.before}</p>
              <p>After: {edit.after}</p>
              <p>Reason: {edit.reason}</p>
            </section>
          ))}
        </details>
      ) : null}
      {candidate.warnings.length || job.referenceMetadata?.length ? (
        <details>
          <summary>Sources used and unavailable</summary>
          {job.referenceMetadata?.length ? (
            <>
              <h3>Supplied references</h3>
              <ul>
                {job.referenceMetadata.map((reference, index) => (
                  <li key={index}>
                    {reference.name} · {reference.classification}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <ul>
            {candidate.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
