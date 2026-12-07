import { z } from "zod";
import { readerPaletteSchema } from "./illustration.js";
const id = z.string().min(1).max(512);
export const storyDesignSchema = z
  .object({
    palette: readerPaletteSchema.optional(),
    font: z.enum(["system", "serif"]).default("serif"),
    density: z
      .enum(["compact", "comfortable", "spacious"])
      .default("comfortable"),
    surface: z.enum(["plain", "paper"]).default("plain"),
    panel: z.enum(["solid", "soft", "none"]).default("solid"),
    textWidth: z.number().min(35).max(80).default(62),
  })
  .strict();
export const presentationStepSchema = z
  .object({
    id,
    contentIds: z.array(id).min(1).max(2000),
    sceneProgress: z.number().finite().min(0).max(1),
    mediaPlacement: z.enum(["inline", "stage"]),
  })
  .strict();
export const presentationSectionSchema = z
  .object({
    id,
    name: z.string().trim().min(1).max(200),
    layout: z.enum(["flow", "side-by-side", "overlay"]),
    sceneId: id.nullable(),
    transition: z.enum(["cut", "fade", "reveal"]),
    mobileLayout: z.enum(["stacked", "overlay"]),
    steps: z.array(presentationStepSchema).min(1).max(200),
  })
  .strict();
export const storyPresentationSchema = z
  .object({
    version: z.literal(1),
    design: storyDesignSchema.optional(),
    sections: z.array(presentationSectionSchema).max(100),
  })
  .strict();
export type StoryDesign = z.infer<typeof storyDesignSchema>;
export type StoryPresentation = z.infer<typeof storyPresentationSchema>;
export type PresentationSection = z.infer<typeof presentationSectionSchema>;
export type PresentationStep = z.infer<typeof presentationStepSchema>;
