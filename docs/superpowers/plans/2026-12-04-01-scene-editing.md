# Named Scene Editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan inline, task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Make every visible illustration selectable and editable through one named scene/object model, preserving old stories and publication behavior.

**Architecture:** Project v4 stores reusable scenes and placement references. A pure operation layer serves both the editor and future generation tools; the compiler resolves scenes into the existing publication v3 contract. Optional viewer interaction reports selection to the editor without adding product UI to reader publications.

**Tech Stack:** TypeScript, Zod, React, existing Chakra-backed UI package, Vitest/Testing Library, existing CDP browser test infrastructure.

## Global Constraints

- Use Node.js 24+ for execution because the local-service package requires it; this also satisfies the repository guide's Node.js 22+ minimum. Use Corepack and the repository-pinned Yarn 4.13.0.
- Keep editable `StoryProject` separate from compiled `PublicationManifest`.
- `@earth-stories/viewer` remains the only interactive story renderer; no Chakra dependency enters that package.
- Preserve stable chapter/source IDs, source attribution, authored colors and existing facts. Do not invent licenses, dates, measurements or provenance.
- Never use real author projects as disposable fixtures.
- Preserve unrelated working-tree changes; execute inline in an isolated worktree.
- Full requirements: [scene editing spec](../specs/2026-12-04-scene-editing-design.md) and [shared constraints](../specs/2026-12-04-editable-illustration-workflow-design.md#shared-constraints).

Execution record: [inline implementation and validation](2026-12-05-illustration-execution.md).
The installation fallback, consolidated milestone commit, and existing-check
limitations are recorded there; checked steps mean executed, not an assertion
that every environment-dependent check passed.

## Execution preparation

- [x] Read `executing-plans`, `using-git-worktrees`, `test-driven-development` and `verification-before-completion`; follow the approved inline workflow. Create `codex/editable-illustration-workflow` at the approved planning commit, carrying the planning documents, without moving or discarding unrelated changes.
- [x] Run `node --version`, `corepack enable`, `yarn --version`, `yarn install --immutable`, `yarn typecheck`, and `yarn test`. Record baseline failures separately; do not repair unrelated desktop plans or formatting.
- [x] Read `docs/product.md`, `docs/architecture.md`, `docs/design/{README,patterns,components}.md`, `docs/local-projects.md`, `docs/publication.md`, `docs/plans/offline-publication.md` and the PR template.

## Task 1: Canonical scene registry and lossless compatibility

**Files**

- Create `packages/story-schema/src/artwork.ts`, `artworkMigration.ts`, `artwork.test.ts`, `artworkMigration.test.ts`, `test-fixtures/artwork.ts`.
- Modify `packages/story-schema/src/project.ts`, `index.ts`, `generation.ts`, `schema.test.ts`, `generation.test.ts`.
- Keep existing `illustration.ts`, `visualSequences.ts`, `visualAccents.ts` wire/publication scene schemas available; add explicit v4 placement schemas in `artwork.ts` rather than changing the meaning of legacy exports.

**Interfaces**

```ts
type ArtworkTarget = { kind: "chapter" | "sequence" | "accent"; id: string };
type ArtworkOrigin = {
  kind: "authored" | "supplied" | "generated" | "unknown";
  generationId?: string;
};
type ArtworkLayer = SceneLayer & {
  name: string;
  hidden: boolean;
  locked: boolean;
  origin: ArtworkOrigin;
};
type ArtworkScene = Omit<SceneDefinition, "layers"> & {
  id: string;
  name: string;
  origin: ArtworkOrigin;
  layers: ArtworkLayer[];
  groups: { id: string; name: string; layerIds: string[] }[];
};
type ArtworkPlacement = {
  target: ArtworkTarget;
  sceneId: string;
  chapterIds: string[];
  alt: string;
  caption: string;
};
function listArtworkPlacements(project: StoryProject): ArtworkPlacement[];
function resolveArtworkScene(
  project: StoryProject,
  target: ArtworkTarget,
): ArtworkScene;
function migrateArtworkV3(project: StoryProjectV3): StoryProject;
```

`StoryProjectV3` remains exported as the old inferred type. `StoryProject` becomes
v4. Use Zod schemas as runtime authorities and infer types where possible. Scene
and layer names are trimmed 1–200 characters; scene IDs are opaque 1–512 character
strings. Group IDs are scene-scoped, unique and distinct from layer IDs. Validate
group references and membership; retain current scene and placement limits.

- [x] Add a shared synthetic fixture. Its construction starts with a valid raw
      v3 project and calls `parseStoryProject`, so tests can also exercise migration.

```ts
export const legacyArtworkProject = () => ({
  schema: "earth-stories/project/v3",
  id: "story-artwork",
  metadata: {
    title: "Fjord",
    description: "Synthetic illustration test",
    author: null,
    created: "2026-12-04T00:00:00.000Z",
    updated: "2026-12-04T00:00:00.000Z",
  },
  basemap: {
    id: "neutral",
    label: "Neutral",
    styleUrl: "https://example.com/style.json",
    attribution: null,
  },
  sources: [
    {
      id: "original",
      kind: "image",
      label: "Original illustration",
      path: "assets/swatch.png",
      delivery: "included",
    },
  ],
  chapters: [
    {
      id: "opening",
      type: "illustrated",
      title: "At the ice",
      narrative: "The original narrative.",
      alt: "Old line drawing",
      caption: "",
      scene: {
        width: 1000,
        height: 600,
        layers: [
          { id: "old-shape", kind: "path", pathData: "M 0 0 L 1 0 L 1 1 Z" },
        ],
      },
    },
  ],
  visualSequences: [
    {
      id: "fjord-sequence",
      alt: "Supplied fjord",
      caption: "",
      steps: [{ chapterId: "opening", start: 0, end: 1 }],
      scene: {
        width: 1000,
        height: 600,
        layers: [
          {
            id: "original-image",
            kind: "image",
            sourceId: "original",
            alt: "Fjord",
          },
        ],
      },
    },
  ],
});
export const makeArtworkProject = () =>
  parseStoryProject(legacyArtworkProject());
```

- [x] Add the lossless identity test before the implementation.

```ts
it("keeps nested chapter and sequence artwork independently addressable", () => {
  const p = makeArtworkProject();
  expect(p.schema).toBe("earth-stories/project/v4");
  expect(p.artworkScenes).toHaveLength(2);
  expect(
    resolveArtworkScene(p, { kind: "chapter", id: "opening" }).layers[0].id,
  ).toBe("old-shape");
  expect(
    resolveArtworkScene(p, { kind: "sequence", id: "fjord-sequence" }).layers[0]
      .id,
  ).toBe("original-image");
  expect(parseStoryProject(p)).toEqual(p);
  expect(makeArtworkProject()).toEqual(p);
});
```

- [x] Run `yarn vitest run packages/story-schema/src/artworkMigration.test.ts`; confirm the intended missing-v4 behavior fails.
- [x] Implement deterministic IDs and explicit v4 parsing. The migration core uses
      the following identity rule and replaces each embedded scene with its registry reference:

```ts
const legacySceneId = (kind: ArtworkTarget["kind"], originalIndex: number) =>
  `legacy-${kind}-${originalIndex}`;
const migrateLayer = (layer: SceneLayer, index: number): ArtworkLayer => ({
  ...layer,
  name:
    layer.kind === "image"
      ? layer.alt.trim() || `Image ${index + 1}`
      : layer.kind === "text"
        ? layer.text.trim().slice(0, 200) || `Label ${index + 1}`
        : `Shape ${index + 1}`,
  hidden: false,
  locked: false,
  origin: { kind: "unknown" },
});
```

Truncate all inferred names to 200 characters. Keep original alt/text intact.
Preserve existing chapter IDs/order and independent scenes even when geometry
matches. Validate referenced scenes by placement requirements. Reject duplicate
scene IDs, unresolved scene IDs and group members belonging to two groups.

- [x] Add v1/v2/v3/v4 round trips, shared references, missing references and a
      valid legacy project with >64 illustrated chapters (no new global scene cap).
      Run `yarn vitest run packages/story-schema/src`; update only canonical-version
      expectations, retaining raw legacy fixtures as compatibility evidence.
- [x] Commit `feat: add canonical named artwork scenes with legacy migration`.

## Task 2: Resolve authoring scenes at every existing boundary

**Files**

- Create `packages/publisher/src/artworkResolution.ts`, `artworkResolution.test.ts`.
- Modify `packages/publisher/src/compile.ts`, `compileValidation.ts`, `chapterSources.ts`, `focusedPreview.ts`, `readiness.ts`, `compile.test.ts`, `focusedPreview.test.ts` and `visualSequences.test.ts`.
- Create `apps/local-service/src/generation/job-migration.ts`, `job-migration.test.ts`.
- Modify `apps/local-service/src/generation/{jobs,candidate,enhancement,enhancement-context}.ts`, `packages/story-schema/src/generation.ts`, `apps/local-service/src/generation/{jobs,enhancement-jobs}.test.ts`.
- Update canonical project construction/consumption in `apps/editor/src/App.tsx`, `reconcileVisualSequences.ts`, `reconcileVisualSequences.test.ts`, `apps/local-service/src/examples.ts`, `packages/project-store/src/store.test.ts`, `apps/mcp/src/tools.test.ts` and `scripts/smoke-story-generation.ts`.

**Interfaces**

```ts
function resolveProjectArtwork(project: StoryProject): StoryProjectV3;
type MigratedJob = {
  job: GenerationJob;
  changed: boolean;
  legacyReceipt?: {
    candidateDigest: string;
    sourceDigest?: string;
  };
};
function migrateGenerationJob(raw: unknown, rawSource?: unknown): MigratedJob;
```

- [x] Capture a publication-v3 baseline from the old fixture before replacing
      compiler internals. Store the full semantic manifest fixture, omitting only
      build bookkeeping. Assert v4 compilation matches it, including hidden=false
      geometry, layer order and image references.

```ts
it("resolves references without leaking authoring metadata", () => {
  const p = makeArtworkProject();
  const resolved = resolveProjectArtwork(p);
  expect(resolved.schema).toBe("earth-stories/project/v3");
  const chapter = resolved.chapters[0];
  if (chapter.type !== "illustrated") throw new Error("fixture");
  expect(chapter.scene.layers[0]).not.toHaveProperty("name");
  expect(chapter.scene.layers[0].id).toBe("old-shape");
  expect(resolved.visualSequences?.[0].scene.layers[0]).toMatchObject({
    kind: "image",
    sourceId: "original",
  });
});
```

- [x] Run `yarn vitest run packages/publisher/src/artworkResolution.test.ts` and observe the missing resolver failure.
- [x] Implement one boundary adapter using an exact metadata-stripping projection.
      Compiler/publication validation and dependency discovery consume its v3 result;
      no persisted dual scene representation is introduced.

```ts
const renderScene = (scene: ArtworkScene): SceneDefinition => {
  const { id, name, origin, groups, layers, ...geometry } = scene;
  return {
    ...geometry,
    layers: layers.map((layer) => {
      const { name, hidden, locked, origin, ...renderable } = layer;
      return { ...renderable, opacity: hidden ? 0 : renderable.opacity };
    }),
  };
};
```

Do not remove hidden image references from dependency checks. Focused preview
must filter registry entries to included placements before reducing sources.
Reconciliation splits sequence geometry into newly identified scenes and
updates only those placements, leaving other shared uses unchanged. Each
sequence segment retains sampled start/end tracks and original layer IDs.

- [x] Implement generation-job migration as a loader transaction: verify the raw
      legacy candidate's digest before schema coercion; normalize source, candidate
      and plan adapters; recompute canonical digests; persist the legacy receipt and
      new checkpoint atomically. Preserve accepted receipts. On hash mismatch,
      report integrity failure and leave raw files untouched. Test interrupted
      migration restart, pre-migration acceptance receipts, ready preview/apply and
      retry of an old validated plan. Never reinterpret retired raster jobs.
- [x] Update project creation/import/MCP boundaries to parse through v4. Keep
      provider wire plans compatible using the resolver/assembler adapters. Search
      `rg -n '\.scene|storyProjectV3Schema|project/v3' apps packages scripts` and classify
      each production reference as legacy wire, publication, or canonical authoring;
      retain the first two and convert the last. This is a migration audit, not a
      blanket search-and-replace.
- [x] Run `yarn typecheck`, publisher/schema/store/MCP tests and generation
      compatibility tests; commit `refactor: resolve named scenes across authoring and publication`.

## Task 3: Shared atomic operations and artwork undo

**Files**

- Create `packages/story-schema/src/artworkEditing.ts`, `artworkEditing.test.ts` and export from `index.ts`.
- Create `apps/editor/src/useArtworkHistory.ts`, `useArtworkHistory.test.ts`.
- Adapt `apps/editor/src/illustrationLayerEditing.ts` and its tests to delegate to shared transform helpers.

**Interfaces**

```ts
type SceneEdit =
  | { kind: "rename-scene"; name: string }
  | { kind: "rename-layer"; layerId: string; name: string }
  | { kind: "set-hidden" | "set-locked"; layerIds: string[]; value: boolean }
  | { kind: "translate"; layerIds: string[]; dx: number; dy: number }
  | { kind: "resize"; layerIds: string[]; factor: number }
  | { kind: "opacity"; layerIds: string[]; value: number }
  | { kind: "reorder"; layerIds: string[]; direction: "forward" | "backward" }
  | { kind: "group"; id: string; name: string; layerIds: string[] }
  | { kind: "ungroup"; groupId: string }
  | { kind: "remove"; layerIds: string[] }
  | { kind: "add-layer"; layer: ArtworkLayer }
  | { kind: "duplicate-layer"; layerId: string; newLayerId: string }
  | {
      kind: "replace-motion";
      layerIds: string[];
      preset: "still" | "rise" | "left" | "right" | "closer";
    }
  | { kind: "set-layer"; layer: ArtworkLayer };
type EditResult =
  { ok: true; project: StoryProject } | { ok: false; message: string };
function applyArtworkEdit(
  project: StoryProject,
  target: ArtworkTarget,
  edit: SceneEdit,
  shared: boolean,
): EditResult;
function copyArtworkHere(
  project: StoryProject,
  target: ArtworkTarget,
  newSceneId: string,
): EditResult;
function reuseArtworkScene(
  project: StoryProject,
  target: ArtworkTarget,
  sceneId: string,
): EditResult;
function setSceneMotion(
  scene: ArtworkScene,
  layerIds: string[],
  preset: "still" | "rise" | "left" | "right" | "closer",
): ArtworkScene;
```

`shared:false` rejects editing a multiply used scene until the user chooses a
copy or explicitly enters shared editing. `set-layer` preserves ID/kind and
validates source references, locks and bounds; it supports label/source edits
without bypassing the operation layer. Add/duplicate-layer operations accept
caller-generated unique IDs and validated layer data through the same checks.

- [x] Add a test targeting the enclosing scene, not the chapter scene.

```ts
it("moves only the selected scene and preserves absolute track offsets", () => {
  const p = makeArtworkProject();
  const result = applyArtworkEdit(
    p,
    { kind: "sequence", id: "fjord-sequence" },
    { kind: "translate", layerIds: ["original-image"], dx: 0.1, dy: 0 },
    false,
  );
  if (!result.ok) throw new Error(result.message);
  expect(
    resolveArtworkScene(result.project, {
      kind: "sequence",
      id: "fjord-sequence",
    }).layers[0].x,
  ).toBeCloseTo(0.1);
  expect(
    resolveArtworkScene(result.project, { kind: "chapter", id: "opening" }),
  ).toEqual(resolveArtworkScene(p, { kind: "chapter", id: "opening" }));
  expect(
    resolveArtworkScene(p, { kind: "sequence", id: "fjord-sequence" }).layers[0]
      .x,
  ).toBe(0);
});
```

- [x] Run the test red; implement immutable edit → full schema validation → result.
      Return explicit errors for unknown IDs, locked members and invalid bounds.
      Use this transform core for a translated group:

```ts
const translate = (
  layer: ArtworkLayer,
  dx: number,
  dy: number,
): ArtworkLayer => ({
  ...layer,
  x: layer.x + dx,
  y: layer.y + dy,
  keyframes: layer.keyframes.map((k) => ({ ...k, x: k.x + dx, y: k.y + dy })),
});
```

Resize all selected resting bounds about their top-left union pivot, including
keyframe x/y; multiply widths/heights, preserve per-keyframe scale/rotation.
Reorder group members as a stable block. Opacity assigns the requested value
to each selected member, explicitly labelled in group controls. Removing a
member removes its group membership; remove empty groups. Hidden is independent
of opacity, so showing an object restores its authored value.
`reuseArtworkScene` rebinds only an existing placement to an existing scene,
preserves the old scene for later reuse/recovery, and validates placement
limits. It never copies geometry implicitly. Test reuse followed by explicit
shared editing and reuse followed by copy-here.

- [x] Add lock, shared-copy, group resize/animation, maximum bounds, remove-last,
      collision and no-mutation-on-error tests. Assert a motion replacement is the
      only preset action that changes existing keyframes.
- [x] Implement `useArtworkHistory(projectId)` with `commit(before,after,gestureId)`,
      `undo(current)`, `redo(current)` and `reset()`. Store only artwork/placement
      patches with expected values, cap at 50 entries, coalesce a gesture, and
      preserve unrelated prose changes. Reject undo when affected values diverge.
      Test project switching, saved-state changes, redo invalidation and errors.
- [x] Run targeted schema/editor tests and typecheck; commit `feat: add atomic scene editing and undo`.

## Task 4: Match visible artwork selection to the inspector

**Files**

- Create `packages/viewer/src/ArtworkInteraction.tsx`, `ArtworkInteraction.test.tsx`.
- Modify `packages/viewer/src/{SceneCanvas,IllustratedChapter,VisualSequence,ChapterVisualAccent,FocusedChapterViewer,PublicationChapterRenderer}.tsx` and `index.ts`.
- Create `apps/editor/src/ArtworkInspector.tsx`, `ArtworkInspector.test.tsx`, `ArtworkInspector.stories.tsx`, `artworkSelection.ts`, `artworkSelection.test.ts`.
- Modify `apps/editor/src/{App,ChapterCanvas,ChapterInspector,IllustrationInspector,VisualSequenceInspector,VisualAccentInspector,ArtworkLayerEditor,IllustrationLayerControls,ChapterAddMenu}.tsx`, `App.visualSequence.test.tsx` and `ChapterAddMenu.test.tsx`.

**Interfaces**

```ts
type ArtworkSelection = {
  target: ArtworkTarget;
  sceneId: string;
  layerIds: string[];
  progress: number;
};
type ArtworkInteraction = {
  target: ArtworkTarget | null;
  layerIds: string[];
  progress: number | null;
  onSelect: (target: ArtworkTarget, layerId?: string) => void;
};
// Viewer-only optional context; the editor supplies state and product controls.
const ArtworkInteractionProvider: React.Provider<ArtworkInteraction | null>;
function ArtworkInspector(props: {
  project: StoryProject;
  selection: ArtworkSelection;
  onSelect: (value: ArtworkSelection) => void;
  onEdit: (edit: SceneEdit) => void;
  onCopyHere: () => void;
  error: string | null;
}): React.ReactElement;
```

- [x] Write the nested-ownership regression in `App.visualSequence.test.tsx`:
      render the synthetic project; click `[data-artwork-kind="sequence"]
[data-layer-id="original-image"]`; assert the inspector names the original
      image; change horizontal position; assert the outer scene changed and the
      old chapter scene did not. Clicking the old graphic must select its own scene.
- [x] Run the test red. Add typed scene-root targets and context callbacks to
      all three renderers. Do not rely on nearest chapter ID alone. The object event
      boundary stops selection bubbling, not ordinary viewer interaction:

```tsx
onPointerDown={interaction ? event => {
  event.stopPropagation();
  interaction.onSelect(target, layer.id);
} : undefined}
```

Render outlines in the same transformed SVG group as the selected layer.
With no authoring context, render the existing reader semantics and no handles.
Provide keyboard list selection rather than adding every SVG path to the tab order.

- [x] Build the single inspector using shared `InspectorSection`, `FormField`,
      `TextInput`, `SelectInput`, `ActionButton` and `StatusNotice`. Show associated
      placements, scene name, origin, all uses, shared/copy choices and a named
      object/group list; expand controls only for the selection. Preserve chapter
      content forms. Thin legacy inspector wrappers delegate scene controls here.
      Use explicit stacking labels and a selected-scene progress control. Retain
      numeric position inputs as a precise/keyboard path beside direct manipulation.
      Add **Use existing scene** with a named thumbnail picker and an explicit
      explanation that this creates a shared use. Show every affected chapter in
      shared mode and retain **Make a copy here** as the local-edit path.
- [x] Implement drag/resize handles in authoring mode. Convert pointer coordinates
      through the root SVG's inverse screen transform, then normalize by scene
      width/height; this accounts for responsive viewBox cropping and preview zoom.
      Capture the pointer for the gesture, calculate edits from the gesture's
      initial scene (never compound deltas from already changed geometry), and
      release on pointer-up/cancel. Commit one history entry at gesture end. Add
      keyboard arrow movement and numeric inputs through the same edit operation.
      Test dragging at two canvas scales and a mobile crop, pointer cancellation,
      group resize and selection of an object with a nonzero animation transform.
- [x] Route scene changes through the operation/history layer. Clamp preview
      progress to the selected step; changing the selected scene changes the scrubber
      owner. Scrubbing must never call `changeProject`/save. Preserve selection on
      reorder and repair it on deletion. Show invalid edits without losing input.
- [x] Add fixtures/tests for hidden/locked/grouped objects, shared-use copy,
      empty selection, missing source, validation error, 390px width, keyboard focus,
      reduced motion and a nested scene with duplicate layer IDs in different scenes.
      Assert the reader DOM has no authoring controls when context is absent.
- [x] Run viewer/editor tests, UI token check, typecheck and Storybook build;
      commit `feat: select and edit the artwork visible in the canvas`.

## Task 5: End-to-end evidence and durable documentation

**Files**

- Create `scripts/verify-artwork-editing.ts`, `fixtures/illustration-workflow/story.json` and a local synthetic image asset copied from `fixtures/illustrated-river/assets/swatch.png`.
- Modify `README.md`, `docs/design/patterns.md`, `docs/local-projects.md`, `docs/mcp.md`; use correct source/deployment boundaries in each.

- [x] Build a browser proof using the repository's CDP approach and a temporary
      workspace. Reproduce nested selection, transform/undo, shared-copy, save/reopen,
      reader preview and publication. Assert exact selected IDs and final project
      values, not only screenshot existence. Include narrow and reduced-motion captures.
- [x] Document v4 authoring, legacy read compatibility, publication v3 resolution,
      shared-versus-copy semantics and the Image/Illustrated scene/Guided map language.
      Document that old applications cannot edit v4; do not overwrite the preserved
      pre-migration backup or imply backward write compatibility.
- [x] Run the full check set once after changes stabilize:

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
node --import tsx scripts/verify-artwork-editing.ts
```

- [x] Record passed/failed/not-run outcomes with reasons. Check service/desktop
      resource packaging if touched; never substitute local build success for
      target-machine verification. Perform inline diff review and commit
      `test: verify editable artwork across preview and publication`.
- [x] Mark Part 1 complete only after its journey passes. Open a ready-for-review
      PR if delivering this milestone separately, attach its URL to the chat, and
      continue Part 2 from the verified branch without merging.

## Plan self-review

- Schema, migration, generation receipts and compiler compatibility: Tasks 1–2.
- Stable ownership, named layers/groups, reuse, transforms and undo: Tasks 3–4.
- UI states, reader parity, preservation and browser evidence: Tasks 4–5.
- No artistic-quality claim is made by this milestone.
