# Coherent story composition with familiar chapter authoring

Implemented on `codex/story-composition` from main `4296687`, following the
[approved specification](../superpowers/specs/2026-12-07-story-composition-design.md)
and [inline plan](../superpowers/plans/2026-12-07-story-composition.md).

## Behavior

- Basic chapter authoring retains the eight existing choices. Appearance and
  shared presentation controls are optional and manually editable.
- Saved project v5 normalizes text/media into stable content blocks. The existing
  editor/service use a lossless v4 authoring adapter; migration preserves the old
  file outside rolling backup retention.
- Shared scenes can span text and foreground charts/maps. Compiled publication v4
  uses the shared viewer, with complete static, phone and archival alternatives.
- AI proposals can change scoped presentation and whole-story appearance, with
  independent selection, explicit review descriptions and targeted recovery.
- Uploaded references guide styling without mandatory original-image display.
  Source intent, derivative permission and parent provenance are retained.
- Raster layers support visibility ranges, opacity keyframes and vector masks.
  The derivative provider boundary is implemented, but the current ChatGPT
  connection does not expose image editing. The UI and candidate warnings say so.

## Verification

| Check                                  | Result                                                                        |
| -------------------------------------- | ----------------------------------------------------------------------------- |
| `yarn typecheck`                       | Passed                                                                        |
| `yarn test`                            | Passed: 1,703 tests, 236 files                                                |
| `yarn check:independence`              | Passed                                                                        |
| `yarn check:ui`                        | Passed                                                                        |
| `yarn build`                           | Passed; existing large-chunk and LERC externalization warnings                |
| `yarn build:publication`               | Passed                                                                        |
| `yarn storybook:build`                 | Passed                                                                        |
| `yarn test:publishing:no-git`          | Passed: 126 tests                                                             |
| `yarn format:check`                    | Failed only on four unchanged baseline files listed below                     |
| `yarn test:offline-runtime`            | Failed on an existing map readiness timeout; reproduced on unchanged baseline |
| `verify-story-composition.ts --review` | Passed actual desktop, phone, reduced-motion and AI overview capture checks   |

A concurrent test/build run hit an asynchronous repository-option timeout in an
unchanged GitHub publishing test. Its complete 31-test file passed in isolation;
the final suite was run without competing builds.

The integration test uses a temporary project with real local PNG, CSV and GeoJSON
files and a deterministic planning/image-edit provider. It covers enhance, review,
accept, canonical save, reopen, later manual edits, reset and compilation. No real
author projects or live AI account were used as fixtures. These checks establish
system behavior, not live-model artistic quality or a supported desktop release.

The browser proof runs at 1440×900 and 390×844 with locally generated synthetic
illustration states. It verifies changing scene opacity on scroll, an actual CSV
chart, complete text, no horizontal overflow, stacked phone/reduced-motion states,
and the motion-off control. The review renderer separately captures every passage
boundary and the ordinary closing chapter. Isolated review explicitly marks live
measured media unavailable; it does not certify those measurements. Review sampling
is bounded at 24 passage views per viewport and reports omitted views.

Browser evidence (synthetic fixture, not generated artwork quality):

- [Desktop shared illustration with foreground CSV chart](story-composition-evidence/desktop-evidence.png)
- [Phone stacked states](story-composition-evidence/phone.png)
- [Browser assertions](story-composition-evidence/results.json)

## Baseline failures

The following files are unchanged from `4296687` and fail the repository-wide
formatter. All files changed by this feature pass formatting:

- `apps/local-service/src/example-assets/example-edge-of-ice/kronebreen-fronts.geojson`
- `docs/superpowers/plans/2026-10-28-production-proof-desktop-pilot.md`
- `stories/roadless-rule/assets/roadless-tongass.geojson`
- `stories/roadless-rule/assets/roadless-us-simplified.geojson`

Offline acceptance times out with map readiness `[true, false]` in the existing
GeoParquet/COG runtime fixture. WebGL is available; there are no reported runtime
errors or off-origin requests. An independent build of the unchanged `4296687`
source, without composition code in its bundle, reproduces the same result using
Node 24.21.0 and Chrome 150.0.7871.186. This feature makes no new offline-support
claim; compiler policy, failed-build preservation and verification gates remain.

## Review fixes

Inline review tightened complete text/media coverage in compiled manifests,
consecutive section references, preservation of ordinary guided map groups,
multiple shared sections in focused preview, unique headings after text deletion,
manual map editing, scoped recovery conflicts, background image provenance,
appearance-only review findings, and sampling of later composed passages.
Structured AI responses can explicitly leave design unchanged with `design: null`;
resetting appearance requires `resetDesign: true` and whole-story scope. Unused
masks/ranges accept null, and visibility ranges use named start/end values.

The original source image remains intact. The test derivative provider exercises
permissions, byte validation, parent identity, cancellation and staged output;
production image editing remains unavailable until a connection advertises it.

## PR review follow-up

Addressed all three findings in [the review](https://github.com/aboydnw/earth-stories/pull/55#issuecomment-7498051730):

- Publication inventory and manifest now use the same source selection. Unused
  references, derivatives and derivative parents stay in the editable project
  and do not enter public output. A real build/rebuild test checks both manifest
  records and output files, verifies that old derivative output disappears, and
  preserves parent provenance without publishing the parent bytes.
- Appearance-only changes retain the Atlas reader, navigation, stage and motion
  controls while applying typography, colors, spacing and text styling.
- Shared sections reject overlap with retained visual sequences in both project
  and publication validation. AI proposals can proceed only with an explicitly
  authorized sequence removal. Companion art remains visible exactly once at its
  leading, trailing or margin placement across split passages.

Regression coverage includes a sequence spanning two chapters with a new section
covering only one, authorized and unauthorized AI replacements, all three companion
placements, Atlas navigation after a typography edit, and source-file retention.

The final full suite passed 1,712 tests in 237 files. Typecheck, UI and independence
checks, application/publication/Storybook builds, 126 no-Git publishing tests, and
all changed-file formatting passed. The browser
proof passed composed desktop/phone/reduced-motion modes and Atlas desktop/phone
typography, navigation, real chart rendering, read-all content coverage and overflow
checks. The earlier baseline formatter/offline-runtime limitations remain; those
unchanged failures were not treated as fixes in this review.

- [Atlas desktop after an appearance edit](story-composition-evidence/atlas-desktop.png)
- [Atlas phone after an appearance edit](story-composition-evidence/atlas-phone.png)
- [Updated browser assertions](story-composition-evidence/review-results.json)
