# Editor feedback: December 12

Approved scope from recording `riffrec-2026-12-12-1136-6123dd.zip`:

- 00:39–03:08: remove redundant canvas/inspector headings, Editing label,
  Workspace link and chapter count; group Story settings with the story title.
- 03:19–04:44: keep new maps selected, use a neutral Add a layer state, and
  remove the top readiness banner. Preserve real contextual failures and
  authoritative publishing checks.
- 04:45–06:30: pad every inspector section; move upload, connection and library
  selection into one accessible modal with one unified list.
- 06:56–09:18: compact layer cards with ordering arrows, settings disclosure,
  local color/opacity/legend controls and reset. Remove stroke authoring while
  preserving existing authored strokes. Verify legend title rendering.
- 09:18–10:46: retain working globe controls and shared source settings; group
  layer management under Data with Add layer.

Implementation order: editor chrome and neutral draft state; modal/library;
layer cards and legend diagnosis; regression tests and real browser verification;
ready-for-review PR. No new persistence contract or publication policy is needed.
Primary layers remain below overlays, matching existing renderer ordering.

## Assessment and resolution

The recording primarily identified usability and layout problems. New maps lost
rail highlighting when the old data inspector opened; the rail now retains the
selected chapter, and an unfinished map starts with a neutral call to add a layer.
The global readiness banner is removed without changing publication validation.

The chooser now combines uploads, public connections, project data, workspace
data, and examples in a focus-managed, scrollable dialog. Compact layer cards
retain visibility, overlay ordering, local settings, shared defaults, removal,
and the basemap-only flyover option. Unavailable authored sources still expose
contextual recovery controls. Tool-install confirmation temporarily replaces the
chooser contents, preserving conversion destinations and retry behavior.

The legend-title failure was **not reproduced** on the current renderer. The
browser proof edits the title to “Three counties,” checks its visible update,
and verifies it again in a built static publication. Regression tests cover the
local title overriding the source default and preserving existing stroke values.
Globe and shared-source controls remain available.

## Verification

- Full suite after review: 247 test files, 1,770 tests passed. Focused editor
  review checks: 41 tests passed; final readiness and raw-asset checks: 6 passed.
- Typecheck, independence and UI contract checks passed.
- Editor/viewer build, fixture publication build, and Storybook build passed.
- Browser: Chrome with software WebGL, real local service and disposable story;
  new-map selection, neutral state, upload/overlay reuse, deduplicated library,
  example loading, legend edits, globe controls, Escape/focus return,
  opaque dialog, 390px dialog bounds under reduced-motion emulation, and published
  legend verified. No uncaught browser exceptions were recorded.
- Formatting: changed files pass. Repository-wide check still flags four
  unchanged baseline files: `kronebreen-fronts.geojson`,
  `2026-10-28-production-proof-desktop-pilot.md`, `roadless-tongass.geojson`, and
  `roadless-us-simplified.geojson`.

Evidence images and the machine-readable results are alongside this report.
Rerun the browser proof from the repository root with:

```sh
FEEDBACK_PROOF_MODE=authoring FEEDBACK_PROOF_OUTPUT=docs/review/editor-feedback-6123dd node --import tsx scripts/verify-temporal-feedback.ts
```

This verifies browser authoring and the static reader, not a signed desktop
release. No schema, publisher policy, or viewer runtime change was needed.

## Review follow-up

- Unfinished maps now use a neutral **pending** rail marker with the accessible
  label “Add a layer before publishing,” rather than claiming readiness.
- Placeholder creation/detection share one helper. Readiness uses the public
  finding fields (area, chapter, resource), not the publisher's finding-ID format.
  The existing persisted source contract remains unchanged.
- Escape/Close dismiss tool approval without a cancellation request. Story data
  provides **Review tool installation** to resume. Explicit **Cancel preparation**
  leaves the dialog even on service failure; the error remains visible. The title
  names the requested capability. Approval, dismissal, failure recovery, retry,
  and final source attachment have integration coverage.
- Raw-file inspection, preparation and multidimensional selection now live in
  `RawDataAssets`; App retains job orchestration. Unused inspector/rail/editor
  props, next-action guidance logic/tests and source-picker selectors are removed.
- The shared panel's generated product CSS token is documented, and the browser
  proof retains its opaque-dialog assertion.
