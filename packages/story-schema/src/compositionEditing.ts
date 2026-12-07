import type { StoryProject } from "./project.js";
import { contentForChapter, type ContentBlock } from "./compositionProject.js";
import type { PresentationStep } from "./composition.js";

export function projectContent(project: StoryProject): ContentBlock[] {
  return project.chapters.flatMap((c) =>
    contentForChapter(
      c,
      project.contentBindings?.find((b) => b.chapterId === c.id),
    ),
  );
}
export function validatePresentation(project: StoryProject): string[] {
  const issues: string[] = [];
  let content: ContentBlock[];
  try {
    content = projectContent(project);
  } catch (e) {
    return [(e as Error).message];
  }
  const bindings = project.contentBindings ?? [];
  if (
    new Set(bindings.map((b) => b.chapterId)).size !== bindings.length ||
    bindings.some((b) => !project.chapters.some((c) => c.id === b.chapterId))
  )
    issues.push(
      "Content boundaries must reference distinct existing chapters.",
    );
  if (new Set(content.map((b) => b.id)).size !== content.length)
    issues.push("Content IDs must be unique.");
  if (!project.presentation) return issues;
  const ids = new Map(content.map((b, i) => [b.id, i]));
  const used = new Set<string>(),
    names = new Set<string>();
  let lastSectionEnd = -1;
  for (const section of project.presentation.sections) {
    if (names.has(section.id)) issues.push("Section IDs must be unique.");
    names.add(section.id);
    if (
      section.sceneId &&
      !project.artworkScenes.some((s) => s.id === section.sceneId)
    )
      issues.push("Section artwork is missing.");
    let previous = -1;
    const steps = new Set<string>();
    for (const step of section.steps) {
      if (steps.has(step.id))
        issues.push("Step IDs must be unique within a section.");
      steps.add(step.id);
      for (const id of step.contentIds) {
        const index = ids.get(id);
        if (index === undefined || used.has(id)) {
          issues.push("Section content is missing or used more than once.");
          continue;
        }
        if (previous < 0 && index <= lastSectionEnd)
          issues.push("Sections must follow the story reading order.");
        if (previous >= 0 && index !== previous + 1)
          issues.push(
            "A shared section must cover consecutive content in reading order.",
          );
        previous = index;
        used.add(id);
      }
    }
    lastSectionEnd = previous;
  }
  const coveredChapters = new Set(
    project.chapters
      .filter((c) =>
        contentForChapter(
          c,
          project.contentBindings?.find((b) => b.chapterId === c.id),
        ).some((b) => used.has(b.id)),
      )
      .map((c) => c.id),
  );
  for (const sequence of project.visualSequences ?? [])
    if (sequence.steps.some((step) => coveredChapters.has(step.chapterId)))
      issues.push(
        `Shared presentation overlaps existing visual sequence "${sequence.id}". Explicitly remove or replace that sequence first.`,
      );
  return issues;
}
export function resetPresentation(project: StoryProject): StoryProject {
  const { presentation: _presentation, ...rest } = project;
  return rest;
}

/** Reconcile user edits, not AI proposals. AI must pass validation without repair. */
export function reconcilePresentation(
  previous: StoryProject,
  input: StoryProject,
): StoryProject {
  const next = structuredClone(input);
  if (next.contentBindings) {
    next.contentBindings = next.contentBindings.filter((b) =>
      next.chapters.some((c) => c.id === b.chapterId),
    );
    for (const binding of next.contentBindings) {
      const before = previous.chapters.find((c) => c.id === binding.chapterId);
      const after = next.chapters.find((c) => c.id === binding.chapterId)!;
      if (before && before.narrative !== after.narrative) {
        let prefix = 0,
          suffix = 0;
        while (
          prefix < before.narrative.length &&
          prefix < after.narrative.length &&
          before.narrative[prefix] === after.narrative[prefix]
        )
          prefix++;
        while (
          suffix < before.narrative.length - prefix &&
          suffix < after.narrative.length - prefix &&
          before.narrative.at(-suffix - 1) === after.narrative.at(-suffix - 1)
        )
          suffix++;
        const oldEnd = before.narrative.length - suffix,
          newEnd = after.narrative.length - suffix;
        const mapBoundary = (n: number) =>
          n <= prefix ? n : n >= oldEnd ? n + newEnd - oldEnd : newEnd;
        let offset = 0;
        const texts = binding.blocks.filter((b) => b.kind === "text");
        texts.forEach((b, i) => {
          const start = offset;
          offset += b.length;
          b.length =
            (i === texts.length - 1
              ? after.narrative.length
              : mapBoundary(offset)) - mapBoundary(start);
        });
      }
      if (after.type === "prose")
        binding.blocks = binding.blocks.filter((b) => b.kind === "text");
      else if (!binding.blocks.some((b) => b.kind === "media"))
        binding.blocks.push({
          id: `${after.id}:media`,
          kind: "media",
          length: 0,
        });
    }
  }
  if (!next.presentation) return next;
  const content = projectContent(next),
    order = new Map(content.map((b, i) => [b.id, i]));
  next.presentation.sections = next.presentation.sections
    .flatMap((section) => {
      let steps = section.steps
        .map((s) => ({
          ...s,
          contentIds: s.contentIds
            .filter((id) => order.has(id))
            .sort((a, b) => order.get(a)! - order.get(b)!),
        }))
        .filter((s) => s.contentIds.length);
      if (!steps.length) return [];
      steps.sort(
        (a, b) => order.get(a.contentIds[0]!)! - order.get(b.contentIds[0]!)!,
      );
      const first = order.get(steps[0]!.contentIds[0]!)!,
        last = Math.max(
          ...steps.flatMap((s) => s.contentIds.map((id) => order.get(id)!)),
        );
      const assigned = new Set(steps.flatMap((s) => s.contentIds));
      for (const b of content.slice(first, last + 1))
        if (!assigned.has(b.id)) {
          const preceding = [...steps]
            .reverse()
            .find((s) => order.get(s.contentIds[0]!)! < order.get(b.id)!);
          steps.push({
            id: `added-${b.id}`,
            contentIds: [b.id],
            sceneProgress: preceding?.sceneProgress ?? 0,
            mediaPlacement: "inline",
          } satisfies PresentationStep);
        }
      steps.sort(
        (a, b) => order.get(a.contentIds[0]!)! - order.get(b.contentIds[0]!)!,
      );
      return [{ ...section, steps }];
    })
    .sort(
      (a, b) =>
        order.get(a.steps[0]!.contentIds[0]!)! -
        order.get(b.steps[0]!.contentIds[0]!)!,
    );
  const issues = validatePresentation(next);
  if (issues.length)
    throw Error(
      `This edit conflicts with shared presentation. Adjust or remove the shared section first. ${issues[0]}`,
    );
  return next;
}

/** Author-directed passage boundary, preserving exact Markdown bytes and identity. */
export function splitContentPassage(
  project: StoryProject,
  contentId: string,
  offset: number,
  newId: string,
): StoryProject {
  const content = projectContent(project),
    block = content.find((b) => b.id === contentId);
  if (
    !block ||
    block.kind !== "text" ||
    !Number.isInteger(offset) ||
    offset <= 0 ||
    offset >= block.markdown.length ||
    !newId ||
    content.some((b) => b.id === newId)
  )
    throw Error(
      "Choose a position inside a text passage and a new content ID.",
    );
  const next = structuredClone(project);
  const chapter = next.chapters.find((c) =>
    contentForChapter(
      c,
      next.contentBindings?.find((b) => b.chapterId === c.id),
    ).some((b) => b.id === contentId),
  )!;
  next.contentBindings ??= [];
  let binding = next.contentBindings.find((b) => b.chapterId === chapter.id);
  if (!binding) {
    binding = {
      chapterId: chapter.id,
      blocks: contentForChapter(chapter).map((b) => ({
        id: b.id,
        kind: b.kind,
        length: b.kind === "text" ? b.markdown.length : 0,
      })),
    };
    next.contentBindings.push(binding);
  }
  const index = binding.blocks.findIndex((b) => b.id === contentId),
    old = binding.blocks[index]!;
  binding.blocks.splice(
    index,
    1,
    { ...old, length: offset },
    { id: newId, kind: "text", length: old.length - offset },
  );
  for (const section of next.presentation?.sections ?? [])
    for (const step of section.steps) {
      const at = step.contentIds.indexOf(contentId);
      if (at >= 0) step.contentIds.splice(at + 1, 0, newId);
    }
  return next;
}
