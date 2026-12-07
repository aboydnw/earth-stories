# Story Composition Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan inline, task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preserve simple chapter authoring while enabling editable, coherent presentation across text, illustration and data media.

**Architecture:** Persist normalized v5 content and chapter groups; keep a lossless chapter-authoring adapter for existing editor/service consumers. Compile optional presentation sections into the shared viewer, and let bounded AI proposals modify presentation independently of protected content.

**Tech Stack:** TypeScript, Zod, React, existing SVG/canvas/image facilities, Vitest, Yarn workspaces.

## Global Constraints

- Node.js 22+ and pinned Yarn 4.13.0.
- Preserve exact narrative, chapter IDs, measured data, source provenance and reader links.
- One shared interactive renderer for preview and publication.
- No arbitrary authored HTML/CSS/JavaScript execution.
- A complete basic story requires no advanced presentation controls.
- Wording and reading order are protected by default; editorial proposals are separate.
- Preserve local service authority, atomic saves, locks, backups and compiler-owned delivery policy.
- Execute inline; the user explicitly waived the post-plan approval pause.

## File responsibilities

- `packages/story-schema/src/composition.ts`: bounded design/section/step contracts and reference validation.
- `packages/story-schema/src/compositionProject.ts`: normalized persisted content, chapter groups and lossless authoring conversion.
- `packages/story-schema/src/compositionEditing.ts`: reconciliation and reset operations shared by editor/service.
- `packages/story-schema/src/compositionChanges.ts`: staged scoped presentation proposal validation.
- `packages/story-schema/src/project.ts`, `publication.ts`, `index.ts`: versioned contracts and public exports.
- `packages/project-store/src/store.ts`, `importCandidate.ts`: canonical persistence and migration backups.
- `packages/publisher/src/composition.ts`: resolve presentation content/assets for publication.
- `packages/viewer/src/ComposedStory.tsx`, `composition.css`: shared section rendering and settled alternatives.
- `apps/editor/src/StoryPresentationEditor.tsx`: optional manually editable appearance/composition controls.
- `apps/local-service/src/generation/`: existing director/builder/reviewer, candidate and recovery integration.
- `apps/local-service/src/generation/artwork-derivatives.ts`: validated image-edit provider boundary.

## Task 1: Canonical content and lossless conversion

**Files:** Create `composition.ts`, `compositionProject.ts`, `compositionProject.test.ts`; modify schema exports/project parser and project-store persistence; extend store migration tests.

**Interfaces:**

- `toComposedProject(project: StoryProject): ComposedProject` normalizes a chapter-authoring projection.
- `fromComposedProject(project: ComposedProject): StoryProject` recreates the authoring projection.
- `composedProjectSchema` validates persisted v5 input before conversion.
- `storyPresentationSchema` validates structured appearance, sections and steps.

- [x] Write conversion tests proving content is stored once and maps/charts/images survive round trips. Use actual schema fixtures, including special Markdown whitespace and existing artwork placements.

```ts
const source = parseStoryProject(legacyFixture);
const saved = toComposedProject(source);
expect(saved.schema).toBe("earth-stories/project/v5");
expect(saved.chapters[0]).not.toHaveProperty("narrative");
expect(fromComposedProject(saved)).toEqual(source);
```

- [x] Run `yarn vitest run packages/story-schema/src/compositionProject.test.ts`; confirm the missing conversion behavior fails.
- [x] Implement discriminated text/media blocks, deterministic IDs, chapter preset/group references, and strict structural validation. Keep existing chapter editor types as an explicitly documented in-memory projection. Reject unknown content IDs, duplicate ownership and unsupported media.

```ts
const textBlock = z
  .object({
    id: z.string().min(1),
    kind: z.literal("text"),
    markdown: z.string(),
  })
  .strict();
const group = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    preset: z.enum([
      "prose",
      "image",
      "map",
      "scrolly",
      "chart",
      "video",
      "flyover",
      "illustrated",
    ]),
    contentIds: z.array(z.string().min(1)),
  })
  .strict();
```

- [x] Route persisted v5 reads through validation and conversion. Replace project-file writes with `JSON.stringify(toComposedProject(project), null, 2)` in normal saves and candidate imports; advance migration backup checks to v5. Candidate transport may retain the chapter projection; persisted files must not.
- [x] Run conversion, schema, store/import and artwork recovery tests; fix failures before committing `feat: normalize persisted story content and preserve chapter authoring`.

## Task 2: Presentation references and safe manual edits

**Files:** Create `compositionEditing.ts`, `compositionEditing.test.ts`; extend `composition.ts`, project contract and tests.

**Interfaces:**

- `validatePresentation(project: StoryProject): string[]` reports scope/reference/order failures.
- `reconcilePresentation(previous: StoryProject, next: StoryProject): StoryProject` reconciles ordinary content edits.
- `resetPresentation(project: StoryProject): StoryProject` removes optional layout while preserving content.
- `contentForChapter(chapter: ProjectChapter)` exposes stable content IDs to editor and AI.

- [x] Add tests for duplicate/missing references, sections across mixed chapter types, unchanged content after reset and deleting/reordering a covered chapter.

```ts
expect(resetPresentation(composed).chapters).toEqual(composed.chapters);
expect(validatePresentation(withDuplicateContent)).not.toEqual([]);
expect(validatePresentation(withReorderedProtectedContent)).not.toEqual([]);
```

- [x] Run `yarn vitest run packages/story-schema/src/compositionEditing.test.ts` and confirm expected failures.
- [x] Implement section layouts, steps, scene progress and bounded design controls. Presentation can cover a contiguous subset; uncovered content flows normally. Within a composed section each content item appears once in primary reading flow. Reject overlaps and out-of-order coverage. Stable IDs survive ordinary text edits; explicit splits generate identified blocks without changing text.

```ts
const step = z
  .object({
    id: z.string().min(1),
    contentIds: z.array(z.string().min(1)).min(1),
    sceneProgress: z.number().min(0).max(1),
    mediaPlacement: z.enum(["inline", "stage"]),
  })
  .strict();
```

- [x] Reconciliation preserves valid shared sections; deletion removes deleted references; incompatible order changes return explicit diagnostics rather than destroying artwork. Reset drops presentation only.
- [x] Run schema/editing tests and commit `feat: add validated story presentation and reconciliation`.

## Task 3: Compile and render coherent mixed-media sections

**Files:** Create publisher `composition.ts` and tests; viewer `ComposedStory.tsx`, `composition.css`, tests; modify `compile.ts`, `publication.ts`, `StoryViewer.tsx`, archival rendering and dependency collection as required by asset use.

**Interfaces:**

- `compilePresentation(project, compiledChapters, compiledScenes)` resolves all referenced content and assets deterministically.
- `ComposedStory({manifest, snapshotMode})` renders the publication's resolved presentation using existing media components.

- [x] Add compile/reader tests for text+image+chart+map composition, no duplicate headings/media, unchanged data/provenance, referenced scene assets in publication dependencies, and complete reduced-motion content.

```tsx
render(<StoryViewer manifest={mixedManifest} snapshotMode />);
expect(screen.getByText("The glacier retreated.")).toBeTruthy();
expect(screen.getAllByText("The glacier retreated.")).toHaveLength(1);
expect(compileProject(project)).toEqual(compileProject(project));
```

- [x] Run targeted publisher/viewer tests to establish failures.
- [x] Resolve content references at compile time. Reuse existing media rendering and source policy. The stage can retain one background while foreground media changes; narrative remains readable HTML. Use section-local scroll progress, a passive listener with animation-frame scheduling, and cleanup on unmount.

```ts
const progress = Math.max(
  0,
  Math.min(1, (viewportAnchor - stepTop) / Math.max(1, stepHeight)),
);
const state = start + (end - start) * progress;
```

- [x] Use static states for print/reduced motion and a stacked phone layout. Preserve real chapter anchors. Ensure composed output participates in archival and snapshot paths; add explicit errors for unresolved media. Scope CSS under the composed reader.
- [x] Run compile/viewer/dependency tests, typecheck and publication fixture build. Commit `feat: render composed stories across preview and publication`.

## Task 4: Optional appearance and advanced presentation editor

**Files:** Create `StoryPresentationEditor.tsx`, tests and Storybook fixture; modify `App.tsx` at story settings and chapter mutation boundary; retain `ChapterAddMenu.tsx` behavior.

**Interfaces:** `StoryPresentationEditor({project, onChange})` emits a complete validated authoring projection and offers reset without content deletion.

- [x] Add user-interaction tests: basic chapter creation requires no advanced controls; manually select chapters for a shared section, choose a scene/layout/progress, edit text after composition and reset.

```tsx
await user.click(screen.getByRole("button", { name: "Advanced presentation" }));
await user.click(screen.getByRole("button", { name: "Use simple layout" }));
expect(lastProject.chapters).toEqual(original.chapters);
```

- [x] Run editor tests and observe feature failures.
- [x] Implement collapsed advanced controls, normal labels, shared-scope messaging, layout/scene/progress selectors, bounded typography/spacing/surface choices and error messages. Keep the existing palette editor. Manual grouping and editing must work without an AI connection. Feed ordinary project edits through presentation reconciliation.
- [x] Add stable narrow/empty/error/reduced-motion fixture states. Run editor tests and UI checks. Commit `feat: expose optional story appearance and shared presentation controls`.

## Task 5: Scoped AI presentation proposals and recovery

**Files:** Create `compositionChanges.ts` and tests; modify `artworkChanges.ts`, `artworkWorkflow.ts`, generation `artwork-roles.ts`, `artwork-changes.ts`, workflow assembly/review capture, review UI, and artwork revision recovery.

**Interfaces:** Optional presentation changes belong to independent artwork change groups; `applyPresentationChange(source, change, scope)` checks chapter scope and protected content before application. Recovery records include before/after presentation and design values.

- [x] Test protected text/order/data, rejecting partial-scope global design, independent group selection, conflicts between shared sections, save/reopen/recovery after unrelated edits, and explicit review descriptions.

```ts
expect(() =>
  applyPresentationChange(source, globalChange, partialScope),
).toThrow();
expect(candidate.chapters).toEqual(source.chapters);
expect(restored.presentation).toEqual(source.presentation);
```

- [x] Run affected tests and confirm failures.
- [x] Extend director output with optional presentation/design changes and expose stable content IDs in context. Keep geometry in the builder. Apply validated sections only after referenced scenes exist. Show design/layout changes in review; no silent global changes. Include composed whole-page frames in actual visual review.
- [x] Extend recovery snapshot/conflict matching to presentation values; guard overlapping groups and selection/replay. Reset/copy behavior must not lose independently edited content.
- [x] Run generation, scope, selection, recovery and review UI tests. Commit `feat: let enhancement compose existing content with reviewable design changes`.

## Task 6: References, derivatives and raster scene states

**Files:** Extend reference/source/scene schemas and scene frame rendering; create `artwork-derivatives.ts` and tests; modify supplied-artwork UI/preparation, provider capability boundary and generation workflow.

**Interfaces:** A reference records `usage: 'reference' | 'display'` and `allowDerivatives`. A derivative records its parent source ID and transformation. An optional provider edit capability returns validated staged PNG assets; unavailable capability is explicit.

- [x] Test reference-only success without inserting the original; disallowed derivative rejection; unavailable image editing; independent raster-state visibility; original/derived provenance and cancelled/invalid asset cleanup.

```ts
expect(() =>
  validateArtworkDeliverables(groupsWithoutOriginal, referenceBrief, assets),
).not.toThrow();
await expect(prepareDerivative(disallowedReference, request)).rejects.toThrow();
```

- [x] Run the relevant tests and observe expected failures.
- [x] Remove forced original-display validation for reference-only artwork. Keep explicit display requests validated. Add provider capability handling, validated staged image derivatives, parent attribution and scene state/mask support. Never infer supported image editing from text generation support; show capability limitations clearly.
- [x] Run supplied-artwork, scene frame, provider and workflow tests. Commit `feat: support reference-led artwork and traceable raster derivatives`.

## Task 7: Integrated verification and delivery

**Files:** Update product/architecture/design/MCP/publication guidance, test fixtures, migration coverage and devlog; maintain existing instructions.

- [x] Add an integration fixture containing ordinary and composed sections, real local test image/CSV/GeoJSON assets and a deterministic fake provider. Use it to exercise save/reopen, enhance/review/apply, manual edits, reset and publication. Never use a real author project as a disposable fixture.
- [x] Exercise the shared reader at desktop and phone sizes, with motion enabled/disabled, and inspect output images. Compare content coverage with the source; do not infer visual success from unit tests.
- [x] Run `yarn typecheck`, `yarn test`, `yarn check:independence`, `yarn check:ui`, `yarn format:check`, `yarn build`, `yarn build:publication`, `yarn storybook:build`, `yarn test:publishing:no-git`, `yarn test:offline-runtime`. Record passes/failures/limitations.
- [x] Review the complete diff inline for data loss, scope escape, duplicate content, migrations, recovery, media accessibility and dependency policy. Fix findings and repeat only affected checks.
- [x] Update documentation with implemented behavior and actual evidence. Commit and prepare a ready-for-review pull request using the repository template, link it to the task and report material limitations. Do not merge or deploy.

## Coverage review

Task 1 owns the normalized schema and lossless migration. Task 2 owns referential integrity and safe editing. Task 3 owns all reader/publication behavior. Task 4 owns simple and advanced manual authoring. Task 5 owns scoped AI composition and recovery. Task 6 owns reference intent, derivatives and raster states. Task 7 owns whole-product validation, docs and review. Each task must pass its behavior tests before being checked complete.

Execution evidence: Tasks 1–2 passed 125 schema/store tests and repository typecheck. The full-suite server permission restriction was resolved; a concurrent build encountered an intentionally failing in-progress test and will be rerun after implementation.

Tasks 3–4 evidence: 410 publisher/viewer/schema tests passed; build and publication fixture build passed. Six focused editor tests, UI contracts and typecheck passed. Full browser inspection remains in Task 7.

Task 5 evidence: 48 scoped proposal, workflow, recovery, review and editor tests passed; repository typecheck passed. Shared sections are editable artwork targets and appear in actual viewer capture.

Task 6 evidence: 294 generation/schema/store/editor tests passed and typecheck passed. Image editing is an explicit optional provider capability; the current ChatGPT connection does not provide it. Reference-led vectors, uploaded raster layers, visibility ranges and masks work now. Unsupported derivative generation is explained rather than claimed.

Task 7 verification: the final full suite passed 1,703 tests in 236 files. Typecheck,
independence, UI contracts, application/publication builds, Storybook and 126 no-Git
publishing tests passed. Actual browser proofs covered desktop scrolling, foreground
CSV charts, phone stacking, reduced motion, pause, text coverage and horizontal
overflow. Shared-viewer overview captures include every passage and an ordinary
closing chapter. Generative derivative flow was exercised with a deterministic
provider and real local PNG/CSV/GeoJSON files, not a live image-editing service.

Two baseline limitations remain: repository formatting fails on four unchanged
files (three GeoJSON fixtures and an older plan); offline runtime acceptance times
out on the existing GeoParquet/COG map. The same offline timeout was reproduced
from the unchanged 4296687 baseline, with no off-origin requests or runtime errors.
See the development log for the exact evidence and scope.

Delivery: [PR #55](https://github.com/aboydnw/earth-stories/pull/55) is ready for review.
The PR is linked and attached to the task (attachment succeeded during review
follow-up). No merge or deployment was performed.
