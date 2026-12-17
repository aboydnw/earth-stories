import { z } from "zod";
const frameSchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1).max(100),
});
const comparisonSchema = z
  .object({
    leftFrameId: z.string().min(1),
    rightFrameId: z.string().min(1),
    position: z.number().min(0).max(1),
  })
  .strict();
const timelineFields = {
  initialFrameId: z.string().min(1),
  comparison: comparisonSchema.optional(),
};
function validateTimeline(
  value: {
    frames: Array<{ id: string }>;
    initialFrameId: string;
    comparison?: z.infer<typeof comparisonSchema>;
  },
  references: string[],
  ctx: z.RefinementCtx,
) {
  const ids = value.frames.map((f) => f.id);
  if (
    new Set(ids).size !== ids.length ||
    new Set(references).size !== references.length
  )
    ctx.addIssue({
      code: "custom",
      message: "Each timeline frame must have a unique ID and raster",
      path: ["frames"],
    });
  if (!ids.includes(value.initialFrameId))
    ctx.addIssue({
      code: "custom",
      message: "The initial frame must exist",
      path: ["initialFrameId"],
    });
  const c = value.comparison;
  if (
    c &&
    (!ids.includes(c.leftFrameId) ||
      !ids.includes(c.rightFrameId) ||
      c.leftFrameId === c.rightFrameId)
  )
    ctx.addIssue({
      code: "custom",
      message: "Choose two distinct comparison frames",
      path: ["comparison"],
    });
}
export const rasterTimelineSchema = z
  .object({
    ...timelineFields,
    frames: z
      .array(frameSchema.extend({ sourceId: z.string().min(1) }).strict())
      .min(2)
      .max(64),
  })
  .strict()
  .superRefine((v, c) =>
    validateTimeline(
      v,
      v.frames.map((f) => f.sourceId),
      c,
    ),
  );
export const publishedRasterTimelineSchema = z
  .object({
    ...timelineFields,
    frames: z
      .array(frameSchema.extend({ assetId: z.string().min(1) }).strict())
      .min(2)
      .max(64),
  })
  .strict()
  .superRefine((v, c) =>
    validateTimeline(
      v,
      v.frames.map((f) => f.assetId),
      c,
    ),
  );
export type RasterTimeline = z.infer<typeof rasterTimelineSchema>;
export type PublishedRasterTimeline = z.infer<
  typeof publishedRasterTimelineSchema
>;
export function mapReferencedSourceIds(chapter: {
  sourceId?: string | null;
  overlaySourceIds?: string[];
  rasterTimeline?: RasterTimeline;
}): string[] {
  return [
    ...new Set([
      ...(chapter.sourceId ? [chapter.sourceId] : []),
      ...(chapter.overlaySourceIds ?? []),
      ...(chapter.rasterTimeline?.frames.map((f) => f.sourceId) ?? []),
    ]),
  ];
}
export function publishRasterTimeline(
  timeline: RasterTimeline | undefined,
): PublishedRasterTimeline | undefined {
  if (!timeline) return undefined;
  return {
    ...timeline,
    frames: timeline.frames.map(({ sourceId, ...frame }) => ({
      ...frame,
      assetId: sourceId,
    })),
  };
}
