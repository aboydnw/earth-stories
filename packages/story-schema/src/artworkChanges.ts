import { z } from "zod";
import { presentationChangeSchema } from "./compositionChanges.js";
import {
  artworkSceneSchema,
  artworkSequenceSchema,
  artworkAccentSchema,
  artworkTargetSchema,
  type ArtworkTarget,
} from "./artwork.js";
import {
  type StoryProject,
  artworkIllustratedChapterSchema,
} from "./project.js";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/);
export const enhancementTextEditSchema = z
  .object({
    chapterId: z.string().min(1),
    before: z.string().min(1).max(240),
    after: z.string().min(1).max(360),
    reason: z.string().min(1).max(500),
    visualChapterId: id,
  })
  .strict();
export type EnhancementTextEdit = z.infer<typeof enhancementTextEditSchema>;
export const artworkPlacementWriteSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("chapter"),
      chapterId: z.string().min(1),
      sceneId: z.string().min(1).max(512),
      alt: z.string().max(2000),
      caption: z.string().max(2000),
    })
    .strict(),
  z
    .object({ kind: z.literal("sequence"), sequence: artworkSequenceSchema })
    .strict(),
  z.object({ kind: z.literal("accent"), accent: artworkAccentSchema }).strict(),
]);
export type ArtworkPlacementWrite = z.infer<typeof artworkPlacementWriteSchema>;
export const artworkChangeSchema = z
  .object({
    id,
    reason: z.string().trim().min(1).max(2000),
    scenes: z.array(artworkSceneSchema).max(12),
    presentation: presentationChangeSchema.nullable().optional(),
    removeTargets: z.array(artworkTargetSchema).max(36),
    placements: z.array(artworkPlacementWriteSchema).max(36),
    insertedChapters: z
      .array(
        z
          .object({
            afterChapterId: z.string().min(1).nullable(),
            chapter: artworkIllustratedChapterSchema,
          })
          .strict(),
      )
      .max(12),
    textEdits: z.array(enhancementTextEditSchema).max(12),
  })
  .strict();
export type ArtworkChange = z.infer<typeof artworkChangeSchema>;
export const artworkChangeSetSchema = z
  .object({
    version: z.literal(1),
    sourceDigest: z.string().regex(/^[a-f0-9]{64}$/),
    groups: z.array(artworkChangeSchema).min(1).max(12),
    selectedIds: z.array(id).max(12),
  })
  .strict()
  .superRefine((value, ctx) => {
    const ids = new Set(value.groups.map((g) => g.id));
    if (
      ids.size !== value.groups.length ||
      new Set(value.selectedIds).size !== value.selectedIds.length ||
      value.selectedIds.some((id) => !ids.has(id))
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Change IDs must be distinct and selection must reference known groups.",
      });
  });
export type ArtworkChangeSet = z.infer<typeof artworkChangeSetSchema>;
export const artworkScopeSchema = z
  .object({
    mode: z.enum(["add", "replace"]),
    chapterIds: z.array(z.string().min(1)).min(1).max(2000),
    replacementTargets: z.array(artworkTargetSchema).max(36),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (
      new Set(v.chapterIds).size !== v.chapterIds.length ||
      new Set(v.replacementTargets.map(artworkTargetKey)).size !==
        v.replacementTargets.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Artwork scope must use distinct chapters and targets.",
      });
    if (
      (v.mode === "add" && v.replacementTargets.length) ||
      (v.mode === "replace" && !v.replacementTargets.length)
    )
      ctx.addIssue({
        code: "custom",
        message: "Choose artwork to replace, or use Add artwork.",
      });
  });
export type ArtworkScope = z.infer<typeof artworkScopeSchema>;
export function artworkTargetKey(target: ArtworkTarget) {
  return `${target.kind}:${target.id}`;
}
export function placementWriteTarget(
  write: ArtworkPlacementWrite,
): ArtworkTarget {
  return write.kind === "chapter"
    ? { kind: "chapter", id: write.chapterId }
    : write.kind === "sequence"
      ? { kind: "sequence", id: write.sequence.id }
      : { kind: "accent", id: write.accent.id };
}
export type ArtworkChangeSummary = {
  id: string;
  reason: string;
  kind: "added" | "modified" | "replaced";
  chapterIds: string[];
  before: ArtworkTarget[];
  after: ArtworkTarget[];
};

export function removeArtworkPlacement(
  project: StoryProject,
  target: ArtworkTarget,
) {
  if (target.kind === "chapter")
    project.chapters = project.chapters.map((c) =>
      c.id === target.id && c.type === "illustrated"
        ? { id: c.id, type: "prose", title: c.title, narrative: c.narrative }
        : c,
    );
  else if (target.kind === "sequence")
    project.visualSequences = project.visualSequences?.filter(
      (s) => s.id !== target.id,
    );
  else if (target.kind === "section" && project.presentation)
    project.presentation.sections = project.presentation.sections.filter(
      (s) => s.id !== target.id,
    );
  else if (target.kind === "design" && project.presentation)
    delete project.presentation.design;
  else if (target.kind === "accent")
    project.visualAccents = project.visualAccents?.filter(
      (a) => a.id !== target.id,
    );
}
export function writeArtworkPlacement(
  project: StoryProject,
  write: ArtworkPlacementWrite,
) {
  if (write.kind === "chapter") {
    const chapter = project.chapters.find((c) => c.id === write.chapterId);
    if (!chapter || !["prose", "illustrated"].includes(chapter.type))
      throw new Error(
        "Only prose or illustrated chapters can receive chapter artwork.",
      );
    const { kind, chapterId, ...artwork } = write;
    Object.assign(chapter, { type: "illustrated", ...artwork });
  } else if (write.kind === "sequence") {
    project.visualSequences ??= [];
    const index = project.visualSequences.findIndex(
      (s) => s.id === write.sequence.id,
    );
    if (index < 0)
      project.visualSequences.push(structuredClone(write.sequence));
    else project.visualSequences[index] = structuredClone(write.sequence);
  } else {
    project.visualAccents ??= [];
    const index = project.visualAccents.findIndex(
      (s) => s.id === write.accent.id,
    );
    if (index < 0) project.visualAccents.push(structuredClone(write.accent));
    else project.visualAccents[index] = structuredClone(write.accent);
  }
}
