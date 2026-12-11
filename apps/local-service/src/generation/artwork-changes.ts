import { hasDesignChange } from "@earth-stories/story-schema";
import { compileProject } from "@earth-stories/publisher/compile";
import {
  applyPresentationChange,
  presentationChangedChapters,
  sectionChapterIds,
  reconcilePresentation,
  removeArtworkPlacement,
  writeArtworkPlacement,
  artworkChangeSetSchema,
  artworkScopeSchema,
  artworkTargetKey,
  placementWriteTarget,
  listArtworkPlacements,
  parseStoryProject,
  visualTreatmentNarrative,
  type ArtworkChange,
  type ArtworkChangeSet,
  type ArtworkScope,
  type ArtworkPlacementWrite,
  type ArtworkTarget,
  type ArtworkChangeSummary,
  type StoryProject,
  type GeneratedAsset,
  type GenerationCandidate,
} from "@earth-stories/story-schema";
import { digestBytes } from "./candidate.js";
import { suppliedSource, validateSuppliedSources } from "./supplied-artwork.js";

export function placementChapterIds(
  project: StoryProject,
  write: ArtworkPlacementWrite,
): string[] {
  return write.kind === "chapter"
    ? [write.chapterId]
    : write.kind === "accent"
      ? [write.accent.chapterId]
      : write.sequence.steps.map((s) => s.chapterId);
}
export function validateArtworkScope(
  source: StoryProject,
  input: ArtworkScope,
): ArtworkScope {
  const scope = artworkScopeSchema.parse(input),
    chapters = new Set(scope.chapterIds),
    placements = listArtworkPlacements(source);
  if (scope.chapterIds.some((id) => !source.chapters.some((c) => c.id === id)))
    throw new Error("The selected artwork chapter is missing.");
  for (const target of scope.replacementTargets) {
    const placement = placements.find(
      (p) => artworkTargetKey(p.target) === artworkTargetKey(target),
    );
    if (!placement || placement.chapterIds.some((id) => !chapters.has(id)))
      throw new Error(
        "Selected artwork is missing or outside the chapter scope.",
      );
  }
  return scope;
}

/** Application-owned assembly: the model supplies bounded groups, never a replacement project. */
export function buildArtworkCandidate(
  source: StoryProject,
  input: ArtworkChangeSet,
  inputScope: ArtworkScope,
  assets: GeneratedAsset[],
  warnings: string[] = [],
): GenerationCandidate {
  const changes = artworkChangeSetSchema.parse(input),
    scope = validateArtworkScope(source, inputScope);
  if (changes.sourceDigest !== digestBytes(JSON.stringify(source)))
    throw new Error(
      "The source story digest changed. Review new artwork against the current story.",
    );
  const originalPlacements = listArtworkPlacements(source),
    originals = new Map(
      originalPlacements.map((p) => [artworkTargetKey(p.target), p]),
    );
  const allowed = new Set(scope.replacementTargets.map(artworkTargetKey));
  const originalIds = new Set(source.chapters.map((c) => c.id)),
    chapterScope = new Set(scope.chapterIds);
  if (scope.chapterIds.some((id) => !originalIds.has(id)))
    throw new Error("Artwork scope contains an unknown chapter.");
  for (const target of scope.replacementTargets) {
    const p = originals.get(artworkTargetKey(target));
    if (!p || p.chapterIds.some((id) => !chapterScope.has(id)))
      throw new Error(
        "Selected artwork is missing or outside the chapter scope.",
      );
  }
  const owners = new Map<string, string>(),
    scenes = new Set(source.artworkScenes.map((s) => s.id)),
    newChapters = new Set<string>();
  const claim = (key: string, group: string) => {
    if (owners.has(key) && owners.get(key) !== group)
      throw new Error(
        "Change groups compete for the same original placement or chapter. Combine dependent changes into one group.",
      );
    owners.set(key, group);
  };
  for (const group of changes.groups) {
    const ownedScenes = new Set(group.scenes.map((s) => s.id));
    for (const scene of group.scenes) {
      if (scenes.has(scene.id))
        throw new Error(
          "New scene IDs must be unique and cannot replace registered scenes.",
        );
      scenes.add(scene.id);
    }
    if (
      group.presentation &&
      !group.presentation.sections.length &&
      !group.presentation.removeSectionIds.length &&
      !hasDesignChange(group.presentation)
    )
      throw Error("Presentation change is empty.");
    if (group.presentation) {
      // Validate against the full registry, but never mutate the original.
      applyPresentationChange(
        {
          ...source,
          artworkScenes: [...source.artworkScenes, ...group.scenes],
          // Apply only explicitly authorized sequence removals to this validation view.
          visualSequences: source.visualSequences?.filter(
            (sequence) =>
              !group.removeTargets.some(
                (target) =>
                  target.kind === "sequence" &&
                  target.id === sequence.id &&
                  scope.mode === "replace" &&
                  allowed.has(artworkTargetKey(target)),
              ),
          ),
        },
        group.presentation,
        scope,
      );
      if (hasDesignChange(group.presentation)) claim("story-design", group.id);
      for (const section of group.presentation.sections) {
        claim(`section:${section.id}`, group.id);
        if (
          section.sceneId &&
          !ownedScenes.has(section.sceneId) &&
          !source.artworkScenes.some((s) => s.id === section.sceneId)
        )
          throw Error(
            "Shared presentation must use an existing scene or its own group's new scene.",
          );
      }
      for (const id of group.presentation.removeSectionIds)
        claim(`section:${id}`, group.id);
    }
    const removes = new Set<string>();
    for (const target of group.removeTargets) {
      const key = artworkTargetKey(target);
      if (scope.mode !== "replace" || !allowed.has(key))
        throw new Error(
          "Only the author's selected artwork may be removed or replaced.",
        );
      if (removes.has(key)) throw new Error("Duplicate removal target.");
      removes.add(key);
      claim(key, group.id);
    }
    const writes = new Set<string>();
    for (const write of group.placements) {
      const target = placementWriteTarget(write),
        key = artworkTargetKey(target);
      if (writes.has(key)) throw new Error("Duplicate placement target.");
      writes.add(key);
      claim(key, group.id);
      if (originals.has(key) && !removes.has(key))
        throw new Error(
          "Replacing existing artwork requires an explicit selected artwork removal in the same group.",
        );
      const sceneId =
        write.kind === "chapter"
          ? write.sceneId
          : write.kind === "sequence"
            ? write.sequence.sceneId
            : write.accent.sceneId;
      if (!ownedScenes.has(sceneId))
        throw new Error(
          "Each placement must use a new scene from its own change group.",
        );
    }
    for (const inserted of group.insertedChapters) {
      if (
        originalIds.has(inserted.chapter.id) ||
        newChapters.has(inserted.chapter.id)
      )
        throw new Error("Inserted chapter IDs must be new and unique.");
      newChapters.add(inserted.chapter.id);
      if (
        inserted.afterChapterId !== null &&
        !chapterScope.has(inserted.afterChapterId)
      )
        throw new Error("Insert artwork beside a selected original chapter.");
      if (
        inserted.afterChapterId === null &&
        !chapterScope.has(source.chapters[0]!.id)
      )
        throw new Error("The opening chapter is outside this artwork scope.");
      if (!ownedScenes.has(inserted.chapter.sceneId))
        throw new Error("Inserted artwork must use its group's new scene.");
      const index = source.chapters.findIndex(
        (c) => c.id === inserted.afterChapterId,
      );
      if (
        index >= 0 &&
        source.chapters[index]?.type === "scrolly" &&
        source.chapters[index + 1]?.type === "scrolly"
      )
        throw new Error("Keep the continuous map group together.");
      if (
        source.visualSequences?.some(
          (s) =>
            s.steps
              .slice(0, -1)
              .some((step) => step.chapterId === inserted.afterChapterId) &&
            !removes.has(`sequence:${s.id}`),
        )
      )
        throw new Error("Cannot insert inside an existing continuous scene.");
    }
    const touched = new Set([
      ...(group.presentation
        ? presentationChangedChapters(source, group.presentation)
        : []),
      ...group.placements.flatMap((w) => placementChapterIds(source, w)),
      ...group.removeTargets.flatMap(
        (t) => originals.get(artworkTargetKey(t))?.chapterIds ?? [],
      ),
      ...group.insertedChapters.map(
        (c) => c.afterChapterId ?? source.chapters[0]!.id,
      ),
      ...group.textEdits.map((e) => e.chapterId),
    ]);
    if (!touched.size)
      throw new Error("Each artwork change must affect a placement.");
    for (const chapter of touched) {
      if (!chapterScope.has(chapter))
        throw new Error("Artwork change is outside the selected chapters.");
      if (
        !group.presentation ||
        group.placements.length ||
        group.removeTargets.length ||
        group.textEdits.length ||
        group.insertedChapters.length ||
        group.presentation.sections.some((s) =>
          sectionChapterIds(source, s).includes(chapter),
        )
      )
        claim(`chapter-content:${chapter}`, group.id);
    }
    if (
      scope.mode === "add" &&
      !visualTreatmentNarrative(source).some((c) => touched.has(c.id))
    )
      throw new Error(
        "Artwork must support narrative content, not only credits.",
      );
    const visualIds = new Set([
      ...group.placements.map((w) => placementWriteTarget(w).id),
      ...group.insertedChapters.map((c) => c.chapter.id),
    ]);
    const usedScenes = new Set([
      ...(group.presentation?.sections.flatMap((s) =>
        s.sceneId ? [s.sceneId] : [],
      ) ?? []),
      ...group.placements.map((w) =>
        w.kind === "chapter"
          ? w.sceneId
          : w.kind === "sequence"
            ? w.sequence.sceneId
            : w.accent.sceneId,
      ),
      ...group.insertedChapters.map((c) => c.chapter.sceneId),
    ]);
    if (group.scenes.some((s) => !usedScenes.has(s.id)))
      throw new Error("New scenes must be used by their change group.");
    const edited = new Set<string>();
    for (const edit of group.textEdits) {
      const chapter = source.chapters.find((c) => c.id === edit.chapterId);
      if (
        !chapter ||
        !visualIds.has(edit.visualChapterId) ||
        edited.has(edit.chapterId) ||
        chapter.narrative.split(edit.before).length !== 2
      )
        throw new Error(
          "Supporting text edits must match one exact passage and identify artwork in the same group.",
        );
      edited.add(edit.chapterId);
    }
  }
  const total = changes.groups
    .flatMap((g) => g.textEdits)
    .reduce((sum, e) => sum + Math.max(e.before.length, e.after.length), 0);
  if (total > 600)
    throw new Error("Supporting text changes exceed 600 characters.");
  validateSuppliedSources(assets, source.sources);
  const assemble = (groups: ArtworkChange[]) => {
    let project = structuredClone(source);
    const selectedScenes = groups.flatMap((g) => g.scenes);
    const imageIds = new Set(
      selectedScenes.flatMap((s) =>
        s.layers.flatMap((l) => (l.kind === "image" ? [l.sourceId] : [])),
      ),
    );
    // Preserve uploaded references and derivative parents as authoring assets, even when not displayed.
    const includedAssets = (groups.length ? assets : []).filter(
      (a) =>
        imageIds.has(a.id) ||
        a.origin === "supplied" ||
        assets.some((d) => imageIds.has(d.id) && d.parentSourceId === a.id),
    );
    for (const id of imageIds)
      if (
        !source.sources.some((s) => s.id === id && s.kind === "image") &&
        !includedAssets.some((a) => a.id === id)
      )
        throw new Error("Artwork references an unavailable image source.");
    project.sources.push(
      ...includedAssets
        .filter((a) => !source.sources.some((s) => s.id === a.id))
        .map(suppliedSource),
    );
    project.artworkScenes.push(...structuredClone(selectedScenes));
    for (const group of groups) {
      for (const target of group.removeTargets) {
        if (target.kind === "section") {
          if (!group.presentation?.removeSectionIds.includes(target.id))
            throw Error(
              "Shared section removal must be part of a presentation change.",
            );
        } else removeArtworkPlacement(project, target);
      }
      for (const write of group.placements)
        writeArtworkPlacement(project, write);
    }
    const inserts = groups.flatMap((g) => g.insertedChapters);
    project.chapters = [
      ...inserts
        .filter((i) => i.afterChapterId === null)
        .map((i) => structuredClone(i.chapter)),
      ...project.chapters.flatMap((c) => [
        c,
        ...inserts
          .filter((i) => i.afterChapterId === c.id)
          .map((i) => structuredClone(i.chapter)),
      ]),
    ];
    for (const edit of groups.flatMap((g) => g.textEdits)) {
      const chapter = project.chapters.find((c) => c.id === edit.chapterId)!;
      chapter.narrative = chapter.narrative.split(edit.before).join(edit.after);
    }
    project = reconcilePresentation(source, project);
    for (const group of groups)
      if (group.presentation)
        project = applyPresentationChange(project, group.presentation, scope);
    const parsed = parseStoryProject(project);
    compileProject(parsed);
    const data = { project: parsed, assets: includedAssets, warnings };
    return { ...data, digest: digestBytes(JSON.stringify(data)) };
  };
  // Validate individual choices and their combined result, including currently deselected groups.
  for (const group of changes.groups) assemble([group]);
  assemble(changes.groups);
  return assemble(
    changes.groups.filter((g) => changes.selectedIds.includes(g.id)),
  );
}

export function compareArtworkChanges(
  source: StoryProject,
  candidate: StoryProject,
  groups: ArtworkChange[],
): ArtworkChangeSummary[] {
  const before = listArtworkPlacements(source),
    after = listArtworkPlacements(candidate);
  const summary = groups.map((group) => {
    const affected = new Set([
      ...(group.presentation
        ? presentationChangedChapters(source, group.presentation)
        : []),
      ...group.placements.flatMap((w) => placementChapterIds(source, w)),
      ...group.removeTargets.flatMap(
        (t) =>
          before.find((p) => artworkTargetKey(p.target) === artworkTargetKey(t))
            ?.chapterIds ?? [],
      ),
      ...group.insertedChapters.map(
        (c) => c.afterChapterId ?? source.chapters[0]!.id,
      ),
    ]);
    const newTargets = [
      ...(group.presentation?.sections.map((s) => ({
        kind: "section" as const,
        id: s.id,
      })) ?? []),
      ...group.placements.map(placementWriteTarget),
      ...group.insertedChapters.map((c) => ({
        kind: "chapter" as const,
        id: c.chapter.id,
      })),
    ];
    return {
      id: group.id,
      reason: group.reason,
      kind: group.removeTargets.length
        ? ("replaced" as const)
        : group.textEdits.length
          ? ("modified" as const)
          : ("added" as const),
      chapterIds: source.chapters
        .filter((c) => affected.has(c.id))
        .map((c) => c.id),
      before: before
        .filter((p) => p.chapterIds.some((id) => affected.has(id)))
        .map((p) => p.target),
      after: after
        .filter(
          (p) =>
            p.chapterIds.some((id) => affected.has(id)) ||
            newTargets.some(
              (t) => artworkTargetKey(t) === artworkTargetKey(p.target),
            ),
        )
        .map((p) => p.target),
    };
  });
  return summary.sort(
    (a, b) =>
      source.chapters.findIndex((c) => c.id === a.chapterIds[0]) -
      source.chapters.findIndex((c) => c.id === b.chapterIds[0]),
  );
}

export function validateArtworkDeliverables(
  groups: ArtworkChange[],
  brief: import("@earth-stories/story-schema").StoryBrief,
  assets: GeneratedAsset[] = [],
): void {
  const scenes = groups.flatMap((g) => g.scenes),
    layers = scenes.flatMap((s) => s.layers);
  if (
    brief.requestedOutputs.includes("illustration") &&
    !layers.some((l) => !l.hidden && l.kind !== "text")
  )
    throw new Error("Include the requested illustration.");
  if (
    brief.requestedOutputs.includes("animation") &&
    !scenes.some(
      (s) =>
        s.motionStrength > 0 &&
        s.layers.some(
          (l) =>
            !l.hidden &&
            ((l.visibleRange &&
              (l.visibleRange.start > 0 || l.visibleRange.end < 1)) ||
              (l.keyframes.length > 1 &&
                l.keyframes.some(
                  (k) =>
                    JSON.stringify({ ...k, at: 0 }) !==
                    JSON.stringify({ ...l.keyframes[0], at: 0 }),
                ))),
        ),
    )
  )
    throw new Error("Include the requested visible motion.");
  if (
    assets.some(
      (a) =>
        a.usage === "display" &&
        !layers.some((l) => l.kind === "image" && l.sourceId === a.id),
    )
  )
    throw new Error(
      "Include every illustration explicitly marked for display.",
    );
}
