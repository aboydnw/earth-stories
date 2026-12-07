import { hasDesignChange } from "@earth-stories/story-schema";
import { useMemo } from "react";
import {
  artworkTargetKey,
  placementWriteTarget,
  projectSourceSchema,
  resolveArtworkScene,
  type ArtworkTarget,
  type GenerationJob,
  type StoryProject,
} from "@earth-stories/story-schema";
import { StatusNotice } from "@earth-stories/ui";
import { ArtworkThumbnail } from "./ArtworkThumbnail";
export function ArtworkChangeReview({
  job,
  source,
  pending,
  onSelect,
  error,
}: {
  job: GenerationJob;
  source: StoryProject | null;
  pending: boolean;
  onSelect: (ids: string[]) => void;
  error?: string;
}) {
  const project = useMemo(() => {
    if (!source) return null;
    const scenes = new Map(source.artworkScenes.map((s) => [s.id, s]));
    for (const group of job.artworkChanges?.groups ?? [])
      for (const scene of group.scenes) scenes.set(scene.id, scene);
    return {
      ...source,
      artworkScenes: [...scenes.values()],
      sources: [
        ...source.sources,
        ...job.assets
          .filter((a) => !source.sources.some((s) => s.id === a.id))
          .map((a) =>
            projectSourceSchema.parse({
              id: a.id,
              kind: "image",
              path: a.path,
              label: a.name ?? "Supplied artwork",
              delivery: "included",
              sizeBytes: a.sizeBytes,
            }),
          ),
      ],
    };
  }, [source, job.artworkChanges, job.assets]);
  const hrefs = useMemo(
    () =>
      Object.fromEntries(
        job.assets.map((a) => [
          a.id,
          `/api/generation/jobs/${encodeURIComponent(job.id)}/${a.path}`,
        ]),
      ),
    [job.id, job.assets],
  );
  if (!job.artworkChanges) return null;
  if (!source || !project)
    return (
      <StatusNotice>
        {error ?? "Loading the original artwork for comparison…"}
      </StatusNotice>
    );
  const changes = job.artworkChanges;
  return (
    <section aria-label="Artwork changes" className="artwork-change-review">
      <h2>Choose artwork changes</h2>
      <p>
        Each choice keeps its artwork and supporting text together. Unchecked
        changes will not be applied.
      </p>
      {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
      {(job.artworkSummaries ?? []).map((summary) => {
        const group = changes.groups.find((g) => g.id === summary.id)!;
        const included = changes.selectedIds.includes(group.id);
        const targetScene = (target: ArtworkTarget, after: boolean) => {
          if (after) {
            if (target.kind === "section")
              return (
                group.presentation?.sections.find((s) => s.id === target.id)
                  ?.sceneId ?? null
              );
            const write = group.placements.find(
              (p) =>
                artworkTargetKey(placementWriteTarget(p)) ===
                artworkTargetKey(target),
            );
            if (write)
              return write.kind === "chapter"
                ? write.sceneId
                : write.kind === "sequence"
                  ? write.sequence.sceneId
                  : write.accent.sceneId;
            const inserted = group.insertedChapters.find(
              (c) => target.kind === "chapter" && c.chapter.id === target.id,
            );
            if (inserted) return inserted.chapter.sceneId;
          }
          try {
            return resolveArtworkScene(source, target).id;
          } catch {
            return null;
          }
        };
        const previewHref = `/stories/${encodeURIComponent(job.enhancement!.projectId)}/enhance/${encodeURIComponent(job.id)}/preview#${encodeURIComponent(summary.chapterIds[0] ?? "")}`;
        return (
          <article key={group.id} className="artwork-change-card">
            <label>
              <input
                type="checkbox"
                checked={included}
                disabled={pending || job.stage !== "ready"}
                onChange={() =>
                  onSelect(
                    included
                      ? changes.selectedIds.filter((id) => id !== group.id)
                      : [...changes.selectedIds, group.id],
                  )
                }
              />
              <strong>
                {summary.kind === "replaced"
                  ? "Replace artwork"
                  : summary.kind === "modified"
                    ? "Update artwork"
                    : "Add artwork"}{" "}
                ·{" "}
                {summary.chapterIds
                  .map(
                    (id) =>
                      source.chapters.find((c) => c.id === id)?.title ?? id,
                  )
                  .join(", ")}
              </strong>
            </label>
            <p>{summary.reason}</p>
            {group.presentation ? (
              <section aria-label="Presentation changes">
                <h3>Story presentation</h3>
                {hasDesignChange(group.presentation) ? (
                  <p>
                    Whole-story appearance:{" "}
                    {group.presentation.design
                      ? `${group.presentation.design.font} type, ${group.presentation.design.density} spacing, ${group.presentation.design.surface} background, ${group.presentation.design.panel} text panels. Colors: ${
                          Object.entries(
                            group.presentation.design.palette ?? {},
                          )
                            .map(([k, v]) => `${k} ${v}`)
                            .join(", ") || "current palette"
                        }.`
                      : "Restore theme defaults."}
                  </p>
                ) : null}
                {group.presentation.sections.map((s) => (
                  <p key={s.id}>
                    {s.name}: {s.layout} layout across {s.steps.length} reading
                    steps; {s.mobileLayout} on phones.
                  </p>
                ))}
                {group.presentation.removeSectionIds.length ? (
                  <p>
                    Replaces shared presentation:{" "}
                    {group.presentation.removeSectionIds.join(", ")}.
                  </p>
                ) : null}
                <p>Original wording, data and reading order are preserved.</p>
              </section>
            ) : null}
            <div className="artwork-change-comparison">
              {([false, true] as const).map((after) => (
                <section
                  key={String(after)}
                  aria-label={after ? "After this change" : "Before"}
                >
                  <h3>{after ? "After this change" : "Before"}</h3>
                  {(after ? summary.after : summary.before).length ? (
                    (after ? summary.after : summary.before).map((target) => {
                      const sceneId = targetScene(target, after);
                      return sceneId ? (
                        <figure key={artworkTargetKey(target)}>
                          <ArtworkThumbnail
                            project={after ? project : source}
                            sceneId={sceneId}
                            assetHrefs={after ? hrefs : undefined}
                          />
                          <figcaption>
                            {
                              project.artworkScenes.find(
                                (s) => s.id === sceneId,
                              )?.name
                            }
                          </figcaption>
                        </figure>
                      ) : (
                        <p key={artworkTargetKey(target)}>
                          No artwork at this placement
                        </p>
                      );
                    })
                  ) : (
                    <p>No artwork at this placement</p>
                  )}
                </section>
              ))}
            </div>
            {group.textEdits.map((edit) => (
              <section key={edit.chapterId} aria-label="Supporting text change">
                <h3>Supporting text</h3>
                <p>Before: {edit.before}</p>
                <p>After: {edit.after}</p>
                <p>{edit.reason}</p>
              </section>
            ))}
            {included ? (
              <a href={previewHref} target="_blank" rel="noreferrer">
                Preview this change in the story ↗
              </a>
            ) : (
              <p>Include this change to preview it in the story.</p>
            )}
          </article>
        );
      })}
    </section>
  );
}
