import { z } from "zod";
import { sectionChapterIds } from "./compositionChanges.js";
import {
  sceneLayerSchema,
  sceneSchema,
  type SceneDefinition,
} from "./illustration.js";
import {
  visualSequenceSchema,
  validateSequenceSteps,
} from "./visualSequences.js";
import { visualAccentSchema } from "./visualAccents.js";
import type { StoryProject } from "./project.js";

const name = z.string().trim().min(1).max(200);
export const artworkSceneIdSchema = z.string().min(1).max(512);
export const artworkTargetSchema = z
  .object({
    kind: z.enum(["chapter", "sequence", "accent", "section", "design"]),
    id: z.string().min(1),
  })
  .strict();
export type ArtworkTarget = z.infer<typeof artworkTargetSchema>;
export const artworkOriginSchema = z
  .object({
    kind: z.enum(["authored", "supplied", "generated", "unknown"]),
    generationId: z.string().min(1).optional(),
  })
  .strict();
export type ArtworkOrigin = z.infer<typeof artworkOriginSchema>;
const authoringFields = {
  name,
  hidden: z.boolean().default(false),
  locked: z.boolean().default(false),
  origin: artworkOriginSchema.default({ kind: "unknown" }),
};
export const artworkLayerSchema = z.discriminatedUnion("kind", [
  sceneLayerSchema.options[0].extend(authoringFields),
  sceneLayerSchema.options[1].extend(authoringFields),
  sceneLayerSchema.options[2].extend(authoringFields),
]);
export type ArtworkLayer = z.infer<typeof artworkLayerSchema>;
export const artworkSceneSchema = sceneSchema
  .extend({
    id: artworkSceneIdSchema,
    name,
    origin: artworkOriginSchema.default({ kind: "unknown" }),
    layers: z.array(artworkLayerSchema).max(64),
    groups: z
      .array(
        z
          .object({
            id: z.string().min(1).max(100),
            name,
            layerIds: z.array(z.string().min(1)).min(1).max(64),
          })
          .strict(),
      )
      .max(64)
      .default([]),
  })
  .superRefine((scene, ctx) => {
    const ids = new Set(scene.layers.map((l) => l.id));
    if (ids.size !== scene.layers.length)
      ctx.addIssue({ code: "custom", message: "Layer IDs must be unique" });
    const members = new Set<string>();
    for (const group of scene.groups) {
      if (ids.has(group.id))
        ctx.addIssue({
          code: "custom",
          message: "Group IDs must be unique and distinct from layer IDs",
        });
      ids.add(group.id);
      for (const id of group.layerIds) {
        if (!scene.layers.some((l) => l.id === id) || members.has(id))
          ctx.addIssue({
            code: "custom",
            message: "Group members must reference layers in only one group",
          });
        members.add(id);
      }
    }
  });
export type ArtworkScene = z.infer<typeof artworkSceneSchema>;
export const artworkSequenceSchema = z
  .object({ ...visualSequenceSchema.shape })
  .omit({ scene: true })
  .extend({ sceneId: artworkSceneIdSchema })
  .superRefine(validateSequenceSteps);
export const artworkAccentSchema = visualAccentSchema
  .omit({ scene: true })
  .extend({ sceneId: artworkSceneIdSchema });
export type ArtworkSequence = z.infer<typeof artworkSequenceSchema>;
export type ArtworkAccent = z.infer<typeof artworkAccentSchema>;
export type ArtworkPlacement = {
  target: ArtworkTarget;
  sceneId: string;
  chapterIds: string[];
  alt: string;
  caption: string;
};
export function listArtworkPlacements(
  project: StoryProject,
): ArtworkPlacement[] {
  return [
    ...(project.presentation?.sections ?? []).map((s) => ({
      target: { kind: "section" as const, id: s.id },
      sceneId: s.sceneId ?? "",
      chapterIds: sectionChapterIds(project, s),
      alt: s.name,
      caption: "",
    })),
    ...project.chapters.flatMap((c) =>
      c.type === "illustrated"
        ? [
            {
              target: { kind: "chapter" as const, id: c.id },
              sceneId: c.sceneId,
              chapterIds: [c.id],
              alt: c.alt,
              caption: c.caption,
            },
          ]
        : [],
    ),
    ...(project.visualSequences ?? []).map((s) => ({
      target: { kind: "sequence" as const, id: s.id },
      sceneId: s.sceneId,
      chapterIds: s.steps.map((s) => s.chapterId),
      alt: s.alt,
      caption: s.caption,
    })),
    ...(project.visualAccents ?? []).map((a) => ({
      target: { kind: "accent" as const, id: a.id },
      sceneId: a.sceneId,
      chapterIds: [a.chapterId],
      alt: a.alt,
      caption: "",
    })),
  ];
}
export function resolveArtworkScene(
  project: StoryProject,
  target: ArtworkTarget,
): ArtworkScene {
  const placement = listArtworkPlacements(project).find(
    (p) => p.target.kind === target.kind && p.target.id === target.id,
  );
  const scene = project.artworkScenes.find((s) => s.id === placement?.sceneId);
  if (!scene) throw new Error(`Artwork not found: ${target.kind} ${target.id}`);
  return scene;
}
/** Exact projection into the existing renderer contract. */
export function renderArtworkScene(scene: ArtworkScene): SceneDefinition {
  const { id, name, origin, groups, layers, ...geometry } = scene;
  return {
    ...geometry,
    layers: layers.map((layer) => {
      const { name, hidden, locked, origin, ...renderable } = layer;
      return {
        ...renderable,
        opacity: hidden ? 0 : renderable.opacity,
        keyframes: hidden
          ? renderable.keyframes.map((k) => ({ ...k, opacity: 0 }))
          : renderable.keyframes,
      };
    }),
  };
}
