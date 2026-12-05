# Inline illustration workflow execution

User authorization: execute all three approved plans inline. Work is isolated on
`codex/editable-illustration-workflow`, based on planning commit `dc341f3`. Original
checkout edits, desktop proposals, and real author projects are preserved. No
implementation or review was delegated.

## Part 1 — editable scenes

Implemented canonical v4 scene registration, deterministic legacy migration,
publication v3 resolution, legacy generation receipt verification, validated
artwork operations, targeted session history, precise placement selection,
canvas transforms, one inspector, explicit sharing/copying, and preview-only
motion controls. The browser proof uses a synthetic nested image/illustration,
saves/reopens, verifies sharing/copying, and opens both reader preview and an
independent static publication. Old inline chapter writes remain an MCP adapter.

The first save of a legacy file preserves its exact bytes outside rolling backup
retention. This preservation was added during review and tested across 22 saves.
The shared public motion helper now rejects invalid animation bounds rather than
silently returning unchanged artwork. Touch gestures suppress browser panning
only while authoring interaction is installed.

### Validation evidence (2026-12-05)

- Node 24.21.0; Corepack/Yarn 4.13.0.
- Immutable install attempted: failed because this machine had insufficient disk
  space. Reused the original checkout's matching installed dependencies with
  hard links; workspace links resolve into the isolated checkout. No dependency
  manifests changed. Identical immutable runtime files were also linked to avoid
  duplicate build storage. Disposable outputs were removed after verification.
- Baseline typecheck passed. Two baseline full-suite failures passed when rerun
  against unchanged source (publishing UI timing and concurrent service bundle).
- Full suite: **209 files / 1,594 tests passed**. A subsequent motion validation
  regression and viewer tests: **12 passed**. Typecheck passed after that change.
- UI contract and independence checks: passed.
- Production editor/viewer build, fixture publication, and Storybook: passed.
- Publishing without Git: **126 tests passed**.
- Browser artwork journey: passed, including narrow/reduced-motion capture,
  nested ownership, undo, shared copy, reopen, and standalone publication. Browser
  assertions verify values and identities, not just screenshot existence.
- Full formatting check: failed on four unchanged files:
  `apps/local-service/src/example-assets/example-edge-of-ice/kronebreen-fronts.geojson`,
  `docs/superpowers/plans/2026-10-28-production-proof-desktop-pilot.md`,
  `stories/roadless-rule/assets/roadless-tongass.geojson`, and
  `stories/roadless-rule/assets/roadless-us-simplified.geojson`. Changed files are
  formatted separately; unrelated large datasets/plans remain untouched.
- Offline browser proof: failed loading the local DuckDB parquet extension. The
  unchanged checkout also fails its browser proof, at WebGL availability. This
  environment does not establish an offline-runtime pass; no offline support claim
  is inferred from the successful artwork publication.
- Service bundle/resource tests are included in the passing full suite. Native
  target-machine packaging/signing checks were not run; this milestone makes no
  new desktop support claim.

Inline review checked source/candidate digests, original source preservation,
canonical-vs-wire uses of inline scenes, reader-only behavior, lock/shared-edit
boundaries, and filesystem backup containment. The Part 1 changes are committed
as one coherent migration milestone rather than the plan's intermediate commits.
No separate milestone PR is opened; execution continues into Parts 2 and 3.

## Part 2 — scoped changes and recovery

Implemented explicit Add/Replace scope, service-validated independent change groups,
immutable before/after review, digest-bound selection/application, and private
project-owned recovery receipts. Whole-story coverage no longer requires three
artwork types. Recovery survives deletion of a generation job, preserves unrelated
prose and supports session undo/redo; conflicting later edits offer a separate copy.

Validation: 215 test files / 1,626 tests passed; typecheck, editor build and Storybook
passed. Focused regression bundle: 154 tests. The browser journey passed with an
explicit mock provider: two replacements, deselect one, preview/apply, publish,
discard generation, reopen, restore, undo/redo, save and independent publication.
The narrow reduced-motion screenshot was visually inspected. A proof click initially
missed the moving shape's visible bounds; corrected to its visible center. The
recovery history returns the latest 100 records, ordered by modification time.

Changed files are formatted. The baseline formatting and offline-runtime limitations
from Part 1 remain; final combined builds, publication/no-Git/smoke and offline checks
are repeated in Part 3. The dedicated browser proof covers scoped replacement more
thoroughly than the legacy smoke command; its extension is consolidated with Part 3.
Inline review covered scope, literal text edits, conflicting groups, stale review
responses, recovery crash windows, symlink rejection, provenance and retained assets.
The milestone uses one commit and the final PR remains deferred until all work.

## Part 3 — bounded visual generation

Implemented direction, per-scene construction and rendered visual review through
one selected account/model session. Deterministic service tools own validation,
scoped assembly, capture, budgets, checkpoints and application. Real shared-viewer
captures cover desktop/mobile motion, readable reduced-motion stills and final
story overviews. Failed or incomplete review is visible and requires explicit
acknowledgement of the current candidate. Retries retain completed usage and reuse
validated work only when all relevant identities match.

The final inline review added production transport coverage, bounded reference
thumbnails, preservation of unused supplied files in newly created stories, readable
still previews, and regression coverage for scene IDs matching controller/object
property names. The final combined validation is recorded in the
[validation report](../../devlog/2026-12-04-editable-illustration-validation.md),
including retained rendered fixtures and the five-case mock comparison.

Typecheck, regression suite, UI/independence checks, production viewer/editor,
Storybook, publication, no-Git publishing, service/resource checks and generation
smoke passed. Both real browser journeys passed with explicit model doubles.
Formatting still fails on four unchanged baseline files. Offline proof failed in
this host; Electron smoke could not launch the installed package's missing binary.
Live artistic evaluation and native target-machine validation were not run. These
limitations remain separate from implemented behavior and are recorded for review.

Part 3 is consolidated into one implementation/evidence milestone. Role contracts
are colocated, controlled playback enters at the shared SceneCanvas boundary, and
the actual runtime entry replaces the plan's assumed filename. Ready-for-review [PR #54](https://github.com/aboydnw/earth-stories/pull/54)
contains all three milestones. Remote checks were inspected: the sole reported
pull-request workflow, Claude Review, failed after initialization with
`is_error: true`, one turn and zero reported model usage; its logs did not expose
the underlying cause. No review comments or inline findings were posted. No remote
build/test pass is inferred. The chat attachment request stalled; the PR URL is
recorded here regardless. No merge was performed.
