import { hasDesignChange } from "@earth-stories/story-schema";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  storyTreatmentSchema,
  sceneBuildResultSchema,
  visualReviewSchema,
  storyProjectSchema,
  createArtworkScene,
  sceneSchema,
  vectorScenePalettes,
  placementWriteTarget,
  type ArtworkWorkflowCheckpoint,
  type WorkflowSummary,
  type StoryBrief,
  type GeneratedAsset,
  type StoryProject,
  type ArtworkChangeSet,
  type GenerationCandidate,
  type SceneBuildResult,
  type RenderReceipt,
  type VisualReview,
} from "@earth-stories/story-schema";
import { digestBytes } from "./candidate.js";
import {
  buildArtworkCandidate,
  validateArtworkDeliverables,
} from "./artwork-changes.js";
import { suppliedSource } from "./supplied-artwork.js";
import {
  directorRequest,
  builderRequest,
  reviewerRequest,
  assertSceneScope,
  assertTreatmentScope,
  assertReviewScope,
  promptDigest,
} from "./artwork-roles.js";
import {
  reserveWorkflowCall,
  reserveStructuralRepair,
  reserveVisualRevision,
} from "./workflow-budget.js";
import {
  workflowReferenceThumbnails,
  type ArtworkContext,
} from "./artwork-tools.js";
import type { WorkflowSession, RoleRequest } from "./structured-model.js";
import type { WorkflowStore } from "./workflow-store.js";
import type { ArtworkReviewRenderer } from "./artwork-review-renderer.js";
export function workflowSummary(
  c: ArtworkWorkflowCheckpoint,
  reviewStatus: WorkflowSummary["reviewStatus"] = "pending",
  reviewedDigest?: string,
  notes: string[] = [],
): WorkflowSummary {
  const usage: Record<string, number> = {};
  let unknownUsage = 0;
  for (const a of c.attempts) {
    if (!a.usage) unknownUsage++;
    else
      for (const [k, v] of Object.entries(a.usage))
        usage[k] = (usage[k] ?? 0) + v;
  }
  return {
    previews: c.receipts.flatMap((r) => r.frames).slice(0, 200),
    phase: c.phase,
    scenesComplete: Object.keys(c.scenes).length,
    sceneCount: c.treatment?.intents.length ?? 0,
    reviewStatus,
    ...(reviewedDigest ? { reviewedDigest } : {}),
    findings: Object.values(c.reviews)
      .flatMap((r) => r.findings)
      .slice(0, 200),
    notes,
    calls: c.attempts.length,
    usage,
    unknownUsage,
  };
}
export function workflowBase(
  t: NonNullable<ArtworkWorkflowCheckpoint["treatment"]>,
  jobId: string,
  createdAt: string,
  assets: GeneratedAsset[],
): StoryProject {
  if (!t.newStory) throw Error("New narrative is missing.");
  return storyProjectSchema.parse({
    schema: "earth-stories/project/v4",
    id: `story-${jobId}`,
    metadata: {
      title: t.newStory.title,
      description: t.newStory.description,
      author: null,
      created: createdAt,
      updated: createdAt,
    },
    publication: {
      profile: "custom",
      theme: "editorial",
      palette: vectorScenePalettes[t.palette],
    },
    basemap: {
      id: "neutral",
      label: "Neutral",
      styleUrl: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
      attribution: null,
    },
    sources: assets.map(suppliedSource),
    chapters: t.newStory.chapters.map((c) => ({ ...c, type: "prose" })),
    artworkScenes: [],
    dataAssets: [],
  });
}
export async function runArtworkWorkflow(
  input: {
    brief: StoryBrief;
    context: ArtworkContext;
    jobId: string;
    createdAt: string;
    assets: GeneratedAsset[];
  },
  deps: {
    session: WorkflowSession;
    renderer: ArtworkReviewRenderer;
    store: WorkflowStore;
    now: () => number;
    progress?: (summary: WorkflowSummary) => Promise<void>;
    derivative?: (
      request: import("@earth-stories/story-schema").DerivativeRequest,
      signal: AbortSignal,
    ) => Promise<GeneratedAsset>;
  },
  callerSignal: AbortSignal,
) {
  const signal = AbortSignal.any([callerSignal, AbortSignal.timeout(900000)]),
    startedAt = deps.now();
  const capability = await deps.renderer.capability(signal);
  if (!capability.available)
    throw Error(capability.reason ?? "Artwork capture unavailable.");
  input = {
    ...input,
    context: {
      ...input.context,
      imageEditing: Boolean(deps.session.imageEditing && deps.derivative),
      references: await workflowReferenceThumbnails(input.context.references),
    },
  };
  signal.throwIfAborted();
  const rendererDigest = await deps.renderer.fingerprint(signal),
    sourceDigest = digestBytes(JSON.stringify(input.context.project)),
    referenceDigest = digestBytes(JSON.stringify(input.context.references));
  const old = await deps.store.read(),
    session = deps.session,
    effectivePromptDigest = digestBytes(
      promptDigest +
        JSON.stringify(input.brief) +
        String(input.context.imageEditing),
    );
  const reuse =
    old &&
    old.sourceDigest === sourceDigest &&
    old.referenceDigest === referenceDigest &&
    old.rendererDigest === rendererDigest &&
    old.promptDigest === effectivePromptDigest &&
    Object.entries(old.scenes).every(
      ([id, s]) => old.sceneDigests[id] === digestBytes(JSON.stringify(s)),
    ) &&
    old.accountId === session.accountId &&
    old.modelId === session.modelId;
  const c: ArtworkWorkflowCheckpoint = {
    workflowVersion: 1,
    runId: randomUUID(),
    sourceDigest,
    referenceDigest,
    rendererDigest,
    promptDigest: effectivePromptDigest,
    accountId: session.accountId,
    modelId: session.modelId,
    phase: "inspecting",
    budget: { startedAt, calls: 0, structuralRepairs: 0, visualRevisions: {} },
    attempts: old?.attempts ?? [],
    treatment: reuse ? old.treatment : null,
    sceneDigests: {},
    scenes: reuse ? old.scenes : {},
    receipts: [],
    reviews: {},
    error: null,
  };
  if (c.attempts.length > 3564)
    throw Error(
      "This job reached its retry history limit. Start a new generation.",
    );
  const persist = async () => {
    signal.throwIfAborted();
    c.sceneDigests = Object.fromEntries(
      Object.entries(c.scenes).map(([id, s]) => [
        id,
        digestBytes(JSON.stringify(s)),
      ]),
    );
    await deps.store.write(c);
    await deps.progress?.(workflowSummary(c));
  };
  const stage = async (phase: ArtworkWorkflowCheckpoint["phase"]) => {
    c.phase = phase;
    await persist();
  };
  async function invoke<T>(
    req: RoleRequest,
    schema: z.ZodType<T>,
    validate: (value: T) => void,
    intentId?: string,
  ): Promise<T> {
    let request = req;
    for (;;) {
      signal.throwIfAborted();
      c.budget = reserveWorkflowCall(c.budget, deps.now());
      const attempt: ArtworkWorkflowCheckpoint["attempts"][number] = {
        id: randomUUID(),
        runId: c.runId,
        role: req.role,
        ...(intentId ? { intentId } : {}),
        state: "reserved",
        usage: null,
      };
      c.attempts.push(attempt);
      await persist();
      let response;
      try {
        response = await session.model.invoke(request, signal);
        attempt.state = "complete";
        attempt.usage = response.usage;
        await deps.store.write(c);
        session.assertCurrent?.();
        signal.throwIfAborted();
      } catch (error) {
        attempt.state = "failed";
        await deps.store.write(c);
        throw error;
      }
      try {
        const output = schema.parse(JSON.parse(response.text));
        validate(output);
        return output;
      } catch (error) {
        c.budget = reserveStructuralRepair(c.budget);
        await persist();
        request = {
          ...req,
          instructions:
            req.instructions +
            " Repair only this role's response. Validation: " +
            String(error).slice(0, 2000),
        };
      }
    }
  }
  let candidate: GenerationCandidate | undefined,
    changes: ArtworkChangeSet | undefined,
    base: StoryProject | undefined;
  const notes: string[] = [];
  try {
    await persist();
    if (!c.treatment) {
      await stage("directing");
      c.treatment = await invoke(
        directorRequest(input.brief, input.context),
        storyTreatmentSchema,
        (t) => assertTreatmentScope(t, input.context),
      );
      await persist();
    }
    if (
      !input.context.imageEditing &&
      input.context.references.some((r) => r.artwork?.allowDerivatives)
    )
      input.context.warnings.push(
        "Generative image editing is unavailable on this AI connection. This proposal uses reference-led styling, vectors and any supplied image layers; it does not contain newly edited raster artwork.",
      );
    const t = c.treatment;
    assertTreatmentScope(t, input.context);
    for (const request of t.derivatives ?? []) {
      if (!deps.derivative || !deps.session.imageEditing)
        throw Error("Image editing is unavailable.");
      const asset = await deps.derivative(request, signal);
      signal.throwIfAborted();
      input.assets = [...input.assets.filter((a) => a.id !== asset.id), asset];
    }
    base =
      input.context.project ??
      workflowBase(t, input.jobId, input.createdAt, input.assets);
    const scope = input.context.scope ?? {
      mode: "add" as const,
      chapterIds: base.chapters.map((c) => c.id),
      replacementTargets: [],
    };
    function assemble(partial: boolean) {
      const groups = t.groups.map((g) => ({
        ...g,
        scenes: t.intents
          .filter((i) => i.changeId === g.id)
          .map((i) => {
            let result = Object.hasOwn(c.scenes, i.id)
              ? c.scenes[i.id]
              : undefined;
            if (!result) {
              if (!partial) throw Error("Artwork construction is incomplete.");
              result = {
                intentId: i.id,
                scene: createArtworkScene(
                  sceneSchema.parse({
                    width: 1000,
                    height: 600,
                    layers: [
                      {
                        id: "pending",
                        kind: "path",
                        pathData: "M 0 0 L 1 0 L 1 1 Z",
                      },
                    ],
                  }),
                  i.sceneId,
                  i.name,
                ),
                alt: "",
                caption: "",
              };
            }
            assertSceneScope(result, i);
            return result.scene;
          }),
      }));
      const changes: ArtworkChangeSet = {
        version: 1,
        sourceDigest: digestBytes(JSON.stringify(base)),
        groups,
        selectedIds: groups.map((g) => g.id),
      };
      let candidate = buildArtworkCandidate(
        base!,
        changes,
        scope,
        input.assets,
        input.context.warnings,
      );
      // A new project's base declares every supplied source. Retain those files even
      // when the chosen composition uses only some of the prepared layers.
      if (!input.context.project) {
        const data = {
          project: candidate.project,
          assets: input.assets,
          warnings: candidate.warnings,
        };
        candidate = { ...data, digest: digestBytes(JSON.stringify(data)) };
      }
      return { changes, candidate };
    }
    // Validate all proposed placement/removal/text boundaries before giving a builder any authority.
    assemble(true);
    for (const intent of t.intents) {
      signal.throwIfAborted();
      if (Object.hasOwn(c.scenes, intent.id))
        assertSceneScope(c.scenes[intent.id]!, intent);
      else {
        await stage("building");
        const result = await invoke(
          builderRequest(
            input.brief,
            input.context,
            t,
            intent,
            Object.values(c.scenes),
          ),
          sceneBuildResultSchema,
          (r) => assertSceneScope(r, intent),
          intent.id,
        );
        c.scenes[intent.id] = stamp(result);
        await persist();
      }
      const group = t.groups.find((g) => g.id === intent.changeId)!,
        targets = [
          ...(group.presentation?.sections
            .filter((s) => s.sceneId === intent.sceneId)
            .map((s) => ({ kind: "section" as const, id: s.id })) ?? []),
          ...group.placements
            .filter(
              (p) =>
                (p.kind === "chapter"
                  ? p.sceneId
                  : p.kind === "sequence"
                    ? p.sequence.sceneId
                    : p.accent.sceneId) === intent.sceneId,
            )
            .map(placementWriteTarget),
          ...group.insertedChapters
            .filter((x) => x.chapter.sceneId === intent.sceneId)
            .map((x) => ({ kind: "chapter" as const, id: x.chapter.id })),
        ];
      if (!targets.length) throw Error("Every scene must have a placement.");
      async function inspect() {
        await stage("rendering");
        const draft = assemble(true).candidate,
          receipt = await deps.renderer.render(
            { candidate: draft, targets, sourceContext: input.context },
            signal,
          );
        validateReceipt(receipt, draft, rendererDigest);
        c.receipts = c.receipts.filter(
          (r) =>
            !r.frames.some((f) =>
              targets.some(
                (t) => t.kind === f.target.kind && t.id === f.target.id,
              ),
            ),
        );
        c.receipts.push(receipt);
        await persist();
        await stage("reviewing");
        const scenes = draft.project.artworkScenes,
          review = await invoke(
            reviewerRequest(
              input.brief,
              t,
              receipt,
              await Promise.all(
                receipt.frames.map((f) => deps.renderer.image(f)),
              ),
              scenes,
              input.context,
            ),
            visualReviewSchema,
            (r) => assertReviewScope(r, receipt, scenes),
            intent.id,
          );
        c.reviews[intent.id] = review;
        await persist();
        return review;
      }
      try {
        const review = await inspect();
        if (review.findings.some((f) => f.severity === "high")) {
          try {
            c.budget = reserveVisualRevision(c.budget, intent.id);
          } catch {
            notes.push(
              `Revision budget reached for ${intent.name}; findings remain unresolved.`,
            );
            continue;
          }
          await stage("revising");
          const previous = c.scenes[intent.id]!,
            expectedDigest = digestBytes(JSON.stringify(previous.scene));
          const revised = await invoke(
            builderRequest(
              input.brief,
              input.context,
              t,
              intent,
              Object.values(c.scenes),
              { previous, expectedDigest, review },
            ),
            sceneBuildResultSchema,
            (r) => {
              if (
                digestBytes(JSON.stringify(c.scenes[intent.id]!.scene)) !==
                expectedDigest
              )
                throw Error("Staged revision digest changed.");
              assertSceneScope(r, intent);
            },
            intent.id,
          );
          c.scenes[intent.id] = stamp(revised);
          delete c.reviews[intent.id];
          await persist();
          await inspect();
        }
      } catch (error) {
        signal.throwIfAborted();
        // The current scene is already structurally valid. A review failure must
        // not prevent later scenes from being built; their builder failures still
        // propagate above, and final assembly requires every scene.
        notes.push(
          "Visual review incomplete: preview or review could not finish within this run. Retry or inspect the artwork yourself.",
        );
      }
    }
    await stage("assembling");
    ({ candidate, changes } = assemble(false));
    validateArtworkDeliverables(changes.groups, input.brief, input.assets);
    const targets: import("@earth-stories/story-schema").ArtworkTarget[] =
      changes.groups.flatMap((g) => [
        ...(g.presentation?.sections
          .filter((s) => s.sceneId)
          .map((s) => ({ kind: "section" as const, id: s.id })) ?? []),
        ...g.placements.map(placementWriteTarget),
        ...g.insertedChapters.map((c) => ({
          kind: "chapter" as const,
          id: c.chapter.id,
        })),
      ]);
    if (
      changes.groups.some((g) => hasDesignChange(g.presentation)) ||
      (!targets.length && changes.groups.some((g) => g.presentation))
    )
      targets.push({ kind: "design", id: "story" });
    try {
      await stage("rendering");
      const receipt = await deps.renderer.render(
        { candidate, targets, sourceContext: input.context, overview: true },
        signal,
      );
      validateReceipt(receipt, candidate, rendererDigest);
      c.receipts.push(receipt);
      await persist();
      await stage("reviewing");
      c.reviews._story = await invoke(
        reviewerRequest(
          input.brief,
          t,
          receipt,
          await Promise.all(receipt.frames.map((f) => deps.renderer.image(f))),
          candidate.project.artworkScenes,
          input.context,
        ),
        visualReviewSchema,
        (r) => assertReviewScope(r, receipt, candidate!.project.artworkScenes),
      );
      await persist();
    } catch (error) {
      signal.throwIfAborted();
      notes.push(
        "This artwork combination has not completed a whole-story visual review.",
      );
    }
    notes.push(
      ...c.receipts.flatMap((r) => r.unavailable.map((u) => u.reason)),
    );
    c.phase = "complete";
    await persist();
    const status =
      notes.length || Object.keys(c.reviews).length !== t.intents.length + 1
        ? "incomplete"
        : "complete";
    const summary = workflowSummary(
      c,
      status,
      candidate.digest,
      [...new Set(notes)].slice(0, 200),
    );
    await deps.progress?.(summary);
    return { candidate, changes, base, summary, receipts: c.receipts };
  } catch (error) {
    c.error = signal.aborted ? "interrupted" : "validation";
    await deps.store.write(c);
    throw error;
  }
  function stamp(result: SceneBuildResult): SceneBuildResult {
    return {
      ...result,
      scene: {
        ...result.scene,
        origin: { kind: "generated", generationId: input.jobId },
        layers: result.scene.layers.map((l) => ({
          ...l,
          origin:
            l.kind === "image" &&
            input.assets.find((a) => a.id === l.sourceId)?.origin !==
              "derivative"
              ? { kind: "supplied" }
              : { kind: "generated", generationId: input.jobId },
        })),
      },
    };
  }
}
export function validateReceipt(
  receipt: RenderReceipt,
  candidate: GenerationCandidate,
  rendererDigest: string,
) {
  if (
    receipt.candidateDigest !== candidate.digest ||
    receipt.rendererDigest !== rendererDigest ||
    !receipt.frames.length
  )
    throw Error("Stale or empty rendered review receipt.");
  for (const [id, digest] of Object.entries(receipt.sceneDigests))
    if (
      digestBytes(
        JSON.stringify(
          candidate.project.artworkScenes.find((s) => s.id === id),
        ),
      ) !== digest
    )
      throw Error("Review scene digest changed.");
}
