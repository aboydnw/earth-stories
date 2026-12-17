# Scientific Raster Storytelling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan inline, task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Let authors explain classified annual raster results using editable class names/colors, a map timeline, and explicit scientific evidence in both preview and publication.

**Architecture:** Preserve ordinary prepared COG sources and their originals. Add optional scientific presentation/provenance fields and chapter-owned timelines referencing those sources; compile every frame into the existing flat publication asset collection. Extend the shared viewer rather than creating a separate editor renderer.

**Tech Stack:** TypeScript, Zod, React, shared Chakra product controls, MapLibre/deck.gl GeoTIFF rendering, existing Python raster preparation, Vitest and Chromium.

## Global constraints

- Work on `codex/raster-preparation`, PR #63; preserve unrelated desktop-planning edits.
- Keep Earth Stories independent of CNG Sandbox: no upstream runtime, API, package, deployment, submodule, or checkout dependency.
- Retain license and provenance notices for copied code. Prefer adapting interaction concepts to existing Earth Stories components.
- Preserve stable source IDs, unchanged originals, authoritative deletion checks, deterministic compilation, and verified offline delivery.
- Unknown class meanings, dates, thresholds, training counts, and validation claims stay unknown. Never infer mortality from a color or a two-digit filename year.
- The linked chat contains contradictory percentages; its analysis is context, not trusted scientific metadata or acceptance-fixture data.
- User authorized planning followed by implementation. Confirmed scope includes all three capabilities, year selection/playback, and swipe comparison.
- Timeline is map authoring, not a new grouped dataset in the Data library. Frames retain independent preparation, download, attachment and deletion lifecycles.

## Reference review

The second agent verified CNG's `EditableCategoryLegend.tsx`, `MarkAsCategoricalCard.tsx`, categorical detection, and temporal validation/ordering patterns. Earth Stories already imports category colors, but drops worker labels. CNG's temporal backend depends on hosted services; its invented fallback dates and loose spatial-bounds tolerance must not be copied.

## Task 1: Lossless scientific contracts and category rendering

**Files:**

- Modify `packages/story-schema/src/project.ts`, `publication.ts`, `compositionProject.ts`, `index.ts`, `categoricalPreparation.ts`.
- Create `packages/story-schema/src/scientificMaps.ts` and its tests.
- Modify `packages/publisher/src/compile.ts` and schema/compiler compatibility tests.
- Modify `packages/viewer/src/CogLayer.ts`, `CogOverlay.tsx`, `MapChapter.tsx` and relevant tests.
- Modify `apps/editor/src/SourcePresentationFields.tsx`, `MapLayerStyleEditor.tsx`, and tests.

**Interfaces:**

```ts
type RasterMode = "auto" | "continuous" | "categorical";
type CategoryLabels = Record<string, string>;
// Optional source presentation and chapter override fields:
// rasterMode?: RasterMode; categoryLabels?: CategoryLabels;
// Existing categoryColors remains authoritative for colors and vector compatibility.
```

- [x] Add failing round-trip tests: legacy sources remain unchanged; numeric category `1` retains a label distinct from its value; labels survive chapter overrides, composed persistence and deterministic compilation. Feature-bearing outputs require new project/publication version markers so older readers cannot silently strip scientific fields.
- [x] Run focused schema/compiler tests and verify failure on the absent fields.
- [x] Extend optional fields and feature-version detection, preserving omission on legacy inputs. Retain worker labels, falling back to the numeric value when metadata has no label. Do not replace vector category keys with raster-only numeric objects.
- [x] Add source/class UI with separate value, label and color fields; explicit raster mode preserves inactive definitions. Validate duplicate and nonfinite raster values. Reuse in shared-source and chapter-local settings.
- [x] Fix categorical pixel mapping before claiming correctness. Map exact source class values to RGBA before texture upload, avoiding reconstruction from a quantized continuous range. Preserve transparent NoData, make unmatched classes explicit, and use nearest sampling for categories. Continuous rendering retains the existing ramp.

```ts
// Rendering acceptance cases, independent of label text:
const classes = {
  "0": "#008000",
  "1": "#ff8000",
  "4": "#ffffff",
  "10000": "#0000ff",
};
// Input [0,1,4,10000,NoData] must map exactly to these four colors + transparency.
```

- [x] Verify editor persistence, compiled legends, local overrides, switching modes, duplicate values, unknown classes, sparse/wide values and NoData. Run actual GPU/browser evidence on a synthetic categorical COG.
- [x] Include the category slice, tests and durable documentation in the scientific-raster commit.

## Task 2: Scientific evidence in authoring and reader provenance

**Files:**

- Modify `packages/story-schema/src/scientificMaps.ts`, `project.ts`, feature-version detection and tests.
- Create `apps/editor/src/ScientificEvidenceFields.tsx` and tests; compose from `SourceProvenanceFields.tsx`.
- Modify `packages/viewer/src/VisualizationProvenance.tsx` and tests.
- Modify `packages/publisher/src/archive.ts` and archival tests.

**Interfaces:**

```ts
interface ScientificEvidence {
  model?: string;
  modelVersion?: string;
  imagery?: string;
  observationPeriod?: string;
  outputMeaning?: string;
  threshold?: string;
  crs?: string;
  resolution?: string;
  trainingMethod?: string;
  trainingCount?: number;
  validationMethod?: string;
  validationCount?: number;
  limitations?: string;
}
// source.provenance.scientificEvidence?: ScientificEvidence
```

- [x] Write failing tests for authoring, save/reopen, compiler preservation, reader rendering and escaped archival text. Verify zero counts are preserved, negative/noninteger counts rejected, and unknown fields omitted.
- [x] Add bounded optional fields. Use existing publisher/license/URL/transformations rather than duplicating them. Label this information as author supplied; do not manufacture technical measurements.
- [x] Add a collapsed scientific-evidence section in source details and reader provenance; render only supplied fields, including methodology and limitations alongside counts.
- [x] Verify optional empty state, keyboard access, narrow layouts and readable archival output. Include the evidence slice in the scientific-raster commit.

## Task 3: Annual COG timeline contracts, references and publication

**Files:**

- Create `packages/story-schema/src/rasterTimeline.ts` and tests.
- Modify chapter schemas in `project.ts`, `publication.ts`, compatibility/version handling and composition round trips.
- Modify `packages/story-schema/src/manualStorytelling.ts` with a separate referenced-source collector; preserve mapLayerIds' rendered-layer semantics.
- Modify `packages/publisher/src/compile.ts`, `compileValidation.ts`, dependency/preflight/verification coverage.
- Modify `apps/editor/src/sourceUsage.ts` and any store validation/reference collectors that inspect chapter source IDs.

**Interfaces:**

```ts
interface RasterTimeline {
  frames: Array<{ id: string; sourceId: string; label: string }>;
  initialFrameId: string;
}
interface PublishedRasterTimeline {
  frames: Array<{ id: string; assetId: string; label: string }>;
  initialFrameId: string;
}
// Optional map/scrolly chapter.rasterTimeline, 2–64 unique frames.
// mapReferencedSourceIds(chapter) returns primary, overlays and every timeline frame.
```

- [x] Write failing tests for missing/non-COG frames, duplicate frame IDs, empty labels, invalid initial frame, and reference/usage/deletion protection for noninitial frames.
- [x] Preserve input order; never infer years. Require prepared COG inputs and include every referenced frame as an ordinary publication asset with its normal delivery policy.
- [x] Preserve IDs and configuration through project composition adapters, save/reopen, duplication and guided-tour edits. Clear or reconcile timelines deliberately when the primary dataset changes.
- [x] Verify deterministic compilation, full frame materialization, preflight failure on missing frame data, connected-data network disclosures, and last-successful-publication preservation on failure.
- [x] Include timeline contracts and publication/reference support in the scientific-raster commit.

## Task 4: Map timeline authoring and ready-frame playback

**Files:**

- Create `apps/editor/src/RasterTimelineEditor.tsx` and tests; compose in `ChapterInspector.tsx` for map and guided-tour stops.
- Modify `packages/viewer/src/MapChapter.tsx`, map prop definitions/call sites, `TemporalControls.tsx`, `useTemporalPlayback.ts`, and related viewer tests.
- Add a focused timeline-frame handoff helper/component if needed to keep readiness/cancellation state separate from MapChapter.
- Modify shared preview and reader call sites to pass every timeline frame asset.

**Interfaces:**

```ts
// Authoring consumes prepared sources and emits the full chapter update.
// Viewer receives timelineAssets: PublicationAsset[] alongside ordinary overlays.
// Requested frame and displayed frame are distinct until readiness succeeds.
// Playback waits for the requested frame, preserving play intent during buffering.
```

- [x] Write failing tests for explicit labels/order, initial frame, removal/reorder, non-COG filtering, unavailable frame recovery, and chapter switching without leaked state.
- [x] Let authors select already prepared rasters, give each a year/label, reorder, choose the starting frame, and disable the timeline without deleting data. Existing Add data preparation remains the route for new files; no silent file/date grouping.
- [x] Reuse temporal controls for discrete selection and playback. Retain the last ready frame while the next loads, prevent stale completions from replacing newer requests, and show the displayed label separately from loading status. Stop on errors with a retryable explanation. Preserve camera/overlays and respect reduced motion.
- [x] Do not claim pixel-aligned scientific comparison without checking affine geometry, CRS, dimensions, resolution and bands. If metadata validation is not available, disclose that frames are independently georeferenced and do not offer pixel-comparison claims or resample silently.
- [x] Test all years in preview and publication, slow/error/cancel loading, rapid scrubbing, camera stability, guided-tour transitions, keyboard selection, and reduced motion.
- [x] Include the authoring/playback slice in the scientific-raster commit.

## Task 5: Product proof and PR completion

**Files:** relevant Storybook fixtures, `docs/data-preparation.md`, `docs/design/patterns.md`, provenance notices if copied code, and this plan's checkboxes.

- [x] Add synthetic scientific-raster fixtures with verified class values and explicit author-supplied labels. No unsupported factual claims about the real experiment.
- [x] Demonstrate label/color editing, continuous/categorical switching, scientific evidence, multiple annual frames and persistence after reopening.
- [x] Run `yarn typecheck`, `yarn test --exclude '**/.worktrees/**' --maxWorkers=2` with loopback/process access, `yarn check:independence`, `yarn check:ui`, changed-file formatting, `yarn build`, `yarn build:publication`, `yarn storybook:build`, publishing no-git tests and offline-runtime proof.
- [x] Verify every timeline frame offline in Chromium, not only the initial frame; exercise editor/reader keyboard and narrow layouts. Record limitations without implying native release validation.
- [x] Update PR #63 around the resulting behavior, push the scoped commit, and report validation plus any genuine remaining limitations.

## Confirmed swipe design

Use one MapLibre camera and deck canvas with screen-space clipping of two COG layers. Keep overlays above both, share the primary raster style, pause playback in comparison mode, expose explicit left/right frame selectors and an accessible divider. Preserve comparison pair and divider in authored settings and include an archival caption identifying both frames. Do not claim pixel alignment or resample inputs.

## Verification record

- Full suite: 275 files / 1,924 tests passed with unrelated nested worktrees excluded. Subsequent focused tests cover the final retry and geographic-projection fixes.
- Typecheck, UI contract, independence, changed-file formatting and diff checks pass. Repository-wide formatting remains limited by existing unrelated files and nested worktrees.
- Editor/viewer, publication fixture and Storybook builds pass; existing dependency/chunk-size warnings remain.
- Publishing without Git: 1,497 tests passed.
- Extended production offline browser proof: both synthetic COGs, swipe and later-year selection, 30 same-origin paths, no outside-origin requests. This exposed and fixed omitted angular units in geographic proj4 definitions.
- Chromium synthetic proof: exact sparse class colors and transparent NoData, edits of cached colors, delayed next-frame retention, keyboard divider, DPR 2, 390px layout and reduced motion. Captures identify the displayed frame/pair. Retry tests retain the prior frame and reject obsolete callbacks.
- Plan implementation uses exact CPU-to-RGBA mapping before GPU texture upload rather than indexed palettes. Timeline comparisons require explicit class colors or a common continuous range; no pixel alignment or resampling is claimed.
- No user analysis values, invented class meanings, confidence claims or real author projects were used as test fixtures. Desktop release/platform gates remain outside this increment.
