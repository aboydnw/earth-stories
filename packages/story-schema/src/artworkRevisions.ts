import { z } from "zod";
import { presentationSectionSchema, storyDesignSchema } from "./composition.js";
import { artworkSceneSchema, artworkTargetSchema } from "./artwork.js";
import { artworkPlacementWriteSchema } from "./artworkChanges.js";
import {
  artworkIllustratedChapterSchema,
  type StoryProject,
} from "./project.js";
export const artworkRevisionValuesSchema = z
  .object({
    scenes: z.array(artworkSceneSchema).max(48),
    sections: z.array(presentationSectionSchema).optional(),
    design: storyDesignSchema.nullable().optional(),
    presentationPresent: z.boolean().optional(),
    affectedChapterIds: z.array(z.string()).optional(),
    placements: z.array(artworkPlacementWriteSchema).max(48),
    chapterText: z
      .array(z.object({ id: z.string(), narrative: z.string() }).strict())
      .max(24),
    chapterTypes: z
      .array(
        z
          .object({ id: z.string(), type: z.enum(["prose", "illustrated"]) })
          .strict(),
      )
      .max(48),
    insertedChapters: z
      .array(artworkIllustratedChapterSchema)
      .max(12)
      .default([]),
  })
  .strict();
export const artworkRevisionIdSchema = z.string().regex(/^[a-f0-9]{32}$/);
export const artworkRevisionSchema = z
  .object({
    version: z.literal(1),
    id: artworkRevisionIdSchema,
    sourceDigest: z.string().regex(/^[a-f0-9]{64}$/),
    candidateDigest: z.string().regex(/^[a-f0-9]{64}$/),
    status: z.enum(["pending", "committed"]),
    targets: z.array(artworkTargetSchema).min(1).max(36),
    before: artworkRevisionValuesSchema,
    after: artworkRevisionValuesSchema,
  })
  .strict();
export type ArtworkRevisionValues = z.infer<typeof artworkRevisionValuesSchema>;
export type ArtworkRevision = z.infer<typeof artworkRevisionSchema>;
export type ArtworkRestore =
  | { kind: "restore"; project: StoryProject }
  | {
      kind: "copy-only";
      scene: z.infer<typeof artworkSceneSchema>;
      reason: string;
    };
export type ArtworkRevisionSummary = {
  id: string;
  targets: z.infer<typeof artworkTargetSchema>[];
  afterTargets?: z.infer<typeof artworkTargetSchema>[];
  chapterIds: string[];
  previousSceneNames: string[];
};
