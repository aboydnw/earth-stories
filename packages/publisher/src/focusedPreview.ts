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

  const sequence = project.visualSequences?.find((s) =>
    s.steps.some((step) => step.chapterId === chapterId),
  );
  const chapterIds = new Set(
    sequence?.steps.map((step) => step.chapterId) ?? [chapterId],
  );
  const chapters = project.chapters.filter((item) => chapterIds.has(item.id));
  const sourceIds = new Set(
    chapters.flatMap((c) => referencedSourceIds(c, project)),
  );
  const resolved = resolveProjectArtwork(project);
  const scenes = [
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
    chapters: structuredClone(chapters),
    artworkScenes: project.artworkScenes.filter(
      (scene) =>
        chapters.some(
          (c) => c.type === "illustrated" && c.sceneId === scene.id,
        ) ||
        sequence?.sceneId === scene.id ||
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
