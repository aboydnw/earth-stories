import { z } from "zod";
import { artworkSceneSchema, artworkTargetSchema } from "./artwork.js";
import { artworkChangeSchema } from "./artworkChanges.js";
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/);
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const text = z.string().trim().min(1).max(2000);
export const sceneIntentSchema = z
  .object({
    id,
    changeId: id,
    sceneId: id,
    name: text,
    subject: text,
    purpose: text,
    sourceIds: z.array(z.string().min(1)).max(64),
    composition: text,
    motion: text,
  })
  .strict();
export const derivativeRequestSchema = z
  .object({
    id: id.max(72),
    sourceId: z.string().min(1),
    name: z.string().min(1).max(200),
    prompt: z.string().min(1).max(12000),
  })
  .strict();
export type DerivativeRequest = z.infer<typeof derivativeRequestSchema>;
export const storyTreatmentSchema = z
  .object({
    version: z.literal(1),
    direction: text,
    derivatives: z.array(derivativeRequestSchema).max(6).optional(),
    palette: z.enum(["estuary", "clay", "alpine"]),
    newStory: z
      .object({
        title: text,
        description: z.string().max(4000),
        chapters: z
          .array(
            z
              .object({ id, title: text, narrative: z.string().max(20000) })
              .strict(),
          )
          .min(1)
          .max(40),
      })
      .strict()
      .nullable(),
    intents: z.array(sceneIntentSchema).max(12),
    groups: z
      .array(artworkChangeSchema.omit({ scenes: true }))
      .min(1)
      .max(12),
    coverage: z
      .array(
        z
          .object({
            chapterId: z.string().min(1),
            reason: text,
            changeIds: z.array(id).max(12),
          })
          .strict(),
      )
      .max(2000),
  })
  .strict();
export const sceneBuildResultSchema = z
  .object({
    intentId: id,
    scene: artworkSceneSchema,
    alt: z.string().max(2000),
    caption: z.string().max(2000),
  })
  .strict();
export const reviewFindingSchema = z
  .object({
    id,
    sceneId: z.string().min(1).max(512).nullable(),
    target: artworkTargetSchema,
    layerIds: z.array(z.string().min(1)).max(64),
    frameIds: z.array(id).min(1).max(100),
    category: z.enum([
      "subject",
      "style",
      "readability",
      "duplication",
      "crop",
      "motion",
      "facts",
    ]),
    severity: z.enum(["high", "medium", "low"]),
    observation: text,
    correction: text,
  })
  .strict();
export const visualReviewSchema = z
  .object({
    findings: z.array(reviewFindingSchema).max(100),
    inspectedFrameIds: z.array(id).min(1).max(200),
  })
  .strict();
export const workflowPhaseSchema = z.enum([
  "inspecting",
  "directing",
  "building",
  "rendering",
  "reviewing",
  "revising",
  "assembling",
  "complete",
]);
export const workflowBudgetSchema = z
  .object({
    startedAt: z.number().finite().nonnegative(),
    calls: z.number().int().min(0).max(36),
    structuralRepairs: z.number().int().min(0).max(2),
    visualRevisions: z
      .record(id, z.number().int().min(0).max(1))
      .refine((v) => Object.values(v).reduce((a, b) => a + b, 0) <= 4),
  })
  .strict();
export const workflowAttemptSchema = z
  .object({
    id,
    runId: id,
    role: z.enum(["director", "builder", "reviewer"]),
    intentId: id.optional(),
    state: z.enum(["reserved", "complete", "failed"]),
    usage: z
      .record(z.string().max(100), z.number().finite().nonnegative())
      .nullable(),
  })
  .strict();
export const reviewFrameSchema = z
  .object({
    id,
    target: artworkTargetSchema,
    view: z.enum(["desktop", "mobile"]),
    mode: z.enum(["motion-sheet", "still", "overview"]),
    progress: z.array(z.number().min(0).max(1)).min(1).max(5),
    artifactDigest: digest,
    path: z.string().regex(/^previews\/[a-f0-9]{64}\.png$/),
  })
  .strict();
export const renderReceiptSchema = z
  .object({
    targets: z.array(artworkTargetSchema).max(36).optional(),
    candidateDigest: digest,
    rendererDigest: digest,
    sceneDigests: z.record(z.string().max(512), digest),
    frames: z.array(reviewFrameSchema).max(200),
    unavailable: z
      .array(z.object({ target: artworkTargetSchema, reason: text }).strict())
      .max(200),
  })
  .strict();
export const workflowSummarySchema = z
  .object({
    previews: z.array(reviewFrameSchema).max(200).optional(),
    phase: workflowPhaseSchema,
    scenesComplete: z.number().int().min(0).max(12),
    sceneCount: z.number().int().min(0).max(12),
    sceneName: z.string().max(200).optional(),
    reviewStatus: z.enum(["pending", "complete", "incomplete"]),
    reviewedDigest: digest.optional(),
    findings: z.array(reviewFindingSchema).max(200),
    notes: z.array(z.string().max(2000)).max(200),
    calls: z.number().int().nonnegative(),
    usage: z.record(z.string(), z.number().finite().nonnegative()),
    unknownUsage: z.number().int().nonnegative(),
  })
  .strict();
export const artworkWorkflowCheckpointSchema = z
  .object({
    workflowVersion: z.literal(1),
    runId: id,
    sourceDigest: digest,
    referenceDigest: digest,
    rendererDigest: digest,
    promptDigest: digest,
    accountId: z.string().min(1).max(500),
    modelId: z.string().min(1).max(200),
    phase: workflowPhaseSchema,
    budget: workflowBudgetSchema,
    attempts: z.array(workflowAttemptSchema).max(3600),
    treatment: storyTreatmentSchema.nullable(),
    sceneDigests: z.record(id, digest).default({}),
    scenes: z
      .record(id, sceneBuildResultSchema)
      .refine((v) => Object.keys(v).length <= 12),
    receipts: z.array(renderReceiptSchema).max(30),
    reviews: z
      .record(
        z.string().regex(/^(?:[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}|_story)$/),
        visualReviewSchema,
      )
      .refine((v) => Object.keys(v).length <= 13),
    error: z
      .enum(["interrupted", "model", "validation", "capture", "budget"])
      .nullable(),
  })
  .strict();
export type SceneIntent = z.infer<typeof sceneIntentSchema>;
export type StoryTreatment = z.infer<typeof storyTreatmentSchema>;
export type SceneBuildResult = z.infer<typeof sceneBuildResultSchema>;
export type ReviewFinding = z.infer<typeof reviewFindingSchema>;
export type VisualReview = z.infer<typeof visualReviewSchema>;
export type WorkflowPhase = z.infer<typeof workflowPhaseSchema>;
export type WorkflowBudget = z.infer<typeof workflowBudgetSchema>;
export type WorkflowAttempt = z.infer<typeof workflowAttemptSchema>;
export type ReviewFrame = z.infer<typeof reviewFrameSchema>;
export type RenderReceipt = z.infer<typeof renderReceiptSchema>;
export type WorkflowSummary = z.infer<typeof workflowSummarySchema>;
export type ArtworkWorkflowCheckpoint = z.infer<
  typeof artworkWorkflowCheckpointSchema
>;
