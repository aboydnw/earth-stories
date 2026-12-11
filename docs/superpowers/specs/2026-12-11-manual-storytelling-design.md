# Manual storytelling redesign specification

Status: approved by the product owner on 2026-12-11. All phases ship together in one ready-for-review PR. Implementation is authorized without further approval. Do not merge or deploy.

## Outcome and scope

Make manual authoring the ordinary path from local geospatial evidence to an owned static web story. Preserve the chapter rail, focused canvas and inspector. Provide whole-story Preview, a clean Article reader, authored widths, expanded map editing, map-local styling, guided stops, and Labs. No free-placement editor, AI engine rewrite, new hosting service, or desktop release commitment.

## Accepted approach

Extend existing contracts, chapter editing and shared renderer. A separate composition engine was rejected because it duplicates state and increases migration risk. Browser editor and static reader are acceptance targets; desktop routing must remain compatible but packaged-machine validation is not a gate.

## Global constraints

- Node.js 22+ and repository-pinned Yarn 4.13.0.
- One ready-for-review PR; no merge or deployment.
- Preserve stable IDs, source provenance, atomic saves, backups and deterministic compilation.
- One interactive renderer in packages/viewer; no Chakra dependency in the reader.
- Product chrome uses @earth-stories/ui; reader themes and authored data colors remain separate domains.
- No CNG runtime, package, checkout or service dependency.
- Existing stories, examples and old publications retain their appearance unless explicitly edited.
- Never invent dates, licenses, freshness or coverage.

## Preview and save

Place Preview beside Save and Publish, remove it from Publish's menu. Reserve a tab during the gesture, persist the current draft, navigate only after success. Close reserved tabs on failure; offer a fallback link after successful save if opening was blocked. Guard repeated preview clicks. Include immediate camera edits in Save/Preview and preserve edits made during an in-flight save. Save failure must never show a stale story as current.

## Article reader

Explicit persisted Article theme for fresh blank creation only. Legacy migrations retain cng/editorial/atlas. Deliberate switching is available in story settings. Use the existing scrolling renderer, no new engine. Title aligns with prose; omit empty description/byline, stock kicker, rule and filler. Do not display created/updated as authored dates. Bundled Plus Jakarta Sans, approximately 18px/1.6 body, 65ch prose, responsive 32–52px title. Warm near-white surface, restrained accent, no map-wide decorative gradients. Hide folios and ordinary prose boxes only within Article. Preserve legends and sources. Short opening must be visible below a short title on a laptop.

## Layout

Inline, wide and full widths for maps, images and charts; guided maps and flyovers remain bounded. Article defaults: image inline, maps/charts wide. Full width respects embed bounds and gutters. Prose remains 65ch. Images retain aspect ratio. Charts keep readable labels and can scroll inside their own visual when necessary. Guided text supports left/right/below; mobile uses below. Atlas retains its established composition and does not expose inoperative width controls. Legacy unedited chapters retain layout. Captions and credits stay below visuals.

## Map editing

Expand the existing canvas, retaining selected chapter, draft camera and inspector controls. Escape/close returns focus to the trigger and the original region. This is a view change, not a separate draft. Layout and Layers & style are distinct sections. Local styling includes visibility, overlay order and supported color/opacity/legend controls. The primary source remains fixed at the bottom so ordering cannot change bounds or temporal controls; flyovers without a primary source retain that state. Overlay legends require explicit chapter-level opt-in to preserve older publications. Source data/provenance/delivery remain shared. Chapter-local overrides inherit source defaults; Reset returns to inheritance. Shared-source editing is a separate explicit action with affected-use information. Never duplicate source files to implement styling. All render/capture paths resolve overrides identically; guided steps using identical sources can still have different styling.

## Guided tours and flyovers

Consecutive scrolly chapters are one tour. Compact stop list selects, captures, recaptures, reorders and removes stops while preserving IDs and rail consistency. Move → Capture stop → add narrative → repeat. Camera browsing must not overwrite a stop; recapture is explicit. Ordinary chapter insertion splits tours; adjacent guided chapters group. Reuse flyover keyframes, captions, capture/recapture, reorder and scrub preview. Tours use discrete stops; flyovers interpolate a path. No automatic conversion. Skip links reach following content. Reduced motion removes camera travel while keeping all narratives and meaningful states reachable. Map scrolling must not trap page scrolling.

## Labs

Story settings → Labs, no opt-in switch. New AI enhancement and illustrated scenes originate there. Existing chapters/scenes/accents remain editable in context. Preserve generation review, cancel/retry, candidate recovery, sign-in and apply safeguards. Do not remove models, credentials, schemas, asset support or existing reader output. Update documentation to the new entry point.

## Contracts and compilation

Version project/publication contracts for new authored data. Migrate old versions without resetting appearance or IDs; old readers should reject unfamiliar versions instead of silently losing edits. Keep chapter-specific map presentation separate from shared assets. Resolve effective styling at renderer boundary so preview, guided maps, flyovers and captures agree. Validate override references against chapter layers. Preserve compiler policy and failed-build recovery. Include new authored fields in deterministic build hashing.

## Validation and review

Real-data plain fixture: title, two passages, photo, two-layer map and chart. Map-led fixture: intro, three guided stops, flyover and closing. Regression fixtures: editorial, Atlas, illustrated story and shared source used by two maps. Check 390/768/1024/1440px, 200% zoom, keyboard/focus, reduced motion, scroll escape, immediate camera Save/Preview, blocked tab, failed save, local style isolation and published parity. Baseline: typecheck, test, check:independence, check:ui, format:check, build, build:publication, storybook:build. Also test:publishing:no-git and test:offline-runtime. Include screenshots and exact validation limitations in PR; no desktop support claim.

## Risks resolved by implementation evidence

Current cameras debounce 700ms: flush must occur before snapshotting a save. Source styling currently lives on shared assets: use immutable per-chapter resolution rather than source mutation. Guided scene cache keys currently include only asset IDs: style changes must participate or resolve per active stop. Source schemas and generation contracts have version literals: audit all producers, not just browser types. App.tsx is large: extract bounded controls/helpers rather than add another editing engine.

## Integration with newly merged composition and artwork work

During implementation, PRs #54 and #55 merged into main. Their artwork registry,
normalized content persistence, optional presentation and contextual artwork
editing are retained. Manual reader fields use normalized project v6 and
publication v5; the editor/service retain the established v4 authoring projection.
Older stories without these fields retain v5 persistence and v3/v4 publications.
A pre-v6 backup preserves the previous bytes when a story adopts new fields.
Shared presentation continues to own section arrangement; chapter visual widths
are bounded within their containing presentation rather than escaping it.
Labs creates independent artwork scenes through the merged registry contract.
