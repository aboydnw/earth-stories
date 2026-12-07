import { z } from "zod";
/** Non-content adapter metadata: stable block identities and text boundaries only. */
export const contentBindingSchema = z
  .object({
    chapterId: z.string().min(1),
    blocks: z
      .array(
        z
          .object({
            id: z.string().min(1),
            kind: z.enum(["text", "media"]),
            length: z.number().int().nonnegative(),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();
export type ContentBinding = z.infer<typeof contentBindingSchema>;
