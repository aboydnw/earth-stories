import { useEffect, useRef, useState } from "react";
import {
  artworkTargetKey,
  type ArtworkRevisionSummary,
  type ArtworkRestore,
  type ArtworkTarget,
  type StoryProject,
} from "@earth-stories/story-schema";
import { ActionButton, StatusNotice } from "@earth-stories/ui";
import * as api from "./api";
export function ArtworkRecovery({
  project,
  target,
  chapterId,
  onChange,
  allowChapterRecovery = false,
}: {
  project: StoryProject;
  target: ArtworkTarget;
  chapterId?: string;
  allowChapterRecovery?: boolean;
  onChange: (project: StoryProject) => void;
}) {
  const [revisions, setRevisions] = useState<ArtworkRevisionSummary[]>([]),
    [loadError, setLoadError] = useState(false),
    [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [result, setResult] = useState<ArtworkRestore | null>(null),
    [notice, setNotice] = useState("");
  const request = useRef(0),
    current = useRef(project);
  current.current = project;
  useEffect(() => {
    request.current++;
    setResult(null);
    setError("");
    setBusy(false);
  }, [project, target.kind, target.id]);
  useEffect(() => {
    let live = true;
    setRevisions([]);
    setLoadError(false);
    void api
      .artworkRevisions(project.id)
      .then((value) => {
        if (live) setRevisions(value);
      })
      .catch(() => {
        if (live) setLoadError(true);
      });
    return () => {
      live = false;
      request.current++;
    };
  }, [project.id, project.metadata.updated, reload]);
  const revision =
    revisions.find((r) =>
      [...r.targets, ...(r.afterTargets ?? [])].some(
        (t) => artworkTargetKey(t) === artworkTargetKey(target),
      ),
    ) ??
    (allowChapterRecovery
      ? revisions.find((r) => chapterId && r.chapterIds.includes(chapterId))
      : undefined);
  async function restore() {
    if (!revision || busy) return;
    const sequence = ++request.current,
      initial = project;
    setBusy(true);
    setError("");
    try {
      const restoreTarget =
        revision.targets.find(
          (t) => artworkTargetKey(t) === artworkTargetKey(target),
        ) ??
        revision.targets.find(
          (t) => t.kind === "chapter" && t.id === chapterId,
        ) ??
        revision.targets[0]!;
      const next = await api.restoreArtworkPreview(project.id, revision.id, {
        expectedUpdated: project.metadata.updated,
        target: restoreTarget,
        draft: project,
      });
      if (sequence !== request.current || current.current !== initial) return;
      if (next.kind === "restore") {
        onChange(next.project);
        setNotice(
          "Previous artwork restored in your draft. Save when you are ready.",
        );
      } else setResult(next);
    } catch (cause) {
      if (sequence === request.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "Previous artwork could not be restored.",
        );
    } finally {
      if (sequence === request.current) setBusy(false);
    }
  }
  return (
    <>
      {loadError ? (
        <p role="status">
          Previous artwork could not be checked.{" "}
          <ActionButton
            size="sm"
            type="button"
            variant="ghost"
            onClick={() => setReload((n) => n + 1)}
          >
            Retry artwork history
          </ActionButton>
        </p>
      ) : null}
      {revision ? (
        <div>
          <p>
            Previous artwork: {revision.previousSceneNames.join(", ")}. Restores
            this change in{" "}
            {revision.chapterIds
              .map(
                (id) => project.chapters.find((c) => c.id === id)?.title ?? id,
              )
              .join(", ")}
            .
          </p>
          <ActionButton
            size="sm"
            type="button"
            variant="surface"
            disabled={busy}
            onClick={() => void restore()}
          >
            {busy ? "Checking previous artwork…" : "Restore previous artwork"}
          </ActionButton>
        </div>
      ) : null}
      {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
      {result?.kind === "copy-only" ? (
        <StatusNotice>
          {result.reason}
          <ActionButton
            size="sm"
            type="button"
            variant="surface"
            onClick={() => {
              if (project.artworkScenes.some((s) => s.id === result.scene.id)) {
                setError("The previous scene was already added.");
                return;
              }
              onChange({
                ...project,
                artworkScenes: [...project.artworkScenes, result.scene],
              });
              setResult(null);
              setNotice(
                "Previous scene added. Use existing scene to place it.",
              );
            }}
          >
            Add previous scene as a copy
          </ActionButton>
        </StatusNotice>
      ) : null}
      {notice ? <p role="status">{notice}</p> : null}
    </>
  );
}
