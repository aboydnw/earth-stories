import {
  contentForChapter,
  renderArtworkScene,
} from "@earth-stories/story-schema";
import { parseStoryProject } from "@earth-stories/story-schema";
import type {
  PublicationManifest,
  StoryProject,
  StoryProjectV3,
} from "@earth-stories/story-schema";
import { resolveProjectArtwork } from "./artworkResolution.js";
import { compileProject } from "./compile.js";
import { referencedSourceIds } from "./chapterSources.js";

export type FocusedPreviewResult =
  | { status: "ready"; manifest: PublicationManifest }
  | {
      status: "error";
      code: "missing-chapter" | "compile-failed";
      message: string;
    };

export function compileFocusedChapter(
  input: StoryProject | StoryProjectV3,
  chapterId: string,
): FocusedPreviewResult {
  const project =
    input.schema === "earth-stories/project/v4"
      ? input
      : parseStoryProject(input);
  const chapter = project.chapters.find(({ id }) => id === chapterId);
  if (!chapter)
    return {
      status: "error",
      code: "missing-chapter",
      message: "The selected chapter is no longer available.",
    };

  const sections = project.presentation?.sections.filter((s) =>
    s.steps.some((step) =>
      step.contentIds.some((id) =>
        contentForChapter(
          chapter,
          project.contentBindings?.find((b) => b.chapterId === chapterId),
        ).some((b) => b.id === id),
      ),
    ),
  );
  const sectionContent = new Set(
    sections?.flatMap((section) =>
      section.steps.flatMap((s) => s.contentIds),
    ) ?? [],
  );
  const sectionChapters = project.chapters
    .filter((c) =>
      contentForChapter(
        c,
        project.contentBindings?.find((b) => b.chapterId === c.id),
      ).some((b) => sectionContent.has(b.id)),
    )
    .map((c) => c.id);
  const sequence = sections?.length
    ? undefined
    : project.visualSequences?.find((s) =>
        s.steps.some((step) => step.chapterId === chapterId),
      );
  const chapterIds = new Set(
    sections?.length
      ? sectionChapters
      : (sequence?.steps.map((step) => step.chapterId) ?? [chapterId]),
  );
  const chapters = project.chapters.filter((item) => chapterIds.has(item.id));
  const sourceIds = new Set(
    chapters.flatMap((c) => referencedSourceIds(c, project)),
  );
  const resolved = resolveProjectArtwork(project);
  const scenes = [
    ...project.artworkScenes
      .filter((s) => sections?.some((section) => s.id === section.sceneId))
      .map(renderArtworkScene),
    ...(sequence
      ? [resolved.visualSequences!.find((s) => s.id === sequence.id)!.scene]
      : []),
    ...(resolved.visualAccents ?? [])
      .filter((a) => chapterIds.has(a.chapterId))
      .map((a) => a.scene),
  ];
  for (const scene of scenes)
    for (const layer of scene.layers)
      if (layer.kind === "image") sourceIds.add(layer.sourceId);
  const focusedProject: StoryProject = {
    ...project,
    presentation: project.presentation
      ? { ...project.presentation, sections: sections ?? [] }
      : undefined,
    contentBindings: project.contentBindings?.filter((b) =>
      chapterIds.has(b.chapterId),
    ),
    chapters: structuredClone(chapters),
    artworkScenes: project.artworkScenes.filter(
      (scene) =>
        chapters.some(
          (c) => c.type === "illustrated" && c.sceneId === scene.id,
        ) ||
        sequence?.sceneId === scene.id ||
        sections?.some((section) => section.sceneId === scene.id) ||
        project.visualAccents?.some(
          (a) => chapterIds.has(a.chapterId) && a.sceneId === scene.id,
        ),
    ),
    visualSequences: sequence ? [structuredClone(sequence)] : undefined,
    visualAccents: project.visualAccents
      ?.filter((accent) => chapterIds.has(accent.chapterId))
      .map((accent) => structuredClone(accent)),
    sources: project.sources
      .filter(({ id }) => sourceIds.has(id))
      .map((source) => structuredClone(source)),
  };

  try {
    return { status: "ready", manifest: compileProject(focusedProject) };
  } catch (cause) {
    return {
      status: "error",
      code: "compile-failed",
      message:
        cause instanceof Error
          ? cause.message
          : "The selected chapter could not be compiled.",
    };
  }
}
