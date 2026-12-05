# Scoped Artwork Changes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan inline, task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Let authors replace selected artwork, review independent change groups and recover accepted replacements without changing protected story content.

**Architecture:** A staged change set is applied to an immutable source through a pure candidate builder. Selection rebuilds a digest-bound candidate on the service; normal atomic project application persists accepted changes and a private targeted recovery record. Part 1's scene registry and operations are prerequisites.

**Tech Stack:** TypeScript, Zod, local generation service/project store, React/UI package, Vitest, existing CDP browser verification.

## Global Constraints

- Use Node.js 24+ for execution because the local-service package requires it; this also satisfies the repository guide's Node.js 22+ minimum. Use Corepack and the repository-pinned Yarn 4.13.0.
- Keep editable `StoryProject` separate from compiled `PublicationManifest`.
- Candidate generation, author application, publication building and public deployment remain separate operations.
- Local service/store retain filesystem authority, loopback binding, contained paths, per-project locks, atomic saves, backups and stale-source checks.
- Never use real author projects as disposable fixtures.
- Full requirements: [artwork changes spec](../specs/2026-12-04-artwork-changes-design.md) and [shared constraints](../specs/2026-12-04-editable-illustration-workflow-design.md#shared-constraints).
- Execute inline after Part 1 passes. Preserve its compatibility adapters and legacy accepted receipts.

## Task 1: Authoritative change-set contract and candidate assembly

**Files**

- Create `packages/story-schema/src/artworkChanges.ts`, `artworkChanges.test.ts`; export from `index.ts`.
- Create `apps/local-service/src/generation/artwork-changes.ts`, `artwork-changes.test.ts`.
- Modify `packages/story-schema/src/generation.ts` and `apps/local-service/src/generation/enhancement.ts` to support the new result alongside legacy plans.

**Interfaces**

```ts
type ArtworkPlacementWrite =
  | {
      kind: "chapter";
      chapterId: string;
      sceneId: string;
      alt: string;
      caption: string;
    }
  | {
      kind: "sequence";
      sequence: NonNullable<StoryProject["visualSequences"]>[number];
    }
  | {
      kind: "accent";
      accent: NonNullable<StoryProject["visualAccents"]>[number];
    };
type ArtworkChange = {
  id: string;
  reason: string;
  scenes: ArtworkScene[];
  removeTargets: ArtworkTarget[];
  placements: ArtworkPlacementWrite[];
  insertedChapters: {
    afterChapterId: string | null;
    chapter: Extract<StoryProject["chapters"][number], { type: "illustrated" }>;
  }[];
  textEdits: EnhancementTextEdit[];
};
type ArtworkChangeSet = {
  version: 1;
  sourceDigest: string;
  groups: ArtworkChange[];
  selectedIds: string[];
};
type ArtworkScope = {
  mode: "add" | "replace";
  chapterIds: string[];
  replacementTargets: ArtworkTarget[];
};
function buildArtworkCandidate(
  source: StoryProject,
  changes: ArtworkChangeSet,
  scope: ArtworkScope,
  assets: GeneratedAsset[],
): GenerationCandidate;
function compareArtworkChanges(
  source: StoryProject,
  candidate: StoryProject,
  groups: ArtworkChange[],
): ArtworkChangeSummary[];
type ArtworkChangeSummary = {
  id: string;
  reason: string;
  kind: "added" | "modified" | "replaced";
  chapterIds: string[];
  before: ArtworkTarget[];
  after: ArtworkTarget[];
};
```

Export `EnhancementTextEdit = z.infer<typeof enhancementTextEditSchema>` from the
existing schema. Validate groups <=12, bounded reasons <=2000 characters,
unique IDs, exact selected-ID subsets and all limits inherited from the spec.
The service supplies `sourceDigest` and initial selection; the model cannot.

- [x] Create a replacement fixture from Part 1's `makeArtworkProject`: clone the
      chapter scene under `replacement-opening`, name it, and create a group that
      removes `{kind:"chapter",id:"opening"}` and writes a chapter placement with
      that new scene. Compute the source digest with existing `digestBytes`.
- [x] Add the negative scope test first.

```ts
it("rejects replacement outside the author's selected targets", () => {
  const source = makeArtworkProject();
  const old = resolveArtworkScene(source, { kind: "chapter", id: "opening" });
  const changes: ArtworkChangeSet = {
    version: 1,
    sourceDigest: digestBytes(JSON.stringify(source)),
    selectedIds: ["replace-opening"],
    groups: [
      {
        id: "replace-opening",
        reason: "Use the supplied visual style",
        scenes: [{ ...old, id: "replacement-opening", name: "New opening" }],
        removeTargets: [{ kind: "chapter", id: "opening" }],
        placements: [
          {
            kind: "chapter",
            chapterId: "opening",
            sceneId: "replacement-opening",
            alt: "New opening",
            caption: "",
          },
        ],
        insertedChapters: [],
        textEdits: [],
      },
    ],
  };
  expect(() =>
    buildArtworkCandidate(
      source,
      changes,
      { mode: "add", chapterIds: ["opening"], replacementTargets: [] },
      [],
    ),
  ).toThrow(/selected artwork/i);
});
```

- [x] Run `yarn vitest run apps/local-service/src/generation/artwork-changes.test.ts` red.
- [x] Implement immutable assembly in this order: verify source digest and group
      scope; validate all groups for target conflicts; select groups; insert only
      new registered scenes; remove authorized placements; preserve original prose
      when removing a chapter's illustration; write placements; insert allowed
      interludes; apply bounded exact text edits; validate schema/protected content;
      compile; calculate candidate digest. The digest construction is identical to
      existing candidates:

```ts
const data = { project: parsedProject, assets: includedAssets, warnings };
return { ...data, digest: digestBytes(JSON.stringify(data)) };
```

`parsedProject`, `includedAssets` and `warnings` are the assembler's validated
local results. Include staged assets referenced by selected scenes; preserve
original source records byte-for-byte. Reject new scenes that reuse an existing
registry ID. Retain original unreferenced scenes for recovery. Adding artwork
over an existing illustrated chapter is allowed only if the review explicitly
shows the old/new combination; never imply it replaced the old scene.

- [x] Add positive replacement, deselection, shared-scene isolation, map/source
      preservation, duplicate target, overlapping sequence, credits-only coverage,
      invalid inserted position, protected prose and exact text-limit tests.
      Compare source and candidate metadata/sources/publication plus unchanged
      original chapter fields. Test two groups competing for the same source chapter
      fail instead of silently imposing an order.
- [x] Run targeted schema/generation/publisher tests and typecheck; commit
      `feat: stage scoped artwork change sets`.

## Task 2: Produce scoped changes and remove coverage quotas

**Files**

- Modify `apps/local-service/src/generation/{chatgpt-provider,enhancement-direction,visual-treatment,vector-plan,jobs}.ts` and their tests.
- Create `apps/local-service/src/generation/artwork-change-provider.ts`, `artwork-change-provider.test.ts`.
- Modify `packages/story-schema/src/{generation,visualTreatmentEligibility}.ts` and tests.

**Interfaces**

```ts
// Add optional capability to the existing GenerationProvider interface.
planArtwork?(brief: StoryBrief, references: PreparedReference[],
  signal: AbortSignal, source: StoryProject, scope: ArtworkScope): Promise<{
    groups: ArtworkChange[]; warnings: string[]; usage: Record<string, unknown>;
  }>;
```

- [x] Write a provider test accepting a whole-story treatment with one purposeful
      sequence and zero inserted chapters/accents. Verify protected context and
      replacement allowlists reach the prompt and the service rejects unauthorized
      group output even when the provider returns it.
- [x] Run the provider/visual-treatment tests red. Implement the strict change
      schema and `planArtwork` using the existing account/model selection and streamed
      request path. Reuse bounded reference preparation; separate prompt/schema
      construction into `artwork-change-provider.ts`. Keep one validation repair for
      this transitional single-call provider. Existing new-story `plan` remains.
- [x] Replace three-output quotas with scope/placement checks and explicit
      considered-chapter coverage notes. Use text stating the changed behavior:

```ts
export const wholeStoryDirection =
  "Consider the entire narrative and explain where artwork helps. " +
  "Choose fewer purposeful visual moments when appropriate. " +
  "No new chapter or particular mix of placement types is required. " +
  "Keep existing map groups continuous and do not decorate credits to meet coverage.";
```

Retain geometric, source, text, overlap and animation validation. Update
eligibility so map-heavy stories can use companion art without mandatory
prose sequences. Require at least one valid change, not all placement types.

- [x] New enhancement jobs use `planArtwork` when available; old checkpointed
      plans use the legacy assembler. A provider lacking replacement capability
      returns an explicit unsupported state before generation, never falls back to
      silently adding artwork. Persist scope in the immutable job source metadata.
- [x] Run provider, whole-story, supplied-artwork and enhancement job tests;
      commit `feat: generate scoped artwork changes without placement quotas`.

## Task 3: Review selection, exact candidate acceptance and UI

**Files**

- Modify `apps/local-service/src/generation/{jobs,routes}.ts`, `{jobs,routes,enhancement-jobs}.test.ts`.
- Create `apps/editor/src/ArtworkChangeReview.tsx`, `ArtworkChangeReview.test.tsx`, `ArtworkChangeReview.stories.tsx`.
- Modify `apps/editor/src/{StoryCreationScreen,GenerationResult}.tsx`, `api.ts` and associated tests/stories.
- Modify `packages/story-schema/src/generation.ts` to store the optional change set/scope with compact summaries.

**Interfaces**

```ts
// New method on GenerationJobs; serialized by the existing per-job lock.
selectChanges(id: string, input: {
  expectedDigest: string; selectedIds: string[];
}): Promise<GenerationJob>;
// Extend accept options. A digest is mandatory for change-set jobs, not legacy jobs.
accept(id: string, options?: { expectedDigest: string }): Promise<{
  projectId: string; candidateDigest: string;
}>;
```

Routes: `POST /api/generation/jobs/:id/selection` with the selection body and
`POST /api/generation/jobs/:id/accept` with `{expectedDigest}`. Reject unknown
fields, repeated/unknown IDs, payloads >64 KiB and actions on active/accepted jobs.
`preview` and `accept` use exactly the stored selected candidate.

- [x] Extend the disposable `GenerationJobs` fixture to produce two independent
      groups. Assert deselecting one rebuilds the preview and acceptance to the same
      project, and a previous digest fails:

```ts
const ready = await jobs.get(jobId);
const selected = await jobs.selectChanges(jobId, {
  expectedDigest: ready.candidate!.digest,
  selectedIds: [firstChangeId],
});
await expect(
  jobs.accept(jobId, { expectedDigest: ready.candidate!.digest }),
).rejects.toThrow(/changed|digest|review/i);
const accepted = await jobs.accept(jobId, {
  expectedDigest: selected.candidate!.digest,
});
expect((await store.read(accepted.projectId)).chapters).toEqual(
  selected.candidate!.project.chapters,
);
```

Define `jobId`, `firstChangeId`, `jobs` and `store` using the existing
enhancement-job setup and the two-group fixture. No global real workspace.

- [x] Run service tests red; implement selection with the same integrity and
      source verification paths as preview. Accept reassembles from selected groups,
      compares digests, then uses `store.applyEnhancement`. Never trust a project
      posted by the UI. An empty selected set can be stored for review but cannot apply.
- [x] Add Add/Replace mode and placement thumbnails to the brief. Default old
      briefs to Add. Preserve choices on retry/edit instructions. Render review cards
      using compiler/viewer previews, not model-supplied images of an imagined result.
      Show reasons, source coverage and exact supporting text edits. Link each card
      to its candidate chapter/placement; preserve the user's editor selection.
- [x] Use a monotonic request sequence in React to ignore late selection responses:

```ts
const sequence = ++selectionRequest.current;
const next = await api.selectGenerationChanges(id, {
  expectedDigest,
  selectedIds,
});
if (sequence === selectionRequest.current) setJob(next);
```

Serialize requests per current digest or refetch on conflict; do not dispatch
simultaneous updates with the same expected digest and assume last-write-wins.
Disable Apply while selection is pending, on zero groups, or on preview failure.
Preserve old all-or-nothing review for legacy candidates.

- [x] Test keyboard selection, long labels, empty/error states, narrow layout,
      latest-response ownership, disabled actions, preview destination and supporting
      edit visibility. Run service/editor tests, typecheck and Storybook build;
      commit `feat: review and apply selected artwork changes`.

## Task 4: Recover accepted artwork independently of generation records

**Files**

- Create `packages/story-schema/src/artworkRevisions.ts` and export it.
- Create `packages/project-store/src/artwork-revisions.ts`, `artwork-revisions.test.ts`.
- Modify `packages/project-store/src/store.ts`, `store.test.ts`, `index.ts`.
- Add bounded artwork-revision routes in `apps/local-service/src/service.ts` and route tests in `server.test.ts`/`security.test.ts`.
- Add client methods in `apps/editor/src/api.ts` and recovery controls/tests to `ArtworkInspector.tsx`.

**Interfaces**

```ts
type ArtworkRevisionValues = {
  scenes: ArtworkScene[];
  placements: ArtworkPlacementWrite[];
  chapterText: { id: string; narrative: string }[];
  chapterTypes: { id: string; type: "prose" | "illustrated" }[];
};
type ArtworkRevision = {
  version: 1;
  id: string;
  sourceDigest: string;
  candidateDigest: string;
  status: "pending" | "committed";
  targets: ArtworkTarget[];
  before: ArtworkRevisionValues;
  after: ArtworkRevisionValues;
};
type ArtworkRestore =
  | { kind: "restore"; project: StoryProject }
  | { kind: "copy-only"; scene: ArtworkScene; reason: string };
function prepareArtworkRestore(
  current: StoryProject,
  revision: ArtworkRevision,
  target: ArtworkTarget,
): ArtworkRestore;
```

At apply time, derive the explicit before/after projections from the original and
validated candidate. Store only affected values, not a second full source
snapshot. Public service responses expose summaries, never the private receipt.

- [x] Write the recovery test: accept replacement, delete its generation record,
      reopen the project, restore the old artwork, and verify source data plus an
      unrelated prose edit survive. Then change the affected scene and assert the
      same restore offers copy-only.
- [x] Run the store test red. Add an optional final revision argument to
      `store.applyEnhancement`. Under the existing project lock, write a pending
      contained revision atomically before saving; after save mark committed. Retry
      recognizes the candidate and finalizes the same receipt ID. Inject failures
      before project save and after project save to prove no partial narrative
      update and one receipt after recovery.
- [x] Add `GET /api/projects/:id/artwork-revisions` and
      `POST /api/projects/:id/artwork-revisions/:revisionId/restore-preview` returning
      a validated draft result after comparing expected project revision. No route
      directly overwrites the project. The editor commits the result through its
      ordinary draft/save/history path. IDs are strict service-issued identifiers;
      arbitrary receipt paths and symlinks are rejected.
- [x] Restore only affected values whose recorded after-state still matches.
      A sequence replacement group is restored as a whole with its dependent text;
      the UI names the affected chapters. Copy-only imports the previous scene with
      a new ID and leaves current placements untouched until explicitly placed.
      Uncommitted orphan revisions remain unavailable for restore; do not infer a
      committed receipt from an unrelated current project.
- [x] Run store/service/editor tests and verify supplied assets survive discard;
      commit `feat: recover replaced artwork after generation cleanup`.

## Task 5: Complete the scoped enhancement journey

**Files**

- Extend `scripts/verify-artwork-editing.ts` and `scripts/smoke-story-generation.ts`.
- Modify `README.md`, `docs/design/patterns.md`, `docs/local-projects.md`.

- [x] Run a disposable browser flow: select two replacements; generate mocked
      change groups; inspect before/after; keep one; preview/apply; reopen; restore;
      save; publish. Verify protected sources, map state and text against the initial
      snapshot. Verify the publication contains exactly the applied selection.
- [x] Document whole-story meaning, explicit replacement, review groups and
      targeted recovery. Remove obsolete three-output quotas from maintained docs;
      preserve historical plans with a superseded-status note rather than rewrite history.
- [x] Run all baseline checks plus `yarn test:publishing:no-git`,
      `yarn test:offline-runtime`, `yarn smoke:generation --mock` and the artwork
      browser proof. Record actual results, including limitations of mocked art.
- [x] Inline review the diff, commit `test: verify scoped artwork replacement and recovery`,
      and open/attach a ready-for-review PR if delivering this milestone separately.
      Continue Part 3 from verified code; do not merge as part of this workflow.

## Plan self-review

- Scope, groups, preservation and whole-story changes: Tasks 1–2.
- Exact selected preview, stale protection and accessible review: Task 3.
- Durable recovery and atomic crash behavior: Task 4.
- Full authoring/publication journey and documentation: Task 5.

## Execution record

Implemented inline; see [execution evidence](2026-12-05-illustration-execution.md).
Final combined release checks and the single ready-for-review PR are tracked in Part 3.

Checked steps track delivered outcomes or completed check attempts. Intermediate
commit boundaries were consolidated; the execution record and final validation
report record actual pass/fail/not-run results.
