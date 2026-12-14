# Feedback: neutral cards, layer order, and source details

Recording: `riffrec-2026-12-14-1034-252823.zip` (145 seconds).

## Findings and changes

- 0–43s: selected chapter styling was too busy, and the chapter number was not
  centered beside the title/type pair. Chapter selection now uses a neutral
  raised card, a subtle border, expanded actions, and accessible current-page
  semantics. Numbers align vertically with the title/type pair.
- 44–95s: layer cards diverged from chapter cards and their reorder arrows were
  disabled across the primary/overlay boundary. Both lists now use shared
  `ItemCard`, `ItemActions`, and `ReorderActions` components. All layers can move
  through the list. The existing bottom-layer/primary-source representation is
  retained; local appearance, visibility, camera, and explicit legend choices
  survive moves. Primary-source fit/playback controls follow the new bottom
  layer. No project or publication schema change is needed.
- The rendering check found another ordering boundary: separate deck canvases
  could not be placed beneath native map layers. Map chapters now collect deck
  sources into one interleaved overlay, with per-source anchors. Native and deck
  layers are synchronized in the authored order after asynchronous loading.
  MapLibre's `getLayersOrder()` includes custom layers; `getStyle()` does not.
- Raster browser verification exposed a Vite dependency prebundling problem with
  the GeoTIFF worker's relative URL. Excluding that package from prebundling keeps
  its worker resolvable during local development.
- 121–137s: freshness disclosures below visuals were unwanted. Removed them from
  ordinary, guided, and composed reader paths. Source details remain editable in
  Story data and stored in the manifest. Authored attribution/license links have
  one Sources and credits disclosure at the end of the reader; map attribution
  remains visible. Empty metadata does not produce an empty disclosure.

These are presentation refinements and a layer-order defect, not a new authoring
workflow. The recording's Zarr v2 metadata probe 404s are format detection, not
additional failures; the request log contains no console-error events.

## Browser evidence

Disposable projects were used for image upload, neutral chapter selection,
shared chapter/layer cards, moving the bottom layer to the top, Save/Cancel in
layer settings, opaque confirmations, and 390px/reduced-motion checks.

A local projected raster and overlapping GeoJSON polygon verified the actual
mixed rendering stack: raster below vector produced the expected blended color;
moving raster above vector exposed the raster color. Both orders matched the
live map's complete layer list and showed no map error.

## Local testing handoff

The root checkout is on `codex/feedback-layer-cards`, as requested. Existing
uncommitted agent guidance and desktop-planning work is preserved and excluded
from the PR. No real author project was used as a test fixture.

## Validation

- Full regression suite: 251 files / 1790 tests passed (excluding other worktrees).
- Typecheck, UI contract check, independence check, and changed-file formatting
  passed.
- Editor, reader, fixture publication, and Storybook builds passed.
- Offline browser proof passed with 28 same-origin paths; publishing-without-Git
  checks passed.
- Browser checks covered the shared cards, layer moves, image upload, dialogs,
  narrow and reduced-motion states, and real raster/vector overlap.
- Whole-directory formatting traverses unrelated local worktrees and generated
  environments. The tracked-file check retains existing formatting failures in
  large geometry fixtures and the production-proof pilot plan; those files are
  outside this change.

Desktop packaging and supported-release validation are outside this browser
editor/reader change.
