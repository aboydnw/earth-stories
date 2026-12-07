# Editable illustration workflow: implementation and validation

Implemented inline in the isolated `codex/editable-illustration-workflow` branch.
This is implementation evidence, not a supported desktop release or an artistic
quality claim. The approved specifications remain the scope reference; this branch
contains their implementation pending review.

## What changed

The authored v4 project stores named, independently editable artwork scenes and
explicit placements. Existing inline artwork migrates deterministically; compiled
publications retain their v3 contract. The shared viewer selects the actual clicked
placement and object, including illustrations nested inside continuous artwork.
Authors can move/resize, name, group, reorder, hide, lock and animate objects,
undo/redo, explicitly share scenes, or make a local copy. Whole PNGs remain whole
images; prepared layers remain independently editable. No automatic segmentation
or image-generation provider was introduced.

Enhancement distinguishes Add from Replace, validates exact replacement targets,
and presents independent before/after change groups. Selection and application are
bound to a candidate digest. Private project-owned recovery receipts survive job
deletion, restore only matching affected values, preserve unrelated edits, and offer
a separate copy after conflicting later edits.

New production generation separates direction, single-scene construction and visual
review through the existing selected account/model and streamed structured-response
transport. The service owns scope, validation, rendering, assembly and application.
The roles have no filesystem, publishing, arbitrary network or native tool-calling
authority. Shared edit/motion helpers are available as narrow internal tools.

Actual shared-viewer captures cover desktop/mobile, five motion samples, reduced
motion stills and final story overview sheets. Still previews retain readable native
proportions. Only allowlisted bundled resources and service-read local images enter
capture; reference webpage capture retains its separate scripts-disabled policy.
Capture capability is checked before spending model calls. Image artifacts and
provider thumbnails have byte/dimension limits and digest-bound receipts.

Checkpoints reserve every request before dispatch and retain completed usage before
parsing. Runs allow 12 scenes, 36 requests, two structural repairs, one visual revision
per scene, four total visual revisions and a 15-minute deadline. Retry preserves
cumulative costs and reuses work only when source, references, actual prompt/schema,
scene, renderer, account and model identities match. Selection spends no model calls
and invalidates whole-story review. Incomplete review or unresolved high findings
requires explicit acknowledgement of the current candidate.

## Validation results

| Check                                                             | Result                                                                                                                                                                |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Type checking                                                     | Passed                                                                                                                                                                |
| Full regression suite                                             | 225 files / 1,661 tests passed in the final combined run                                                                                                              |
| UI contract and repository independence                           | Passed                                                                                                                                                                |
| Editor/viewer production build, including inert `review.html`     | Passed                                                                                                                                                                |
| Fixture publication build                                         | Passed                                                                                                                                                                |
| Storybook build, including review states                          | Passed                                                                                                                                                                |
| Publishing without Git                                            | 126 tests passed                                                                                                                                                      |
| Generation smoke                                                  | Passed: legacy flow and bounded workflow with explicit doubles                                                                                                        |
| Real browser editing/replacement/recovery/publication             | Passed                                                                                                                                                                |
| Real browser workflow capture/create/repair/replace/recover       | Passed                                                                                                                                                                |
| Capture allowlist/CSP rejection checks                            | Passed                                                                                                                                                                |
| Five-case mock comparison through actual capture                  | All ten case/pipeline runs passed                                                                                                                                     |
| Service relocation/import and desktop resource fixtures           | Passed; review entry included                                                                                                                                         |
| Full formatting check                                             | Failed on the same four unchanged baseline files listed below; changed files formatted                                                                                |
| Offline runtime browser proof                                     | Failed in this host: latest run timed out in `Runtime.evaluate`; earlier run failed loading DuckDB's local parquet extension; unchanged baseline also fails its proof |
| Electron smoke                                                    | Could not launch: installed Electron package lacks its executable; desktop build completed                                                                            |
| Live model generation / human artistic comparison                 | Not run; no scores or quality improvement inferred                                                                                                                    |
| Native installed macOS/Windows capture, signing and release gates | Not run; no support claim                                                                                                                                             |

Unchanged formatting failures:

- `apps/local-service/src/example-assets/example-edge-of-ice/kronebreen-fronts.geojson`
- `docs/superpowers/plans/2026-10-28-production-proof-desktop-pilot.md`
- `stories/roadless-rule/assets/roadless-tongass.geojson`
- `stories/roadless-rule/assets/roadless-us-simplified.geojson`

This host ran out of disk space. Matching installed dependencies and identical,
unchanged runtime/story fixture bytes were shared with the original checkout using
hard links; source edits and authored projects were preserved. Disposable build and
publication outputs were removed after checks. The final editing/offline proofs used
a process-local test preparation wrapper to hard-link immutable runtime files into
temporary publications; publication compilation itself was separately verified with
ordinary copies. No production copy behavior was changed.

The real capture proof uses an explicit temporary Chrome launcher with `--no-sandbox`
because this host cannot launch Chrome's normal sandbox. Production capture keeps
normal Chrome sandboxing and reports unavailable capability when it cannot start.
No browser or Electron installation was attempted automatically.

## Rendered evidence

These are synthetic verification fixtures, deliberately including old nested artwork
and visible movement. They establish capture behavior, not illustration quality.

![Five real desktop motion frames](illustration-workflow-evidence/desktop-motion-sheet.png)

![Real mobile reduced-motion still](illustration-workflow-evidence/mobile-still.png)

## Comparison protocol

The five cases are flat supplied glacier art, prepared transparent layers, vector-only
artwork, map-interrupted narrative, and an existing illustration inside a continuous
scene. The retained pre-workflow planner's code and schemas are frozen in
`fixtures/illustration-workflow/baseline-contract.json`. The harness saves inputs,
protected-content checks, model/contract identifiers, output digests, screenshots,
request counts, token usage when available, elapsed time and failures. It creates
randomized A/B image folders and blank human-review forms for subject/style coherence,
readability, visible motion, editability, unintended changes and corrections needed.

The explicit mock produces one baseline request versus six workflow requests in each
case, intentionally forcing one repair. These are orchestration counts; mock token
usage is unknown and local timings exclude live inference latency. See the
[recorded mock results](illustration-workflow-evidence/mock-evaluation.json). Live and
human preference results are **not run**. The live command requires the normal local
service's connected account and explicitly creates named synthetic fixtures; it never
reads credential files or silently downgrades normal generation to the baseline.

## Inline review and execution adjustments

Implementation and review stayed inline as requested. Role contracts are colocated
in one module to share strict schema conversion and scope checks. The service entry
point is `runtime.ts` (the plan's `service.ts` name was an assumption). Controlled
progress is applied at the shared `SceneCanvas` boundary, covering chapters,
sequences and accents without duplicating playback logic in every placement.

Intermediate task commits were consolidated into three coherent milestones. The
standalone browser journeys cover the UI and publication path; the second journey
uses the actual capture engine and service controller with deterministic model roles.
The existing smoke script also covers the new controller with explicit capture
and model doubles. The comparative baseline is an explicit diagnostic endpoint;
ordinary production jobs require the new capture workflow.

Review checked migration/receipt compatibility, placement ownership, bounded prose
edits, shared-scene isolation, immutable candidate selection, atomic recovery crash
windows, symlink/path rejection, stale UI replies, late cancellation/account changes,
request reservations, invalid-output costs, retry invalidation, readable capture
artifacts, renderer network authority and retained supplied-file completeness.

## Pull request review

[PR #54](https://github.com/aboydnw/earth-stories/pull/54) is ready for review and
has not been merged. The reported GitHub Actions workflow was Claude Review.
[Its run](https://github.com/aboydnw/earth-stories/actions/runs/47471126788) failed
after initialization with `is_error: true`, one turn and no reported model usage.
The log did not reveal the underlying provider error. No inline findings or review
comments were posted. This does not establish either a completed external review
or a remote build/test pass.

## PR feedback follow-up (2026-12-05)

Addressed all three findings in the review of `1831a2a`:

- Pending recovery records are reconciled when listing history or preparing a
  restore, under the project write lock. Confirmation compares only the saved
  affected scenes, placements and supporting text. Unrelated prose edits no longer
  hide recovery after a save/receipt interruption. Unsaved changes do not provide
  confirmation, and unmatched or pre-save receipts remain pending.
- A non-cancellation capture/reviewer failure for an already valid scene now records
  incomplete review and allows subsequent scenes to be built. Final assembly still
  requires every scene, builder failures still propagate, and cancellation cannot
  become a ready candidate.
- Zero-opacity SVG layer groups no longer accept pointer input. Hidden layers remain
  selectable from the object list. The real browser proof includes an overlapping
  hidden foreground layer and confirms selection of the visible object beneath it.

Regression tests first reproduced the reported failures. After the fixes, all 32
focused tests and the broader 75-file / 371-test affected suite passed. Typecheck,
editor/viewer production build, changed-file formatting, UI/independence checks and
Git whitespace checks passed. The real browser editing/replacement/recovery/static
publication journey passed with its explicit mock provider. The full repository
suite was not repeated for this focused follow-up; its prior result is above.

The build reused identical immutable runtime bytes through hard links to fit this
host, and the browser proof retained the previously documented test-only Chrome and
publication preparation accommodations. A real-model replacement could not be run:
the existing loopback service reported `configured: false`. No credentials were
accessed and no live-quality claim is made.
