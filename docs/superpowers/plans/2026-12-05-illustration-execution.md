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

Pending implementation.

## Part 3 — bounded visual generation

Pending implementation. Live artistic evaluation and target-machine validation
must be reported independently of mock/integration tests.
