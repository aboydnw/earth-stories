import { z } from "zod";
import { storyPresentationSchema } from "./composition.js";
import { publicationSceneSchema } from "./illustration.js";
export const publicationPresentationSchema = storyPresentationSchema
  .extend({
    content: z.array(
      z.discriminatedUnion("kind", [
        z
          .object({
            id: z.string().min(1),
            chapterId: z.string().min(1),
            kind: z.literal("text"),
            start: z.number().int().nonnegative(),
            end: z.number().int().nonnegative(),
          })
          .strict(),
        z
          .object({
            id: z.string().min(1),
            chapterId: z.string().min(1),
            kind: z.literal("media"),
          })
          .strict(),
      ]),
    ),
    scenes: z.array(
      z
        .object({
          id: z.string().min(1),
          name: z.string(),
          scene: publicationSceneSchema,
        })
        .strict(),
    ),
  })
  .strict();
export type PublicationPresentation = z.infer<
  typeof publicationPresentationSchema
>;
