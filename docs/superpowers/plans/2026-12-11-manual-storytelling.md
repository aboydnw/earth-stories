# Manual Storytelling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan inline, task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Deliver the approved manual storytelling redesign, all phases in one PR.

**Architecture:** Extend the versioned story contracts and shared renderer. Store layout and map appearance on chapters, retain shared source identity, and reuse the existing editor/save/preview paths. Extract focused UI and pure helpers for tour editing and appearance resolution.

**Tech Stack:** TypeScript, React, Zod, Vite, MapLibre, Vitest, Yarn workspaces.

## Global Constraints

- Node.js 22+ and repository-pinned Yarn 4.13.0.
- One ready-for-review PR; no merge or deployment.
- Preserve stable IDs, source provenance, atomic saves, backups and deterministic compilation.
- One interactive renderer in packages/viewer; no Chakra dependency in the reader.
- Product chrome uses @earth-stories/ui; reader themes and authored data colors remain separate domains.
- No CNG runtime, package, checkout or service dependency.
- Existing stories, examples and old publications retain their appearance unless explicitly edited.
- Never invent dates, licenses, freshness or coverage.

## Task 1: Authored contracts and compiler

Files: packages/story-schema/src/{project,publication,index}.ts; shared appearance resolver in publication.ts; packages/publisher/src/compile.ts; packages/project-store/src/store.ts; corresponding schema/compiler/store tests.

Interfaces: chapter.layout?: {width: 'inline'|'wide'|'full'}; chapter.layerOverrides?: Record<string, {visible?: boolean; presentation?: Partial<SourcePresentation>}>. Source IDs equal publication asset IDs. Article is a new explicit theme. Existing fields stay intact.

- [x] Add round-trip and compilation tests using real fixtures. Assert `compileProject(parseStoryProject({...fixture, schema: 'earth-stories/project/v4', publication: {...fixture.publication, theme: 'article'}})).publication.theme` is article; assert legacy fixture theme remains unchanged. Add invalid-reference tests and two-map shared-source isolation.
- [x] Run `yarn test packages/story-schema packages/publisher packages/project-store` and confirm missing-feature failures.
- [x] Extract the existing source-presentation object into an exported schema. Add strict optional override and layout schemas; extend current chapter contracts, preserve existing migrations and introduce v6 persistence / v5 publication selection and update parse entry points. Keep v1–v3 accepted.
- [x] Carry layout/overrides through compileChapter: `const base = {id: chapter.id, title: chapter.title, narrative: chapter.narrative, ...(chapter.layout ? {layout: chapter.layout} : {}), ...(chapter.layerOverrides ? {layerOverrides: chapter.layerOverrides} : {})}`. New blank creation explicitly writes Article, whereas copies preserve input publication settings. Update versioned producers/tests together.
- [x] Run focused suites and typecheck; commit contracts and compiler.

## Task 2: Header Preview and camera persistence

Files: apps/editor/src/{App,PublishMenu,ChapterCanvas}.tsx; useChapterCameraDraft.ts and tests; openReaderPreview.test.ts; PublishMenu.test.tsx.

Interface: camera-draft flush returns latest Camera and commits only a pending gesture; a registered flush callback runs synchronously before persist reads projectRef. Preview uses existing openReaderPreview dependency contract.

- [x] Test immediate flush before the 700ms timer and ensure no later duplicate commit. Test save failure closes tab and blocked-tab fallback follows save. Assert Publish no longer contains Preview.
- [x] Run editor targeted tests to observe failures.
- [x] Add flush method that cancels timer, commits liveCameraRef.current and returns it. Register/clear with canvas lifecycle. Invoke before save snapshots, use existing reconcileSavedDraft for concurrent edits. Add header Preview disabled without a compilable draft and retain synchronous tab reservation.
- [x] Run camera, preview, reconciliation and menu tests; commit.

## Task 3: Reader appearance and responsive layout

Files: packages/viewer/src/{StoryViewer,PublicationChapterRenderer,ScrollytellingBlock,FlyoverChapter}.tsx; viewer.css; new resolveMapAppearance.ts and tests; apps/editor/src/new ChapterLayoutEditor.tsx.

Interface: `resolveMapAppearance(chapter, assets)` returns an immutable asset lookup whose presentations merge shared defaults with local overrides; hidden layers are excluded from rendering while source provenance remains available. Width is an optional chapter attribute, ignored by Atlas.

- [x] Test Article masthead omits stock/filler copy, legacy masthead remains, and overrides never mutate shared assets. Test same-source guided stops resolve different colors and hidden layers.
- [x] Run viewer focused tests to observe failures.
- [x] Scope Article styles under `.story-publication--article`; condition masthead markup on Article. Add data width attribute and scoped responsive CSS. Make charts horizontally scroll inside their container with readable minimum width. Add layout controls for eligible chapters outside Atlas.
- [x] Resolve local appearance at map rendering boundary for all paths, including flyovers and focused/capture output. Ensure scene identity changes when overrides change. Add skip targets and reduced-motion instant camera behavior without discarding captions or states.
- [x] Run viewer suites and UI checks; commit.

## Task 4: Expanded map and map-local layer controls

Files: apps/editor/src/{App,ChapterInspector}.tsx; new MapLayerStyleEditor.tsx; chapter-editors/{MapChapterEditor,FlyoverChapterEditor}.tsx; editor stylesheet; Storybook fixtures and tests.

Interfaces: local changes call onUpdateChapter with a copied layerOverrides record. Source defaults continue through onEditSource and explicit affected-use context. Expand uses existing canvas instance and returns focus on close.

- [x] Test local opacity/color/visibility edits update the chapter rather than sources, Reset deletes overrides, and layout/style groups have distinct labels. Test expand/close/Escape and focus return.
- [x] Run focused editor tests.
- [x] Add source-aware style controls, ordered layers, visibility and reset. Reuse existing shared source inspector via explicit action. Expand the canvas through layout state without remounting it; preserve camera and original editor region.
- [x] Verify loading, missing-source, disabled, narrow and focus states; update Storybook and commit.

## Task 5: Guided stop editor and flyover polish

Files: new apps/editor/src/guidedStops.ts, guidedStops.test.ts, GuidedStopsEditor.tsx and tests; App.tsx; ChapterCanvas.tsx; FlyoverPathEditor.tsx; viewer ScrollytellingBlock.tsx.

Interfaces: pure functions find the contiguous tour, insert a captured scrolly chapter after the selected stop, reorder within its tour and remove a stop without changing unrelated IDs. Capture IDs supplied by the caller; functions remain deterministic.

- [x] Test capture retains existing cameras, insertion/reorder preserves unrelated chapters, a prose boundary splits tours, and recapture changes only the selected camera.
- [x] Run targeted tests to observe failures.
- [x] Implement contiguous-tour helpers and compact accessible stop list. Browsing a guided camera updates transient camera only; recapture commits intentionally. Keep flyover capture/scrub actions, improve labels and retain minimum two keyframes.
- [x] Verify skip, keyboard, reduced motion and closing paragraph access; commit.

## Task 6: Labs organization

Files: apps/editor/src/{App,ChapterAddMenu}.tsx and tests; README.md; docs/design/patterns.md.

- [x] Test ordinary Add chapter omits illustration creation; Labs contains new scene/AI actions, while selected illustrated chapters retain inspector access.
- [x] Run menu tests to observe failure.
- [x] Put creation controls in Story settings → Labs. Keep scene/sequence/accent inspectors for existing authored content and preserve generation routes/candidates. Update documentation entry-point wording.
- [x] Run editor tests and mock generation smoke; commit.

## Task 7: Integrated fixtures, verification and PR

Files: new fixtures/manual-article and fixtures/manual-map-led story files using copied repository sample assets with existing attribution; relevant browser verification script; docs/design reader decisions and PR evidence.

- [x] Build plain and map-led fixtures with actual data; add deterministic compilation assertions and screenshot routes.
- [x] Run all baseline checks, test:publishing:no-git and test:offline-runtime. Fix regressions and record exact results.
- [x] Exercise browser editor and compiled readers at 390/768/1024/1440px, zoom 200%, reduced motion and keyboard. Capture Article, guided and legacy comparison screenshots. Record unavailable real-device/desktop checks accurately.
- [x] Self-review diff for spec coverage, secrets, unintentional defaults, provenance loss and unrelated changes. Mark task checkboxes with actual completion only.
- [x] Commit, push codex/manual-storytelling and create one ready-for-review PR with validation evidence and screenshots. Attach PR to this chat. Do not merge or deploy.

## Integration adjustment

Main advanced to include PRs #54 and #55 during execution. Their independent
artwork scenes, normalized v5 persistence, composition renderer and shared
presentation reconciliation are preserved. See the specification addendum.
The initial redesign checkpoint is followed by an integration merge and final
validation; all phases remain in one PR. New fixtures exercise real sources and
new migration tests cover v6 persistence, pre-v6 preservation and publication v5.

Delivery: [PR #56](https://github.com/aboydnw/earth-stories/pull/56), ready for review. No merge or deployment. Validation limitations are recorded in the PR and review evidence.
