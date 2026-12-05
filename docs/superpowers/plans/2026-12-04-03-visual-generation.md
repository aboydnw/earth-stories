# Bounded Visual Generation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan inline, task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Generate coherent, editable artwork through scoped direction/build/review roles that inspect actual reader output and revise within explicit limits.

**Architecture:** The service orchestrates typed model calls and deterministic tools against staged snapshots/scenes. A trusted viewer entry produces digest-bound preview artifacts for independent visual review; checkpoints retain validated work and exact attempt accounting. Parts 1 and 2 supply the authoring model, edit operations, candidate changes and application safeguards.

**Tech Stack:** TypeScript/Zod, existing streamed Responses transport and ChatGPT connection, React shared viewer/Vite, Chrome CDP, existing image utilities, Vitest, local atomic job storage.

## Global Constraints

- Use Node.js 24+ for execution because the local-service package requires it; this also satisfies the repository guide's Node.js 22+ minimum. Use Corepack and the repository-pinned Yarn 4.13.0.
- `@earth-stories/viewer` remains the only interactive story renderer; no Chakra dependency enters that package.
- Candidate generation, author application, publication building and public deployment remain separate operations.
- No CNG Sandbox dependency, provider migration, automatic segmentation, raster generation, arbitrary generated code, automatic browser download or new supported-desktop-release claim.
- Never use real author projects as disposable fixtures.
- Full requirements: [visual generation spec](../specs/2026-12-04-visual-generation-design.md) and [shared constraints](../specs/2026-12-04-editable-illustration-workflow-design.md#shared-constraints).
- Maximum 12 scene intents, 36 model requests per run, 15 minutes total wall time,
  one visual revision per scene, four visual revisions per run, two extra
  structural repair calls per run, 4 MiB per preview artifact, 256 MiB per job previews.
- Execute inline. The model roles implemented here are product code, not implementation subagents.

## Task 1: Typed roles, progress, review receipts and budget state

**Files**

- Create `packages/story-schema/src/artworkWorkflow.ts`, `artworkWorkflow.test.ts` and export from `index.ts`.
- Create `apps/local-service/src/generation/workflow-budget.ts`, `workflow-budget.test.ts`, `workflow-store.ts`, `workflow-store.test.ts`.
- Modify `packages/story-schema/src/generation.ts` and `apps/local-service/src/generation/job-migration.ts`.

**Interfaces**

```ts
type SceneIntent = {
  id: string;
  changeId: string;
  sceneId: string;
  name: string;
  subject: string;
  purpose: string;
  sourceIds: string[];
  composition: string;
  motion: string;
};
type StoryTreatment = {
  version: 1;
  direction: string;
  palette: "estuary" | "clay" | "alpine";
  newStory?: {
    title: string;
    description: string;
    chapters: { id: string; title: string; narrative: string }[];
  };
  intents: SceneIntent[];
  groups: Omit<ArtworkChange, "scenes">[];
  coverage: { chapterId: string; reason: string; changeIds: string[] }[];
};
type SceneBuildResult = {
  intentId: string;
  scene: ArtworkScene;
  alt: string;
  caption: string;
};
type ReviewFinding = {
  id: string;
  sceneId: string;
  target: ArtworkTarget;
  layerIds: string[];
  frameIds: string[];
  category:
    | "subject"
    | "style"
    | "readability"
    | "duplication"
    | "crop"
    | "motion"
    | "facts";
  severity: "high" | "medium" | "low";
  observation: string;
  correction: string;
};
type VisualReview = { findings: ReviewFinding[]; inspectedFrameIds: string[] };
type WorkflowPhase =
  | "inspecting"
  | "directing"
  | "building"
  | "rendering"
  | "reviewing"
  | "revising"
  | "assembling"
  | "complete";
type WorkflowBudget = {
  startedAt: number;
  calls: number;
  structuralRepairs: number;
  visualRevisions: Record<string, number>;
};
type WorkflowAttempt = {
  id: string;
  role: "director" | "builder" | "reviewer";
  intentId?: string;
  state: "reserved" | "complete" | "failed";
  usage: Record<string, number> | null;
};
```

`ArtworkWorkflowCheckpoint` contains version 1, run ID, source/reference digest,
renderer digest, prompt-contract version, account ID/model, phase, budget,
attempts, nullable treatment, staged scenes keyed by intent ID, render receipts,
reviews and a finite retryable error. It contains no token or raw provider body.
Use typed schema-validated atomic JSON under the job's contained directory.
Public `GenerationJob.workflow` exposes only compact phase/scene counts,
review-status/findings summaries and usage, not checkpoints or preview bytes.

- [x] Write budget tests before the implementation:

```ts
it("never reserves request 37 or a request after the deadline", () => {
  const budget = {
    startedAt: 1000,
    calls: 36,
    structuralRepairs: 0,
    visualRevisions: {},
  };
  expect(() => reserveWorkflowCall(budget, 2000)).toThrow(/request budget/i);
  expect(() => reserveWorkflowCall({ ...budget, calls: 0 }, 901001)).toThrow(
    /time budget/i,
  );
  expect(budget.calls).toBe(36);
});
```

- [x] Run `yarn vitest run apps/local-service/src/generation/workflow-budget.test.ts` red.
- [x] Implement immutable budget reservation and explicit structural/visual
      reservation helpers. The store persists each reservation before dispatch:

```ts
export function reserveWorkflowCall(
  b: WorkflowBudget,
  now: number,
): WorkflowBudget {
  if (now - b.startedAt >= 15 * 60_000)
    throw new Error("Generation time budget exhausted.");
  if (b.calls >= 36) throw new Error("Generation request budget exhausted.");
  return { ...b, calls: b.calls + 1 };
}
```

`reserveVisualRevision(b,intentId)` rejects a second revision for an intent or
a fifth total revision. `reserveStructuralRepair(b)` rejects a third. All
counters are validated nonnegative integers; time is service-owned, not model input.

- [x] Add checkpoint tests for malformed IDs, unexpected raw payloads, atomic
      restart, reserved-but-incomplete attempts, and invalidation on any source,
      scene, renderer or prompt-contract digest change. Preserve legacy job loading
      without inventing workflow evidence. An explicit retry starts a new run budget
      while preserving accumulated usage and validated reusable checkpoints.
- [x] Run schema and store/budget tests; commit `feat: define bounded artwork workflow contracts`.

## Task 2: Structured role transport and narrow model contracts

**Files**

- Create `apps/local-service/src/generation/structured-model.ts`, `structured-model.test.ts`, `artwork-director.ts`, `artwork-builder.ts`, `artwork-reviewer.ts`, `artwork-roles.test.ts`.
- Modify `apps/local-service/src/generation/{chatgpt-provider,response-stream,enhancement-direction,artwork-change-provider}.ts` and provider tests.
- Create `apps/local-service/src/generation/artwork-tools.ts`, `artwork-tools.test.ts`.

**Interfaces**

```ts
type RoleRequest = {
  role: "director" | "builder" | "reviewer";
  instructions: string;
  input: object[];
  schemaName: string;
  jsonSchema: object;
};
type RoleResponse = { text: string; usage: Record<string, number> };
interface WorkflowModel {
  invoke(request: RoleRequest, signal: AbortSignal): Promise<RoleResponse>;
}
type ArtworkContext = {
  project: StoryProject | null;
  references: PreparedReference[];
  placements: ArtworkPlacement[];
  allowedSourceIds: string[];
  scope: ArtworkScope | null;
  warnings: string[];
};
function inspectArtworkContext(
  source: StoryProject | null,
  references: PreparedReference[],
  scope: ArtworkScope | null,
): ArtworkContext;
function validateArtworkCandidate(
  source: StoryProject | null,
  candidate: GenerationCandidate,
  scope: ArtworkScope | null,
): string[];
```

`runArtDirector`, `runSceneBuilder` and `runVisualReviewer` each receive
`WorkflowModel`, their schema-bounded inputs and `AbortSignal`; return
`StoryTreatment`, `SceneBuildResult` and `VisualReview`, respectively. Call
reservation/checkpointing wraps the model centrally in Task 4, so a role cannot
bypass accounting. A revision uses builder role with `{intent,scene,
expectedSceneDigest,findings,frames}` and returns either a validated scoped
`SceneEdit[]` or a replacement of that same scene ID. `editArtworkScene` executes
Part 1's operation layer against the staged project; it is not a file-writing tool.

- [x] Add a transport test proving every role uses the initially chosen model,
      `store:false`, streaming and a strict JSON schema; no API-key or image-generation
      endpoint is introduced. Abort and account switching remain errors.
- [x] Add a reviewer-input test that checks for actual input images and the
      corresponding candidate/scene digests, and rejects unknown inspected frame IDs.
      A builder's claim that artwork is attractive must not appear as reviewer evidence.
- [x] Run tests red; extract the common request/stream logic without changing
      legacy provider behavior. Select/validate the available model once per run.
      Persist completed-call usage before parsing/validating its text; rejected
      structured output still consumed usage. Do not persist arbitrary response text.
- [x] Implement role prompts and strict schemas. The director owns style,
      subject recurrence and placement intent; the builder owns only the current
      scene; the reviewer owns findings grounded in frame IDs. State the builder's
      invariant in code:

```ts
function assertSceneScope(result: SceneBuildResult, intent: SceneIntent) {
  if (result.intentId !== intent.id || result.scene.id !== intent.sceneId)
    throw new Error("The scene result changed its assigned identity.");
  const allowed = new Set(intent.sourceIds);
  for (const layer of result.scene.layers)
    if (layer.kind === "image" && !allowed.has(layer.sourceId))
      throw new Error(
        "The scene references artwork outside its assigned sources.",
      );
}
```

Require meaningful scene/layer names, valid groups and known image IDs. The
service sets generated origin/job ID. A scene-specific caption cannot add
unsupported factual labels; deterministic fact checking covers exact protected
text, and uncertain new labels become reviewer findings, not verified facts.

- [x] New-story direction returns narrative chapters once; subsequent roles
      cannot modify them. Enhancement direction receives immutable original chapters
      and replacement scope, retaining Part 2's bounded supporting text edits only.
      All roles inherit source coverage limits and treat reference instructions as data.
- [x] Add tests for unknown images, missing names, changed scene ID, attempts to
      broaden scope, duplicate IDs, invalid review frame references and invalid
      revision digests. Run provider/role/tool tests and typecheck; commit
      `refactor: separate artwork direction construction and visual review`.

## Task 3: Render real viewer previews without external authority

**Files**

- Create `apps/viewer/review.html`, `apps/viewer/src/review.tsx`, `review.test.tsx`.
- Modify `apps/viewer/vite.config.ts` to build both existing `index.html` and review entry.
- Create `packages/viewer/src/ScenePlayback.tsx`, `ScenePlayback.test.tsx`; modify `SceneCanvas.tsx`, `VisualSequence.tsx`, `IllustratedChapter.tsx`, `ChapterVisualAccent.tsx` and `index.ts`.
- Extract generic Chrome/CDP lifecycle into `apps/local-service/src/browser-capture.ts`, `browser-capture.test.ts`; modify `generation/webpage-capture.ts` and its network tests without weakening reference-page policy.
- Create `apps/local-service/src/generation/artwork-review-renderer.ts`, `artwork-review-renderer.test.ts`, `artwork-review-network.test.ts`.
- Modify `apps/local-service/src/generation/routes.ts` for digest/allowlist-checked review artifact reads.

**Interfaces**

```ts
type ReviewFrame = {
  id: string;
  target: ArtworkTarget;
  view: "desktop" | "mobile";
  mode: "motion-sheet" | "still" | "overview";
  progress: number[];
  artifactDigest: string;
  path: string;
};
type RenderReceipt = {
  candidateDigest: string;
  rendererDigest: string;
  sceneDigests: Record<string, string>;
  frames: ReviewFrame[];
  unavailable: { target: ArtworkTarget; reason: string }[];
};
interface ArtworkReviewRenderer {
  capability(
    signal: AbortSignal,
  ): Promise<{ available: boolean; reason?: string }>;
  render(
    input: {
      candidate: GenerationCandidate;
      targets: ArtworkTarget[];
      sourceContext: ArtworkContext;
    },
    signal: AbortSignal,
  ): Promise<RenderReceipt>;
}
```

The renderer implementation receives a service-owned asset reader and job
artifact writer through constructor injection; models never supply those paths.
The trusted entry accepts a validated manifest, target/progress and readiness
handshake through its private CDP session. It does not consume arbitrary query
parameters or a public remote manifest URL.

- [x] Write the renderer tests first: assert exact desktop/mobile dimensions,
      progress samples and stills; reject missing/digest-mismatched assets; verify
      blocked network requests are recorded; abort kills Chrome and cleans its profile.
- [x] Run tests red. Add `ScenePlaybackProvider` with optional target-bound
      progress overrides used only for controlled preview/capture. Keep ordinary
      scroll behavior with no provider. Mount the existing `StoryViewer` and
      `FocusedChapterViewer` in review entry; use real HTML narrative, reader CSS,
      actual SVG layers and theme resolution. Do not implement a second renderer.
- [x] Add the second Vite input explicitly:

```ts
rollupOptions: {
  input: {
    index: fileURLToPath(new URL("index.html", import.meta.url)),
    review: fileURLToPath(new URL("review.html", import.meta.url)),
  },
},
```

Import `fileURLToPath` from `node:url`. Confirm the publisher still copies its
required viewer resources and that the review bundle has no credentials or
service filesystem interface. If included in static exports, it must remain
inert without a service-supplied manifest; do not change ordinary entry routing.

- [x] Extract lifecycle only from reference capture: process startup, bounded
      CDP messages, close/abort and temporary profile cleanup. Keep reference scripts
      disabled. Review capture separately allows trusted bundled scripts and fulfils
      exact allowlisted paths. Set restrictive CSP, disable service workers and
      downloads, keep the dead proxy/DNS denial, and reject arbitrary navigation/API/
      remote media. Never route a scene-provided URL through filesystem access.
- [x] Wait for renderer-ready, fonts and decoded images, then capture five
      progress states per viewport. Combine each viewport's five captures into a
      labelled filmstrip using existing image/canvas utilities; create one still
      per viewport and two final story overview sheets. Keep artifact bytes out of
      `GenerationJob` responses. The final overview includes every changed placement
      in story order and flags unavailable measured media.
- [x] Validate PNG bytes/dimensions, artifact and total byte budgets; write each
      artifact atomically under its digest. Frame IDs bind target, viewport, progress,
      scene digest and renderer digest. The reviewer receives resized image contents
      loaded by the service, not local host paths. Serving a frame requires it to be
      listed in the current job's retained receipt and validates its digest.
- [x] Add a real Chrome test for the synthetic glacier fixture: detect duplicated
      nested art in the before render, verify a changed object at beginning/end,
      capture mobile/reduced motion and prove denied external requests. Mock-only
      renderer tests are not sufficient for this task. If Chrome is unavailable,
      record the real test as not run and keep capability unavailable.
- [x] Run viewer build, renderer/network tests, existing reference-page tests,
      publication build and offline runtime proof; commit
      `feat: render bounded artwork previews through the shared viewer`.

## Task 4: Orchestrate bounded generation, repair and resumable checkpoints

**Files**

- Create `apps/local-service/src/generation/artwork-workflow.ts`, `artwork-workflow.test.ts`, `artwork-workflow-recovery.test.ts`.
- Modify `apps/local-service/src/generation/{jobs,routes,chatgpt-provider}.ts`, `jobs.test.ts`, `enhancement-jobs.test.ts`, `supplied-artwork-jobs.test.ts`.
- Modify `apps/local-service/src/service.ts` for explicit workflow dependencies/capability construction; keep test injection available.

**Interfaces**

```ts
interface WorkflowStore {
  read(): Promise<ArtworkWorkflowCheckpoint | null>;
  write(value: ArtworkWorkflowCheckpoint): Promise<void>;
}
type WorkflowDependencies = {
  model: WorkflowModel;
  renderer: ArtworkReviewRenderer;
  store: WorkflowStore;
  now: () => number;
};
type ArtworkWorkflowResult = {
  candidate: GenerationCandidate;
  changes?: ArtworkChangeSet;
  reviewStatus: "complete" | "incomplete";
  findings: ReviewFinding[];
  receipts: RenderReceipt[];
};
function runArtworkWorkflow(
  input: {
    brief: StoryBrief;
    context: ArtworkContext;
    accountId: string;
    modelId: string;
    jobId: string;
  },
  deps: WorkflowDependencies,
  signal: AbortSignal,
): Promise<ArtworkWorkflowResult>;
```

- [x] Build deterministic test doubles recording model role and renderer calls.
      Assert the core order is director → builder → render → reviewer, and a high
      finding causes builder revision → render → reviewer with new digests. Assert
      a renderer failure never turns into a claimed visual review.

```ts
expect(events).toEqual([
  "director",
  "builder:opening",
  "render:opening:1",
  "reviewer:opening:1",
  "revise:opening",
  "render:opening:2",
  "reviewer:opening:2",
  "render:overview",
  "reviewer:overview",
]);
```

Define `events` in the doubles; provide one valid fixture intent and one
initial high-severity crop finding, then an empty second review. Verify the
output scene is the revised one and the old receipt is not marked current.

- [x] Run orchestration tests red. Implement a sequential controller. Preflight
      capture before any model call, inspect context, direct once, then for each
      intent build/validate/render/review and optionally revise once. Existing
      completed scenes and a style summary inform later builders. Do not send an
      entire unrelated source project to each builder when a bounded slice suffices.
- [x] Centralize model invocation through an accounting wrapper:

```ts
signal.throwIfAborted();
checkpoint.budget = reserveWorkflowCall(checkpoint.budget, deps.now());
checkpoint.attempts.push(attempt);
await deps.store.write(checkpoint); // reservation survives a crash
const response = await deps.model.invoke(request, signal);
signal.throwIfAborted();
attempt.state = "complete";
attempt.usage = response.usage;
await deps.store.write(checkpoint); // retain cost even if parsing fails
```

`attempt` is a service-generated reserved `WorkflowAttempt`; `request` is
produced by the current role. Catch errors to persist failed state without
printing raw response bodies. Wrap the entire run in the remaining 15-minute
deadline, not a fresh timeout for each call. Structural repair includes the
invalid result's bounded diagnostic and current validated draft, never merely
an instruction to regenerate every scene.

- [x] Assemble a structurally complete candidate through Part 2, capture the
      final overview and run one final cross-story review. Do not open another repair
      cycle from that last review: report remaining findings for the author. Ensure
      the 12-scene worst-case path cannot exceed 36 requests. Stop immediately on
      exhausted budgets. Only a structurally complete candidate can be retained as
      visually incomplete, with explicit unresolved coverage and acknowledgement.
- [x] Persist phase, scenes and digests after every completed stage. On restart,
      mark interrupted work resumable; retry validates all checkpoint dependencies
      before reuse and starts a new explicitly requested run. Cancellation/sign-out
      aborts model requests and browser capture. Late results after abort or an
      account switch cannot update a checkpoint to ready.
- [x] Add tests for every budget boundary, two structural repairs, four distinct
      scene revisions, scene repair isolation, stale frames, renderer-version change,
      partial call completion, crash-after-reservation, account switch, sign-out,
      cancellation during capture and source edits during retry. Inject `now` so
      deadlines are deterministic. Assert accumulated usage survives all retries.
- [x] New production generation jobs use the workflow capability; saved legacy
      jobs retain their old candidate/plan behavior. Tests may inject explicit legacy
      providers, but production must not silently downgrade a new workflow job.
      New-story assembly uses the director's fixed narrative and current creation
      acceptance; enhancement uses scope-bound changes. Both share scene rendering.
      For new stories, construct the base project with service-owned `story-${jobId}`
      and the job's creation timestamp, the current neutral-basemap defaults, staged
      supplied sources and the director's fixed prose chapters/palette. Apply the
      treatment groups to that base with add-only scope through
      `buildArtworkCandidate`. Never accept model-supplied filesystem locators,
      timestamps or project IDs. Creating the project still uses `importCandidate`;
      it does not call existing-project enhancement application.
- [x] Run workflow, provider, generation route/job tests and typecheck; commit
      `feat: orchestrate resumable visual generation with targeted repairs`.

## Task 5: Honest progress, findings and author acceptance

**Files**

- Modify `apps/editor/src/{StoryCreationScreen,GenerationProgress,GenerationResult,ArtworkChangeReview}.tsx`, `api.ts` and tests/stories.
- Modify `apps/local-service/src/generation/routes.ts`, `jobs.ts`, `routes.test.ts` and `packages/story-schema/src/generation.ts`.

**Interfaces**

```ts
type GenerationCapability = {
  visualReview: { available: boolean; reason?: string };
};
type ReviewAcknowledgement = {
  expectedDigest: string;
  acknowledgeVisualFindings?: boolean;
};
```

`GET /api/generation/status` extends the existing status response with capability.
The accept endpoint adds `acknowledgeVisualFindings`, required when current
candidate review is incomplete or unresolved high findings remain. The server
checks this against the currently reviewed digest, not a browser-only flag.

- [x] Write UI tests for capture-unavailable state, actual stage text, counted
      scenes, review artifact loading failure, unresolved findings and disabled
      competing actions. Write service tests rejecting acknowledgement for an old
      digest and acceptance without required acknowledgement.
- [x] Run tests red. Add compact capability messaging beside Generate, preserving
      usable ordinary editing and old ready candidates. Explain that original
      references and derived preview images are sent through the selected connection.
      No browser install, API-key alternative or invented completion estimate.
- [x] Map workflow phases to product copy, for example:

```ts
const phaseLabels: Record<WorkflowPhase, string> = {
  inspecting: "Reading story and artwork",
  directing: "Planning artwork",
  building: "Building artwork",
  rendering: "Preparing previews",
  reviewing: "Checking previews",
  revising: "Refining artwork",
  assembling: "Preparing your changes",
  complete: "Artwork ready for review",
};
```

Supplement building/reviewing with the actual scene name/count. Keep Cancel,
Retry and Edit instructions attached to real job states. Show findings next
to relevant before/after previews, including exactly what was not inspected.
Acknowledgement uses explicit text such as **Apply with these review notes**,
never an ambiguous generic confirmation.

- [x] Selection changes invalidate whole-story review coverage for the new
      selected-candidate digest. Reuse scene-specific findings only when scene and
      placement digests still match; label the new combination as not reviewed as a
      whole until explicitly rerun. Do not automatically spend more model calls
      when the author toggles a group. Acceptance requires acknowledgement if that
      combination has no complete matching review. Rendering previews itself can
      run without model calls under the artifact budget.
- [x] Cover screen-reader stage announcements, reduced-motion progress, retry
      after reload, no stale preview display, narrow layouts and retained brief/files.
      Run editor/service tests, UI check, typecheck and Storybook build; commit
      `feat: expose visual review progress and unresolved findings`.

## Task 6: Real browser proof, comparative evaluation and release evidence

**Files**

- Create `scripts/verify-artwork-workflow.ts`, `scripts/evaluate-artwork-workflow.ts`, `fixtures/illustration-workflow/evaluation-cases.json`.
- Extend `scripts/smoke-story-generation.ts` with deterministic workflow injection.
- Modify `README.md`, `docs/design/patterns.md`, `docs/local-projects.md`, `docs/release/desktop-release-readiness.md` only for relevant capability evidence.
- Create `docs/devlog/2026-12-04-editable-illustration-validation.md` during execution with actual results, not prefilled passes.

- [x] Browser verification runs in a temporary workspace with known image/layer
      files and a deterministic model. It exercises create and enhance, before/after
      review, targeted repair, selection/apply, edit/undo, save/reopen, recovery,
      publication, mobile and reduced motion. Assertions compare source/project/
      manifest values and require actual captured pixels and zero unauthorized
      requests. Exit nonzero on missing browser or incomplete required evidence.
- [x] Define five evaluation cases: flat supplied glacier image; prepared
      transparent glacier layers; vector-only subject; map-interrupted narrative;
      old illustrated chapter nested in a continuous scene. Each includes a brief,
      input paths, protected content assertions and expected editable objects. Keep
      the supplied recording out of committed fixtures and use synthetic imagery.
- [x] Add an evaluation command with explicit `--mock` and `--live` modes and
      output directory. Default to mock; live requires an existing connected account
      through the normal service. It must never read/print credential files. Compare
      the frozen current single-call prompt/contract with the new workflow on equal
      cases and selected model. Save input, contract/model versions, output digests,
      screenshots, call/token counts, elapsed time and failures. Label unknown usage.
- [x] Randomize A/B presentation for human review and collect a simple rubric:
      subject/style coherence, text readability, useful visible motion, editability,
      unintended content changes and number of corrections needed. Report both
      preference and extra time/usage. No live call or human score is invented when
      those checks are unavailable; mark them not run and avoid quality claims.
- [x] Run final baseline and feature checks:

```bash
yarn typecheck
yarn test
yarn check:independence
yarn check:ui
yarn format:check
yarn build
yarn build:publication
yarn storybook:build
yarn test:publishing:no-git
yarn test:offline-runtime
yarn smoke:generation --mock
node --import tsx scripts/verify-artwork-editing.ts
node --import tsx scripts/verify-artwork-workflow.ts
node --import tsx scripts/evaluate-artwork-workflow.ts --mock --output /tmp/earth-artwork-evaluation
```

- [x] Run applicable service bundle/resource and desktop smoke checks for the new
      review entry and browser capability. Document unsupported packaged capture
      explicitly; local Chrome success is not desktop target-machine proof. Preserve
      the existing release gates and independent signing/licensing requirements.
- [x] Perform inline spec/diff review, report each check as passed/failed/not run,
      and commit `test: verify visual generation and record evaluation evidence`.
      Open a ready-for-review PR, attach it to the chat, inspect CI/review feedback
      and address relevant findings. Do not merge. Mark the initiative implemented
      only for verified behavior; list artistic/live/platform validation separately.

## Plan self-review

- Contracts, budgets and durable state: Task 1.
- Distinct roles and deterministic tools: Task 2.
- Actual shared rendering and network/capture limits: Task 3.
- Bounded revision, cancellation, retry and legacy behavior: Task 4.
- Honest review/acceptance and source disclosure: Task 5.
- End-to-end evidence, evaluation and release limitations: Task 6.

## Execution record

Implemented inline. Checked steps track delivered outcomes or completed check
attempts, not an assertion that every check passed. Intermediate commit boundaries
were consolidated into milestones and equivalent file organization is documented.
See the [execution record](2026-12-05-illustration-execution.md) and
[validation report](../../devlog/2026-12-04-editable-illustration-validation.md) for
actual results, deviations and live/platform checks not run. Ready-for-review PR #54 is open; its automated review failed before producing
findings. The execution record documents this and the stalled chat attachment.
