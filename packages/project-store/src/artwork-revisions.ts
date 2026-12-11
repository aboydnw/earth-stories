import { hasDesignChange } from "@earth-stories/story-schema";
import { constants } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import {
  lstat,
  mkdir,
  open,
  readdir,
  realpath,
  rename,
  rm,
} from "node:fs/promises";
import { join, dirname, relative } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  presentationChangedChapters,
  contentForChapter,
  reconcilePresentation,
  artworkRevisionSchema,
  artworkRevisionIdSchema,
  artworkTargetKey,
  placementWriteTarget,
  listArtworkPlacements,
  resolveArtworkScene,
  removeArtworkPlacement,
  writeArtworkPlacement,
  parseStoryProject,
  type ArtworkRevision,
  type ArtworkRevisionValues,
  type ArtworkRevisionSummary,
  type ArtworkRestore,
  type ArtworkChange,
  type ArtworkTarget,
  type ArtworkPlacementWrite,
  type StoryProject,
} from "@earth-stories/story-schema";
const hash = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const key = artworkTargetKey;
function placement(
  project: StoryProject,
  target: ArtworkTarget,
): ArtworkPlacementWrite | undefined {
  if (target.kind === "chapter") {
    const c = project.chapters.find((c) => c.id === target.id);
    return c?.type === "illustrated"
      ? {
          kind: "chapter",
          chapterId: c.id,
          sceneId: c.sceneId,
          alt: c.alt,
          caption: c.caption,
        }
      : undefined;
  }
  if (target.kind === "sequence") {
    const sequence = project.visualSequences?.find((s) => s.id === target.id);
    return sequence ? { kind: "sequence", sequence } : undefined;
  }
  if (target.kind !== "accent") return undefined;
  const accent = project.visualAccents?.find((a) => a.id === target.id);
  return accent ? { kind: "accent", accent } : undefined;
}
type Selection = {
  sceneIds: string[];
  targets: ArtworkTarget[];
  textIds: string[];
  typeIds: string[];
  insertedIds: string[];
  sectionIds: string[];
  design: boolean;
  composition: boolean;
  chapterIds: string[];
};
function values(
  project: StoryProject,
  selection: Selection,
): ArtworkRevisionValues {
  return {
    ...(selection.composition
      ? {
          sections: structuredClone(
            project.presentation?.sections.filter((s) =>
              selection.sectionIds.includes(s.id),
            ) ?? [],
          ),
          presentationPresent: Boolean(project.presentation),
          affectedChapterIds: selection.chapterIds,
        }
      : {}),
    ...(selection.design
      ? { design: structuredClone(project.presentation?.design ?? null) }
      : {}),
    scenes: selection.sceneIds.flatMap((id) => {
      const scene = project.artworkScenes.find((s) => s.id === id);
      return scene ? [structuredClone(scene)] : [];
    }),
    placements: selection.targets.flatMap((t) => {
      const p = placement(project, t);
      return p ? [structuredClone(p)] : [];
    }),
    chapterText: selection.textIds.flatMap((id) => {
      const c = project.chapters.find((c) => c.id === id);
      return c ? [{ id, narrative: c.narrative }] : [];
    }),
    chapterTypes: selection.typeIds.flatMap((id) => {
      const c = project.chapters.find((c) => c.id === id);
      return c && (c.type === "prose" || c.type === "illustrated")
        ? [{ id, type: c.type }]
        : [];
    }),
    insertedChapters: selection.insertedIds.flatMap((id) => {
      const c = project.chapters.find((c) => c.id === id);
      return c?.type === "illustrated" ? [structuredClone(c)] : [];
    }),
  };
}
function selectors(revision: ArtworkRevision): Selection {
  const projections = [revision.before, revision.after];
  const targets = [
    ...new Map(
      [
        ...revision.targets,
        ...projections.flatMap((p) => p.placements.map(placementWriteTarget)),
      ].map((t) => [key(t), t]),
    ).values(),
  ];
  return {
    sectionIds: [
      ...new Set(
        projections.flatMap((p) => p.sections?.map((s) => s.id) ?? []),
      ),
    ],
    design: projections.some((p) => p.design !== undefined),
    composition: projections.some((p) => p.sections !== undefined),
    chapterIds: [
      ...new Set(projections.flatMap((p) => p.affectedChapterIds ?? [])),
    ],
    sceneIds: [
      ...new Set(projections.flatMap((p) => p.scenes.map((s) => s.id))),
    ],
    targets,
    textIds: [
      ...new Set(projections.flatMap((p) => p.chapterText.map((c) => c.id))),
    ],
    typeIds: [
      ...new Set(projections.flatMap((p) => p.chapterTypes.map((c) => c.id))),
    ],
    insertedIds: [
      ...new Set(
        projections.flatMap((p) => p.insertedChapters.map((c) => c.id)),
      ),
    ],
  };
}
export function createArtworkRevision(
  id: string,
  source: StoryProject,
  candidate: StoryProject,
  group: ArtworkChange,
  candidateDigest: string,
): ArtworkRevision {
  const targets = [
    ...new Map(
      [
        ...(group.presentation?.sections.map((s) => ({
          kind: "section" as const,
          id: s.id,
        })) ?? []),
        ...(group.presentation?.removeSectionIds.map((id) => ({
          kind: "section" as const,
          id,
        })) ?? []),
        ...(hasDesignChange(group.presentation)
          ? [{ kind: "design" as const, id: "story" }]
          : []),
        ...group.removeTargets,
        ...group.placements.map(placementWriteTarget),
        ...group.insertedChapters.map((i) => ({
          kind: "chapter" as const,
          id: i.chapter.id,
        })),
      ].map((t) => [key(t), t]),
    ).values(),
  ];
  const sceneIds = [
    ...new Set([
      ...targets.flatMap((t) => {
        try {
          return [resolveArtworkScene(source, t).id];
        } catch {
          return [];
        }
      }),
      ...group.scenes.map((s) => s.id),
    ]),
  ];
  const selection: Selection = {
    sceneIds,
    targets,
    sectionIds: targets.filter((t) => t.kind === "section").map((t) => t.id),
    design: hasDesignChange(group.presentation),
    composition: Boolean(group.presentation),
    chapterIds: group.presentation
      ? presentationChangedChapters(source, group.presentation)
      : [],
    textIds: group.textEdits.map((e) => e.chapterId),
    typeIds: targets.filter((t) => t.kind === "chapter").map((t) => t.id),
    insertedIds: group.insertedChapters.map((c) => c.chapter.id),
  };
  return artworkRevisionSchema.parse({
    version: 1,
    id,
    sourceDigest: hash(source),
    candidateDigest,
    status: "pending",
    targets: group.presentation ? targets : group.removeTargets,
    before: values(source, selection),
    after: values(candidate, selection),
  });
}
/** Compare the complete affected group; unrelated prose and source edits are not rollback inputs. */
export function prepareArtworkRestore(
  current: StoryProject,
  input: ArtworkRevision,
  target: ArtworkTarget,
): ArtworkRestore {
  const revision = artworkRevisionSchema.parse(input);
  if (
    revision.status !== "committed" ||
    !revision.targets.some((t) => key(t) === key(target))
  )
    throw new Error(
      "No committed previous artwork is available for this placement.",
    );
  const selection = selectors(revision);
  if (!isDeepStrictEqual(values(current, selection), revision.after)) {
    const oldPlacement = revision.before.placements.find(
      (p) => key(placementWriteTarget(p)) === key(target),
    );
    const sectionSceneId = revision.before.sections?.find(
      (s) => target.kind === "section" && s.id === target.id,
    )?.sceneId;
    const sceneId =
      sectionSceneId ??
      (oldPlacement?.kind === "chapter"
        ? oldPlacement.sceneId
        : oldPlacement?.kind === "sequence"
          ? oldPlacement.sequence.sceneId
          : oldPlacement?.accent.sceneId);
    const previous = revision.before.scenes.find((s) => s.id === sceneId);
    if (!previous)
      throw new Error(
        "This presentation has changed since the enhancement. Restoration would overwrite your edits; adjust it manually or use simple layout.",
      );
    const base = `restored-${revision.id}`,
      ids = new Set(current.artworkScenes.map((s) => s.id));
    let id = base,
      index = 2;
    while (ids.has(id)) id = `${base}-${index++}`;
    return {
      kind: "copy-only",
      scene: {
        ...structuredClone(previous),
        id,
        name: `${previous.name.slice(0, 184)} (previous copy)`,
      },
      reason:
        "This artwork or its supporting text has changed. Add the previous scene as a copy to preserve those edits.",
    };
  }
  let project = structuredClone(current);
  for (const target of selection.targets)
    removeArtworkPlacement(project, target);
  project.chapters = project.chapters.filter(
    (c) => !selection.insertedIds.includes(c.id),
  );
  for (const scene of revision.before.scenes) {
    const index = project.artworkScenes.findIndex((s) => s.id === scene.id);
    if (index < 0) project.artworkScenes.push(structuredClone(scene));
    else project.artworkScenes[index] = structuredClone(scene);
  }
  for (const p of revision.before.placements) writeArtworkPlacement(project, p);
  for (const text of revision.before.chapterText) {
    const chapter = project.chapters.find((c) => c.id === text.id);
    if (!chapter)
      throw new Error("A chapter needed for restoration is missing.");
    chapter.narrative = text.narrative;
  }
  if (selection.composition) {
    project.presentation ??= { version: 1, sections: [] };
    project.presentation.sections = [
      ...project.presentation.sections.filter(
        (s) => !selection.sectionIds.includes(s.id),
      ),
      ...structuredClone(revision.before.sections ?? []),
    ];
    const order = project.chapters
      .flatMap((c) =>
        contentForChapter(
          c,
          project.contentBindings?.find((b) => b.chapterId === c.id),
        ),
      )
      .map((b) => b.id);
    project.presentation.sections.sort(
      (a, b) =>
        order.indexOf(a.steps[0]!.contentIds[0]!) -
        order.indexOf(b.steps[0]!.contentIds[0]!),
    );
    if (selection.design) {
      if (revision.before.design)
        project.presentation.design = structuredClone(revision.before.design);
      else delete project.presentation.design;
    }
    if (
      !revision.before.presentationPresent &&
      !project.presentation.sections.length &&
      !project.presentation.design
    )
      delete project.presentation;
  }
  project = reconcilePresentation(current, project);
  // Retain newly unreferenced scenes and assets; later uses must never lose data.
  return { kind: "restore", project: parseStoryProject(project) };
}
async function directory(projectDirectory: string, create = false) {
  if ((await lstat(projectDirectory)).isSymbolicLink())
    throw new Error("Artwork history cannot use symbolic links.");
  const root = await realpath(projectDirectory);
  let path = root;
  for (const name of [".earth-stories", "artwork-revisions"]) {
    path = join(path, name);
    if (create)
      await mkdir(path, { recursive: false }).catch(
        (error: NodeJS.ErrnoException) => {
          if (error.code !== "EEXIST") throw error;
        },
      );
    const info = await lstat(path);
    if (!info.isDirectory() || info.isSymbolicLink())
      throw new Error("Artwork history cannot use symbolic links.");
  }
  if (
    relative(root, await realpath(path)) !==
    join(".earth-stories", "artwork-revisions")
  )
    throw new Error("Artwork history escaped its project.");
  return path;
}
export async function readArtworkRevision(
  projectDirectory: string,
  id: string,
): Promise<ArtworkRevision> {
  artworkRevisionIdSchema.parse(id);
  const path = join(await directory(projectDirectory), `${id}.json`);
  if ((await lstat(path)).isSymbolicLink())
    throw new Error("Artwork history cannot use symbolic links.");
  const expected = await lstat(path);
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const actual = await file.stat();
    if (
      actual.ino !== expected.ino ||
      actual.dev !== expected.dev ||
      (await realpath(path)) !==
        join(await directory(projectDirectory), `${id}.json`)
    )
      throw new Error("Artwork history file identity changed.");
    if (actual.size > 4 * 1024 * 1024)
      throw new Error("Artwork history record is too large.");
    const revision = artworkRevisionSchema.parse(
      JSON.parse(await file.readFile("utf8")),
    );
    if (revision.id !== id)
      throw new Error("Artwork history identity mismatch.");
    return revision;
  } finally {
    await file.close();
  }
}
async function write(projectDirectory: string, revision: ArtworkRevision) {
  const dir = await directory(projectDirectory, true),
    path = join(dir, `${revision.id}.json`),
    temporary = join(dir, `${revision.id}.${randomUUID()}.tmp`);
  const bytes = JSON.stringify(artworkRevisionSchema.parse(revision));
  if (Buffer.byteLength(bytes) > 4 * 1024 * 1024)
    throw new Error("Artwork history record is too large.");
  const file = await open(temporary, "wx", 0o600);
  try {
    await file.writeFile(bytes);
    await file.sync();
  } finally {
    await file.close();
  }
  try {
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}
export async function prepareArtworkRevisions(
  projectDirectory: string,
  revisions: ArtworkRevision[],
  source: StoryProject,
  candidate: StoryProject,
) {
  for (const input of revisions) {
    const revision = artworkRevisionSchema.parse(input),
      selection = selectors(revision);
    if (
      revision.sourceDigest !== hash(source) ||
      !isDeepStrictEqual(values(source, selection), revision.before) ||
      !isDeepStrictEqual(values(candidate, selection), revision.after)
    )
      throw new Error("Artwork recovery does not match the applied changes.");
    let existing: ArtworkRevision | undefined;
    try {
      existing = await readArtworkRevision(projectDirectory, revision.id);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    if (
      existing &&
      !isDeepStrictEqual(
        { ...existing, status: "pending" },
        { ...revision, status: "pending" },
      )
    )
      throw new Error("Artwork recovery receipt conflict.");
    if (!existing)
      await write(projectDirectory, { ...revision, status: "pending" });
  }
}
export async function commitArtworkRevisions(
  projectDirectory: string,
  revisions: ArtworkRevision[],
  current: StoryProject,
) {
  for (const input of revisions) {
    const revision = await readArtworkRevision(projectDirectory, input.id);
    if (
      !isDeepStrictEqual(
        { ...revision, status: "pending" },
        { ...input, status: "pending" },
      ) ||
      !isDeepStrictEqual(values(current, selectors(revision)), revision.after)
    )
      throw new Error(
        "The saved story does not match its pending artwork recovery receipt.",
      );
    if (revision.status !== "committed")
      await write(projectDirectory, { ...revision, status: "committed" });
  }
}
/** Reconcile only against saved affected values, while the caller holds the project lock. */
export async function reconcileArtworkRevision(
  projectDirectory: string,
  revision: ArtworkRevision,
  current: StoryProject,
): Promise<ArtworkRevision> {
  if (
    revision.status === "pending" &&
    isDeepStrictEqual(values(current, selectors(revision)), revision.after)
  ) {
    await commitArtworkRevisions(projectDirectory, [revision], current);
    return { ...revision, status: "committed" };
  }
  return revision;
}
export async function listArtworkRevisions(
  projectDirectory: string,
  current: StoryProject,
): Promise<ArtworkRevisionSummary[]> {
  let dir: string;
  try {
    dir = await directory(projectDirectory);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  const entries = await readdir(dir, { withFileTypes: true }),
    result: ArtworkRevisionSummary[] = [];
  const ordered = await Promise.all(
    entries
      .filter((e) => /^[a-f0-9]{32}\.json$/.test(e.name))
      .map(async (entry) => ({
        entry,
        modified: (await lstat(join(dir, entry.name))).mtimeMs,
      })),
  );
  ordered.sort((a, b) => b.modified - a.modified);
  for (const { entry } of ordered.slice(0, 100)) {
    if (!/^[a-f0-9]{32}\.json$/.test(entry.name)) continue;
    const revision = await reconcileArtworkRevision(
      projectDirectory,
      await readArtworkRevision(projectDirectory, entry.name.slice(0, -5)),
      current,
    );
    if (revision.status !== "committed") continue;
    result.push({
      id: revision.id,
      targets: revision.targets,
      afterTargets: [
        ...revision.after.placements.map(placementWriteTarget),
        ...(revision.after.sections?.map((s) => ({
          kind: "section" as const,
          id: s.id,
        })) ?? []),
        ...(revision.after.design !== undefined
          ? [{ kind: "design" as const, id: "story" }]
          : []),
      ],
      chapterIds: [
        ...new Set([
          ...(revision.before.affectedChapterIds ?? []),
          ...revision.before.chapterTypes.map((c) => c.id),
          ...revision.after.chapterTypes.map((c) => c.id),
          ...revision.before.chapterText.map((c) => c.id),
          ...revision.before.placements.flatMap((p) =>
            p.kind === "chapter"
              ? [p.chapterId]
              : p.kind === "accent"
                ? [p.accent.chapterId]
                : p.sequence.steps.map((s) => s.chapterId),
          ),
        ]),
      ],
      previousSceneNames: revision.before.scenes.map((s) => s.name),
    });
  }
  return result;
}
