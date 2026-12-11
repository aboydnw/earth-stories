import { prepareDerivative } from "./artwork-derivatives.js";
import { runArtworkWorkflow, workflowSummary } from "./artwork-workflow.js";
import { inspectArtworkContext } from "./artwork-tools.js";
import { workflowStore } from "./workflow-store.js";
import {
  BrowserArtworkReviewRenderer,
  reviewArtifactStore,
  type ArtworkReviewRenderer,
} from "./artwork-review-renderer.js";
import type { GenerationCandidate } from "@earth-stories/story-schema";
import {
  buildArtworkCandidate,
  validateArtworkScope,
  validateArtworkDeliverables,
  compareArtworkChanges,
} from "./artwork-changes.js";
import { migrateGenerationJob } from "./job-migration.js";
import {
  prepareSuppliedArtwork,
  validateSuppliedSources,
} from "./supplied-artwork.js";
import { assembleEnhancement } from "./enhancement.js";
import {
  safeSourcePath,
  enhancementContext,
  verifySourceFiles,
  type EnhancementSnapshot,
} from "./enhancement-context.js";
import { randomUUID } from "node:crypto";
import {
  lstat,
  mkdir,
  open,
  readFile,
  readdir,
  realpath,
  rename,
  rm,
} from "node:fs/promises";
import { dirname, join, relative, isAbsolute } from "node:path";
import {
  ProjectStore,
  createArtworkRevision,
} from "@earth-stories/project-store";
import { compileProject } from "@earth-stories/publisher/compile";
import {
  generationJobSchema,
  artworkScopeSchema,
  artworkChangeSetSchema,
  storyBriefSchema,
  referenceInputSchema,
  generationPlanIssues,
  wholeStoryVisualTreatmentIssue,
  storyPlanSchema,
  storyProjectSchema,
  listArtworkPlacements,
  artworkTargetKey,
  type GenerationJob,
  type GenerationProvider,
  type StoryBrief,
  type PreparedReference,
} from "@earth-stories/story-schema";
import { prepareReferences } from "./reference-inputs.js";
import { assembleCandidate, digestBytes } from "./candidate.js";
const activeStages = new Set([
  "queued",
  "planning",
  "illustrating",
  "assembling",
  "validating",
]);
async function atomic(path: string, value: unknown) {
  const temporary = `${path}.${randomUUID()}.tmp`;
  const file = await open(temporary, "wx", 0o600);
  try {
    await file.writeFile(
      value instanceof Uint8Array ? value : JSON.stringify(value),
    );
    await file.sync();
  } finally {
    await file.close();
  }
  try {
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}
export class GenerationJobs {
  readonly root: string;
  private readonly locks = new Map<string, Promise<unknown>>();
  private running: {
    id: string;
    controller: AbortController;
    promise: Promise<void>;
  } | null = null;
  private starting = false;
  private startController: AbortController | null = null;
  private startDone: Promise<void> | null = null;
  private closed = false;
  private realRoot: string | null = null;
  constructor(
    private readonly store: ProjectStore,
    readonly provider: GenerationProvider,
    private readonly workflowOptions?: {
      viewerDirectory: string;
      renderer?: (id: string) => ArtworkReviewRenderer;
    },
  ) {
    this.root = join(store.root, ".generation");
  }
  private renderer(id: string): ArtworkReviewRenderer {
    if (this.workflowOptions?.renderer)
      return this.workflowOptions.renderer(id);
    return new BrowserArtworkReviewRenderer(
      this.workflowOptions?.viewerDirectory ?? "",
      async (candidate, sourceId) => {
        const job = await this.get(id),
          asset = job.assets.find((a) => a.id === sourceId);
        if (asset) return this.asset(id, asset.path);
        if (!job.enhancement)
          throw Error("Review artwork source is unavailable.");
        const snapshot = await this.source(job);
        await verifySourceFiles(this.store, snapshot);
        const source = snapshot.project.sources.find((s) => s.id === sourceId);
        if (
          !source ||
          source.kind !== "image" ||
          !("path" in source) ||
          !source.path
        )
          throw Error("Review needs a contained local image source.");
        const path = await safeSourcePath(
            this.store,
            snapshot.project.id,
            source.path,
          ),
          info = await lstat(path);
        if (info.size > 20 * 1024 * 1024)
          throw Error("Review image exceeds its size limit.");
        return readFile(path);
      },
      reviewArtifactStore(this.directory(id)),
    );
  }
  async capability(signal = AbortSignal.timeout(15000)) {
    if (!this.provider.workflowSession) return { available: true };
    return this.renderer("capability").capability(signal);
  }
  async reviewArtifact(id: string, digest: string) {
    if (!/^[a-f0-9]{64}$/.test(digest)) throw Error("Invalid review artifact.");
    const job = await this.get(id);
    if (!job.workflowVersion || !["ready", "accepted"].includes(job.stage))
      throw Error("Review is not available.");
    const checkpoint = await workflowStore(
      await this.contained(id, "."),
    ).read();
    const frame = checkpoint?.receipts
      .filter(
        (r) =>
          r.frames.every((f) => f.mode !== "overview") ||
          r.candidateDigest === job.candidate?.digest,
      )
      .filter((r) =>
        Object.entries(r.sceneDigests).every(([id, d]) => {
          const scene = job.candidate?.project.artworkScenes.find(
            (s) => s.id === id,
          );
          return !!scene && digestBytes(JSON.stringify(scene)) === d;
        }),
      )
      .flatMap((r) => r.frames)
      .find(
        (f) =>
          f.artifactDigest === digest &&
          job.candidate &&
          listArtworkPlacements(job.candidate.project).some(
            (p) => artworkTargetKey(p.target) === artworkTargetKey(f.target),
          ),
      );
    if (!frame) throw Error("Review artifact is not retained by this job.");
    return reviewArtifactStore(this.directory(id)).read(frame);
  }
  private async lock<T>(id: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(id) ?? Promise.resolve();
    const next = previous.catch(() => {}).then(fn);
    this.locks.set(id, next);
    try {
      return await next;
    } finally {
      if (this.locks.get(id) === next) this.locks.delete(id);
    }
  }
  private directory(id: string) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id))
      throw new Error("Invalid generation ID.");
    return join(this.root, id);
  }
  private async contained(id: string, path: string) {
    const base = this.directory(id);
    const root = await realpath(base);
    if (
      !this.realRoot ||
      root !== join(this.realRoot, id) ||
      (await realpath(this.root)) !== this.realRoot
    )
      throw new Error("Generation paths cannot use symbolic links.");
    let component = base;
    for (const part of path.split("/").filter((part) => part !== ".")) {
      component = join(component, part);
      if ((await lstat(component)).isSymbolicLink())
        throw new Error("Generation paths cannot use symbolic links.");
    }
    const target = await realpath(join(base, path));
    const rel = relative(root, target);
    if (rel.startsWith("..") || isAbsolute(rel))
      throw new Error("Generation path escapes its directory.");
    if ((await lstat(join(base, path))).isSymbolicLink())
      throw new Error("Generation files cannot use symbolic links.");
    return target;
  }
  async initialize() {
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    if ((await lstat(this.root)).isSymbolicLink())
      throw new Error("Generation directory cannot be a symbolic link.");
    this.realRoot = await realpath(this.root);
    for (const entry of await readdir(this.root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      try {
        const raw = JSON.parse(
          await readFile(await this.contained(entry.name, "job.json"), "utf8"),
        );
        const rawSource = raw.enhancement
          ? JSON.parse(
              await readFile(
                await this.contained(entry.name, "source.json"),
                "utf8",
              ),
            ).project
          : undefined;
        const migration = migrateGenerationJob(raw, rawSource);
        if (migration.changed)
          await atomic(
            join(this.directory(entry.name), "job.json"),
            migration.job,
          );
        const job = migration.job;
        if (!job.referenceStorage && job.brief.references.length) {
          await this.separateInputs(job);
          await this.save(job);
        }
        if (activeStages.has(job.stage)) {
          job.stage = "failed";
          job.error =
            "Generation was interrupted when the service stopped. Retry to reuse the completed story plan.";
          await this.save(job);
        }
      } catch {
        /* Invalid staging records are not opened as projects. */
      }
    }
  }
  private async separateInputs(job: GenerationJob) {
    await this.contained(job.id, ".");
    await atomic(
      join(this.directory(job.id), "inputs.json"),
      job.brief.references,
    );
    job.referenceMetadata = job.brief.references.map((reference) => ({
      kind: reference.kind,
      name: reference.name,
      classification: reference.classification,
      ...(reference.kind === "upload"
        ? { mediaType: reference.mediaType }
        : {}),
      ...(reference.kind === "url" ? { url: reference.url } : {}),
    }));
    job.referenceStorage = "separate";
    job.brief = { ...job.brief, references: [] };
  }
  private async save(job: GenerationJob) {
    job.updatedAt = new Date().toISOString();
    await this.contained(job.id, ".");
    await atomic(
      join(this.directory(job.id), "job.json"),
      generationJobSchema.parse(job),
    );
  }
  async get(id: string): Promise<GenerationJob> {
    return generationJobSchema.parse(
      JSON.parse(await readFile(await this.contained(id, "job.json"), "utf8")),
    );
  }
  async getBrief(id: string): Promise<StoryBrief> {
    return this.lock(id, async () => {
      const job = await this.get(id);
      if (
        job.stage !== "failed" &&
        job.stage !== "cancelled" &&
        !(job.stage === "ready" && job.enhancement)
      )
        throw new Error("Cancel generation before editing its brief.");
      const references =
        job.referenceStorage === "separate"
          ? JSON.parse(
              await readFile(await this.contained(id, "inputs.json"), "utf8"),
            )
          : job.brief.references;
      return storyBriefSchema.parse({ ...job.brief, references });
    });
  }
  private async change(
    id: string,
    change: (job: GenerationJob) => void,
    signal?: AbortSignal,
  ) {
    return this.lock(id, async () => {
      signal?.throwIfAborted();
      const job = await this.get(id);
      signal?.throwIfAborted();
      change(job);
      await this.save(job);
      return job;
    });
  }
  async start(
    input: unknown,
    projectId?: string,
    maps: Record<string, string> = {},
    sourceUpdated?: string,
    evaluationMode?: "legacy-single-call",
  ): Promise<GenerationJob> {
    if (!this.provider.configured)
      throw new Error("Continue with ChatGPT before generating a story.");
    if (this.closed || this.running || this.starting)
      throw new Error(
        "Another generation is running. Wait or cancel it first.",
      );
    this.starting = true;
    const startedAt = Date.now();
    const controller = new AbortController();
    this.startController = controller;
    let finishStart!: () => void;
    this.startDone = new Promise<void>((resolve) => {
      finishStart = resolve;
    });
    try {
      const brief = storyBriefSchema.parse(input);
      if (this.provider.workflowSession && !evaluationMode) {
        const capability = await this.capability(controller.signal);
        if (!capability.available) throw Error(capability.reason);
      }
      const snapshot = projectId
        ? await enhancementContext(
            this.store,
            projectId,
            maps,
            AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]),
          )
        : null;
      if (
        snapshot &&
        sourceUpdated &&
        snapshot.project.metadata.updated !== sourceUpdated
      )
        throw new Error(
          "This story changed after the enhancement form opened. Reload the page to use its latest content.",
        );
      controller.signal.throwIfAborted();
      if (snapshot && brief.visualTreatment === "whole-story") {
        const issue = wholeStoryVisualTreatmentIssue(snapshot.project);
        if (issue) throw new Error(issue);
      }
      const artworkScope = snapshot
        ? artworkScopeSchema.parse(
            brief.artworkScope ?? {
              mode: "add",
              chapterIds: snapshot.project.chapters.map((c) => c.id),
              replacementTargets: [],
            },
          )
        : undefined;
      if (
        artworkScope?.mode === "replace" &&
        !this.provider.planArtwork &&
        !this.provider.workflowSession
      )
        throw new Error(
          "This generation provider does not support replacing selected artwork.",
        );
      if (snapshot && artworkScope)
        validateArtworkScope(snapshot.project, artworkScope);
      if (!snapshot && brief.artworkScope?.mode === "replace")
        throw new Error("Choose an existing story before replacing artwork.");
      if (snapshot) snapshot.artworkScope = artworkScope;
      const id = randomUUID();
      await mkdir(this.directory(id), { mode: 0o700 });
      await mkdir(join(this.directory(id), "assets"));
      const now = new Date().toISOString();
      const job: GenerationJob = {
        id,
        stage: "queued",
        ...(this.provider.workflowSession && !evaluationMode
          ? { workflowVersion: 1 as const }
          : {}),
        ...(evaluationMode ? { evaluationMode } : {}),
        brief,
        plan: null,
        assets: [],
        candidate: null,
        error: null,
        createdAt: now,
        updatedAt: now,
        usage: [],
        acceptance: null,
        ...(artworkScope ? { artworkScope } : {}),
        ...(snapshot
          ? {
              enhancement: {
                projectId: snapshot.project.id,
                sourceDigest: digestBytes(JSON.stringify(snapshot.project)),
                warnings: snapshot.warnings,
              },
            }
          : {}),
      };
      if (snapshot)
        await atomic(join(this.directory(id), "source.json"), snapshot);
      await this.separateInputs(job);
      await this.save(job);
      if (controller.signal.aborted) {
        job.stage = "cancelled";
        job.error = "Generation was cancelled while preparing story context.";
        await this.save(job);
      } else this.launch(id, startedAt);
      return job;
    } finally {
      this.starting = false;
      this.startController = null;
      finishStart();
      this.startDone = null;
    }
  }
  private async source(job: GenerationJob): Promise<EnhancementSnapshot> {
    if (!job.enhancement) throw new Error("This job is not an enhancement.");
    const snapshot = JSON.parse(
      await readFile(await this.contained(job.id, "source.json"), "utf8"),
    ) as EnhancementSnapshot;
    if (
      job.legacyReceipt?.sourceDigest &&
      digestBytes(JSON.stringify(snapshot.project)) !==
        job.legacyReceipt.sourceDigest
    )
      throw new Error(
        "The original story snapshot failed integrity validation.",
      );
    if (
      job.artworkScope &&
      JSON.stringify(snapshot.artworkScope) !== JSON.stringify(job.artworkScope)
    )
      throw new Error("The saved artwork scope failed integrity validation.");
    snapshot.project = storyProjectSchema.parse(snapshot.project);
    if (
      digestBytes(JSON.stringify(snapshot.project)) !==
        job.enhancement.sourceDigest ||
      snapshot.project.id !== job.enhancement.projectId
    )
      throw new Error("The original story snapshot failed validation.");
    return snapshot;
  }
  private launch(id: string, startedAt = Date.now()) {
    const controller = new AbortController();
    const active = { id, controller, promise: Promise.resolve() };
    this.running = active;
    active.promise = this.run(
      id,
      AbortSignal.any([
        controller.signal,
        AbortSignal.timeout(Math.max(1, 900000 - (Date.now() - startedAt))),
      ]),
    )
      .catch(() => {})
      .finally(() => {
        if (this.running === active) this.running = null;
      });
  }
  private async run(id: string, signal: AbortSignal) {
    try {
      let job = await this.change(
        id,
        (j) => {
          j.stage = "planning";
          j.error = null;
          j.candidate = null;
        },
        signal,
      );
      const snapshot =
        !job.plan && job.enhancement ? await this.source(job) : null;
      if (snapshot && job.brief.visualTreatment === "whole-story") {
        const issue = wholeStoryVisualTreatmentIssue(snapshot.project);
        if (issue) throw new Error(issue);
      }
      const refsPath = join(this.directory(id), "references.json");
      let references: PreparedReference[];
      try {
        references = JSON.parse(
          await readFile(await this.contained(id, "references.json"), "utf8"),
        );
      } catch {
        const inputs =
          job.referenceStorage === "separate"
            ? referenceInputSchema
                .array()
                .max(20)
                .parse(
                  JSON.parse(
                    await readFile(
                      await this.contained(id, "inputs.json"),
                      "utf8",
                    ),
                  ),
                )
            : job.brief.references;
        const supplied = await prepareSuppliedArtwork(inputs, signal);
        for (const [path, bytes] of supplied.contents) {
          signal.throwIfAborted();
          await atomic(join(this.directory(id), path), bytes);
        }
        job = await this.change(
          id,
          (j) => {
            j.assets = supplied.assets;
          },
          signal,
        );
        references = [
          ...(await prepareReferences(
            inputs.filter((r) => r.kind !== "upload" || !r.artworkRole),
            signal,
          )),
          ...supplied.references,
        ];
        signal.throwIfAborted();
        await atomic(refsPath, references);
      }
      if (snapshot)
        validateSuppliedSources(job.assets, snapshot.project.sources);
      if (job.workflowVersion) {
        if (!this.provider.workflowSession)
          throw Error("This job requires the reviewed artwork workflow.");
        if (snapshot) {
          await verifySourceFiles(this.store, snapshot);
          if (
            digestBytes(
              JSON.stringify(await this.store.read(snapshot.project.id)),
            ) !== digestBytes(JSON.stringify(snapshot.project))
          )
            throw Error(
              "The source story changed. Start a new artwork review.",
            );
        }
        const renderer = this.renderer(id),
          capability = await renderer.capability(signal);
        if (!capability.available) throw Error(capability.reason);
        const session = await this.provider.workflowSession(job.brief, signal);
        const result = await runArtworkWorkflow(
          {
            brief: job.brief,
            context: inspectArtworkContext(
              snapshot?.project ?? null,
              [...references, ...(snapshot?.references ?? [])],
              job.artworkScope ?? null,
            ),
            jobId: id,
            createdAt: job.createdAt,
            assets: job.assets,
          },
          {
            session,
            renderer,
            store: workflowStore(await this.contained(id, ".")),
            now: Date.now,
            derivative: async (request, derivativeSignal) => {
              session.assertCurrent?.();
              const reference = references.find(
                (r) => r.artwork?.sourceId === request.sourceId,
              );
              if (!reference)
                throw Error("Derivative reference is unavailable.");
              const parent = job.assets.find((a) => a.id === request.sourceId);
              if (!parent)
                throw Error("Derivative source file is unavailable.");
              const existing = job.assets.find(
                (a) =>
                  a.id === `derived-${request.id}` &&
                  a.parentSourceId === request.sourceId &&
                  a.prompt === request.prompt &&
                  a.name === request.name,
              );
              if (
                existing &&
                digestBytes(await this.asset(id, existing.path)) ===
                  existing.digest
              )
                return existing;
              const prepared = await prepareDerivative(
                reference,
                await this.asset(id, parent.path),
                request,
                session.imageEditing,
                derivativeSignal,
              );
              session.assertCurrent?.();
              derivativeSignal.throwIfAborted();
              await atomic(
                join(this.directory(id), prepared.asset.path),
                prepared.bytes,
              );
              job = await this.change(
                id,
                (j) => {
                  j.assets = [
                    ...j.assets.filter((a) => a.id !== prepared.asset.id),
                    prepared.asset,
                  ];
                },
                derivativeSignal,
              );
              return prepared.asset;
            },
            progress: async (summary) => {
              await this.change(
                id,
                (j) => {
                  j.workflow = summary;
                },
                signal,
              );
            },
          },
          signal,
        );
        for (const asset of result.candidate.assets)
          if (digestBytes(await this.asset(id, asset.path)) !== asset.digest)
            throw Error("Artwork integrity check failed.");
        await this.change(
          id,
          (j) => {
            j.candidate = result.candidate;
            j.workflow = result.summary;
            j.stage = "ready";
            if (snapshot) {
              j.artworkChanges = result.changes;
              j.artworkSummaries = compareArtworkChanges(
                snapshot.project,
                result.candidate.project,
                result.changes.groups,
              );
              j.enhancement!.warnings = result.candidate.warnings;
            }
          },
          signal,
        );
        return;
      }

      if (
        !job.plan &&
        !job.artworkChanges &&
        !job.evaluationMode &&
        snapshot &&
        job.artworkScope &&
        this.provider.planArtwork
      ) {
        const result = await this.provider.planArtwork(
          job.brief,
          [...references, ...snapshot.references],
          signal,
          snapshot.project,
          job.artworkScope,
        );
        signal.throwIfAborted();
        const groups = result.groups.map((group) => ({
          ...group,
          scenes: group.scenes.map((scene) => ({
            ...scene,
            origin: { kind: "generated" as const, generationId: id },
            layers: scene.layers.map((layer) => ({
              ...layer,
              origin:
                layer.kind === "image" &&
                job.assets.some((a) => a.id === layer.sourceId)
                  ? { kind: "supplied" as const }
                  : { kind: "generated" as const, generationId: id },
            })),
          })),
        }));
        const changes = artworkChangeSetSchema.parse({
          version: 1,
          sourceDigest: job.enhancement!.sourceDigest,
          groups,
          selectedIds: groups.map((g) => g.id),
        });
        validateArtworkDeliverables(groups, job.brief, job.assets);
        const candidate = buildArtworkCandidate(
          snapshot.project,
          changes,
          job.artworkScope,
          job.assets,
          result.warnings,
        );
        job = await this.change(
          id,
          (j) => {
            j.artworkChanges = changes;
            j.artworkSummaries = compareArtworkChanges(
              snapshot.project,
              candidate.project,
              groups,
            );
            j.enhancement!.warnings.push(...result.warnings);
            j.usage.push(result.usage);
          },
          signal,
        );
      }
      if (!job.plan && !job.artworkChanges) {
        const result = await this.provider.plan(
          job.brief,
          [...references, ...(snapshot?.references ?? [])],
          signal,
          snapshot?.project,
        );
        const plan = storyPlanSchema.parse(result.plan);
        const issues = generationPlanIssues(plan, job.brief);
        if (issues.length) throw new Error(issues.join(" "));
        job = await this.change(
          id,
          (j) => {
            j.plan = plan;
            j.usage.push(result.usage);
          },
          signal,
        );
      }
      job = await this.change(
        id,
        (j) => {
          j.stage = "illustrating";
        },
        signal,
      );
      if (job.plan?.artwork.length)
        throw new Error(
          "This unfinished candidate requires the retired image-generation service. Start a new vector story; existing ready stories are preserved.",
        );
      job = await this.change(
        id,
        (j) => {
          j.stage = "assembling";
        },
        signal,
      );
      const referenceWarnings = references.flatMap((r) =>
        (r.warnings ?? []).map((w) => `${r.name}: ${w}`),
      );
      // Enhancement acceptance rebuilds from the saved plan and coverage notes.
      // Persist these notes before assembly so review and apply have one digest.
      if (job.enhancement && referenceWarnings.length) {
        job = await this.change(
          id,
          (j) => {
            j.enhancement!.warnings = [
              ...new Set([...j.enhancement!.warnings, ...referenceWarnings]),
            ];
          },
          signal,
        );
      }
      const candidate = job.enhancement
        ? job.artworkChanges && job.artworkScope
          ? buildArtworkCandidate(
              (await this.source(job)).project,
              job.artworkChanges,
              job.artworkScope,
              job.assets,
              job.enhancement.warnings,
            )
          : assembleEnhancement(job, (await this.source(job)).project)
        : assembleCandidate(job);
      if (!job.enhancement && referenceWarnings.length) {
        candidate.warnings = [...candidate.warnings, ...referenceWarnings];
        candidate.digest = digestBytes(
          JSON.stringify({
            project: candidate.project,
            assets: candidate.assets,
            warnings: candidate.warnings,
          }),
        );
      }
      await this.change(
        id,
        (j) => {
          j.stage = "validating";
        },
        signal,
      );
      for (const asset of candidate.assets) {
        const bytes = await this.asset(id, asset.path);
        if (digestBytes(bytes) !== asset.digest)
          throw new Error("Generated artwork failed integrity validation.");
      }
      await this.change(
        id,
        (j) => {
          j.candidate = candidate;
          j.stage = "ready";
        },
        signal,
      );
    } catch (cause) {
      const checkpoint = await workflowStore(this.directory(id))
        .read()
        .catch(() => null);
      await this.change(id, (j) => {
        if (j.workflowVersion && checkpoint)
          j.workflow = workflowSummary(checkpoint, "incomplete", undefined, [
            "This run did not finish. Retained usage includes completed and interrupted attempts.",
          ]);
        if (j.stage === "accepted") return;
        j.stage =
          signal.aborted && signal.reason?.name !== "TimeoutError"
            ? "cancelled"
            : "failed";
        j.error = signal.aborted
          ? signal.reason?.name === "TimeoutError"
            ? "Generation reached its time limit. Retry to reuse validated work."
            : "Generation cancelled."
          : cause instanceof Error
            ? cause.message
            : "Generation could not finish.";
      }).catch(() => {});
    }
  }
  async retry(id: string) {
    return this.lock("service-start", async () => {
      if (this.closed || this.running || this.starting)
        throw new Error("Another generation is running.");
      if (!this.provider.configured)
        throw new Error("Continue with ChatGPT before generating a story.");
      this.starting = true;
      try {
        const job = await this.get(id);
        if (job.stage !== "failed" && job.stage !== "cancelled")
          throw new Error("Only failed or cancelled jobs can be retried.");
        const updated = await this.change(id, (j) => {
          j.stage = "queued";
          j.error = null;
        });
        this.launch(id);
        return updated;
      } finally {
        this.starting = false;
      }
    });
  }
  async cancel(id: string) {
    if (this.running?.id === id) this.running.controller.abort();
    return this.change(id, (j) => {
      if (activeStages.has(j.stage)) {
        j.stage = "cancelled";
        j.error = "Generation cancelled.";
      }
    });
  }
  async asset(id: string, path: string) {
    if (!/^assets\/[a-f0-9]{64}\.png$/.test(path))
      throw new Error("Invalid generation asset.");
    const bytes = await readFile(await this.contained(id, path));
    if (
      bytes.length > 20 * 1024 * 1024 ||
      digestBytes(bytes) !== path.slice(7, -4)
    )
      throw new Error("Generation asset failed integrity validation.");
    return bytes;
  }
  async reviewSource(id: string) {
    const job = await this.get(id);
    if (!job.artworkChanges || !["ready", "accepted"].includes(job.stage))
      throw new Error("This artwork review is not ready.");
    const snapshot = await this.source(job);
    await verifySourceFiles(this.store, snapshot);
    return snapshot.project;
  }
  async preview(id: string) {
    const job = await this.get(id);
    if (!job.candidate || !["ready", "accepted"].includes(job.stage))
      throw new Error("This candidate is not ready.");
    const { digest, ...candidateData } = job.candidate;
    if (digestBytes(JSON.stringify(candidateData)) !== digest)
      throw new Error("Candidate integrity check failed.");
    if (job.enhancement)
      await verifySourceFiles(this.store, await this.source(job));
    const manifest = compileProject(job.candidate.project);
    if (job.enhancement) {
      for (const asset of manifest.assets) {
        const source = job.candidate.project.sources.find(
          (s) => s.id === asset.id,
        );
        if (!source) continue;
        if (
          asset.delivery === "connected" &&
          source.kind !== "zarr" &&
          source.kind !== "xyz"
        ) {
          asset.href = `/api/projects/${encodeURIComponent(job.enhancement.projectId)}/sources/${encodeURIComponent(source.id)}/content`;
          continue;
        }
        const path =
          "path" in source
            ? source.path
            : "locator" in source
              ? source.locator
              : null;
        if (
          asset.delivery === "included" &&
          path &&
          !/^https?:\/\//i.test(path)
        )
          asset.href = `/api/projects/${encodeURIComponent(job.enhancement.projectId)}/assets/${path.split("/").map(encodeURIComponent).join("/")}`;
      }
    }
    for (const asset of manifest.assets) {
      const source = job.candidate.assets.find((a) => a.id === asset.id);
      if (source) asset.href = `/api/generation/jobs/${id}/${source.path}`;
    }
    return manifest;
  }
  async selectChanges(
    id: string,
    input: { expectedDigest: string; selectedIds: string[] },
  ) {
    return this.lock(id, async () => {
      const job = await this.get(id);
      if (
        job.stage !== "ready" ||
        !job.candidate ||
        !job.artworkChanges ||
        !job.artworkScope ||
        !job.enhancement
      )
        throw new Error("This artwork is not available for selection.");
      const { digest, ...data } = job.candidate;
      if (
        digest !== input.expectedDigest ||
        digestBytes(JSON.stringify(data)) !== digest
      )
        throw new Error(
          "The reviewed candidate digest changed. Reload the review.",
        );
      const snapshot = await this.source(job);
      await verifySourceFiles(this.store, snapshot);
      const changes = artworkChangeSetSchema.parse({
        ...job.artworkChanges,
        selectedIds: input.selectedIds,
      });
      const candidate = buildArtworkCandidate(
        snapshot.project,
        changes,
        job.artworkScope,
        job.assets,
        job.enhancement.warnings,
      );
      job.artworkChanges = changes;
      job.candidate = candidate;
      if (job.workflow && candidate.digest !== job.workflow.reviewedDigest)
        job.workflow = {
          ...job.workflow,
          reviewStatus: "incomplete",
          notes: [
            "This selected combination has not been reviewed as a whole. No additional model calls were made.",
          ],
          findings: job.workflow.findings.filter(
            (f) =>
              job.candidate!.project.artworkScenes.some(
                (s) => s.id === f.sceneId,
              ) &&
              listArtworkPlacements(job.candidate!.project).some(
                (p) =>
                  artworkTargetKey(p.target) === artworkTargetKey(f.target),
              ) &&
              f.frameIds.every((id) =>
                job.workflow!.previews?.some(
                  (p) => p.id === id && p.mode !== "overview",
                ),
              ),
          ),
        };
      await this.save(job);
      return job;
    });
  }
  async accept(
    id: string,
    options?: { expectedDigest: string; acknowledgeVisualFindings?: boolean },
  ) {
    return this.lock(id, async () => {
      const job = await this.get(id);
      if (
        job.artworkChanges &&
        (!options?.expectedDigest ||
          options.expectedDigest !== job.candidate?.digest)
      )
        throw new Error(
          "Apply requires the current reviewed candidate digest.",
        );
      if (job.artworkChanges && !job.artworkChanges.selectedIds.length)
        throw new Error("Choose at least one artwork change before applying.");
      if (
        job.workflow &&
        (job.workflow.reviewStatus !== "complete" ||
          job.workflow.reviewedDigest !== job.candidate?.digest ||
          job.workflow.findings.some((f) => f.severity === "high")) &&
        (!options?.acknowledgeVisualFindings ||
          options.expectedDigest !== job.candidate?.digest)
      )
        throw Error(
          "Apply with these review notes requires acknowledgement of the current candidate digest.",
        );
      if (job.stage === "accepted" && job.acceptance) return job.acceptance;
      if (job.stage !== "ready" || !job.candidate)
        throw new Error("Preview a ready candidate before creating the story.");
      const { digest, ...data } = job.candidate;
      if (digestBytes(JSON.stringify(data)) !== digest)
        throw new Error("Candidate integrity check failed.");
      if (job.enhancement) {
        const snapshot = await this.source(job);
        const expected =
          job.artworkChanges && job.artworkScope
            ? buildArtworkCandidate(
                snapshot.project,
                job.artworkChanges,
                job.artworkScope,
                job.assets,
                job.enhancement.warnings,
              )
            : assembleEnhancement(job, snapshot.project);
        if (expected.digest !== digest)
          throw new Error(
            "The enhancement no longer matches its approved plan.",
          );
        await this.store.applyEnhancement(
          job.enhancement.projectId,
          job.candidate.project,
          snapshot.project,
          () => verifySourceFiles(this.store, snapshot),
          await Promise.all(
            job.candidate.assets.map(async (a) => ({
              ...a,
              contents: await this.asset(id, a.path),
            })),
          ),
          job.artworkChanges?.groups
            .filter(
              (g) =>
                job.artworkChanges!.selectedIds.includes(g.id) &&
                (g.removeTargets.length || g.presentation),
            )
            .map((group) =>
              createArtworkRevision(
                digestBytes(`${id}:${group.id}`).slice(0, 32),
                snapshot.project,
                job.candidate!.project,
                group,
                digest,
              ),
            ) ?? [],
        );
        job.acceptance = {
          projectId: job.enhancement.projectId,
          candidateDigest: digest,
        };
        job.stage = "accepted";
        await this.save(job);
        return job.acceptance;
      }
      job.acceptance ??= {
        projectId: job.candidate.project.id,
        candidateDigest: digest,
      };
      await this.save(job);
      const assets = await Promise.all(
        job.candidate.assets.map(async (a) => ({
          ...a,
          contents: await this.asset(id, a.path),
        })),
      );
      await this.store.importCandidate({
        destinationId: job.acceptance.projectId,
        jobId: id,
        digest:
          job.legacyReceipt?.candidateDigest === job.acceptance.candidateDigest
            ? job.acceptance.candidateDigest
            : digest,
        project: job.candidate.project,
        assets,
        brief: { ...job.brief, referenceMetadata: job.referenceMetadata ?? [] },
      });
      job.stage = "accepted";
      await this.save(job);
      return job.acceptance;
    });
  }
  async discard(id: string) {
    if (this.running?.id === id) {
      await this.cancel(id);
      await this.whenIdle();
    }
    return this.lock(id, async () => {
      await this.get(id);
      await this.contained(id, ".");
      await rm(this.directory(id), { recursive: true, force: true });
    });
  }
  activity() {
    return this.running || this.starting ? 1 : 0;
  }
  async cancelActive() {
    this.startController?.abort();
    await this.startDone;
    if (this.running) {
      await this.cancel(this.running.id);
      await this.whenIdle();
    }
  }
  close() {
    this.closed = true;
    this.startController?.abort();
    this.running?.controller.abort();
  }
  async whenIdle() {
    await this.startDone;
    await this.running?.promise;
  }
}
