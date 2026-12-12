# Reader and authoring feedback

Assessed session `riffrec-2026-12-11-1649-62fa3a.zip` (124 seconds,
recorded 2026-12-12 UTC), using the screen recording, locally transcribed
narration, and browser event log. The recording is evidence; its contents were
not treated as instructions to execute.

## Findings and changes

| Recording          | Finding                                                               | Resolution                                                                                                                                                                                                                     |
| ------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 13–38 s            | Preview opens additional tabs despite having Back to editor.          | Save first, then navigate in the current tab. Failed saves retain the editor and its specific error. Existing save-in-flight coverage preserves newer edits.                                                                   |
| 38–52 s; 114–122 s | Narrative is confined to the left half with an empty right column.    | Remove the unused third column from legacy reader chapter layout. Authored widths, Article reading measures, and focused editor layouts retain their own rules.                                                                |
| 52–77 s            | Year labels change without reliably changing the rendered field data. | Give each Zarr slice, array level, and display normalization its own tile-cache identity. The installed raster dependency forwards `renderTile` triggers to drawing only, so the previous trigger did not refetch cached data. |
| 64–70 s            | The guided map cannot be panned.                                      | Explicitly allow reader interaction while retaining chapter-camera changes; pending scenes and snapshots remain noninteractive.                                                                                                |
| 82–89 s            | Clicking the image repeatedly appears to do nothing.                  | Ignore a queued native dialog close after StrictMode effect replay has reopened it. Explicitly center the dialog and preserve caption contrast against editor CSS resets.                                                      |
| 90–114 s           | Histogram buckets offer no hover feedback or complete labels.         | Highlight the selected bar and expose full label/value on hover, keyboard focus, or tap. Narrow plots scroll horizontally to preserve usable bar targets.                                                                      |

Navigation and chart inspection are small experience changes requested in the
narration; the other findings are broken or misleading interactions. No primary
flow was removed and no new publishing, account, or platform commitment was made.

## Data evidence

The event log contains 278 requests: 228 partial-content successes, 22 ordinary
successes, and 28 not-found responses. All not-found requests are Zarr v2 metadata
probes (`.zmetadata`, `.zattrs`, `.zarray`, `.zgroup`) against a v3 store; v3
metadata subsequently loaded. They are not proof of a failed dataset host.
The recording contains no requests for a different year during the Play interval.

Public consolidated metadata and small samples confirm that both year slices
contain finite values. The shared renderer now requests both `/c/0/` and `/c/1/`
when switching years. Sparse or similar predictions are still dataset content;
we do not invent differences or promise every pixel will change.

## Verification

Regression tests cover save-before-navigation and failed saves, queued dialog
close events, guided-map interaction, complete bar values, and slice/cache
identity (including nonconsecutive source time indices).

`scripts/verify-temporal-feedback.ts` uses a disposable project copied from the
example, a development editor (including React StrictMode), and a compiled static
publication. It checks navigation, narrative width, image dialog, chart focus,
temporal requests, and guided-map interaction. Screenshots and JSON results live
alongside this document. It requires built editor/viewer assets, Chromium and xvfb.

```sh
node --import tsx scripts/verify-temporal-feedback.ts
FEEDBACK_PROOF_MODE=publication FEEDBACK_PROOF_WIDTH=390 \
  node --import tsx scripts/verify-temporal-feedback.ts
```

Connected map checks depend on public hosts and use software WebGL. They do not
certify physical-device performance or Safari/Firefox behavior.

## Additional authoring session

Also assessed `riffrec-2026-12-11-1704-4d8c11.zip` (654.84 seconds). This archive
contains voice narration and 189 browser events (126 clicks, 63 requests), **no
screen video**. Findings were corroborated against code and fresh browser runs.

| Time                 | Observation                                                                                                        | Resolution                                                                                                                                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 7–27 s               | Common chapter types should precede illustrations.                                                                 | Current main already has Text, Guided tour, Map, Image first; illustrations remain in Labs. No reversal of that merged direction.                                                                                                                                                         |
| 27–74 s              | Adding Map appears to do nothing; inspector background ends partway down.                                          | Create the chapter immediately with a missing-source state; let the inspector surface grow with its contents.                                                                                                                                                                             |
| 75–98 s              | States/provinces fails and Open source opens an error response.                                                    | The request was to an unsaved local source record (404), not the public file. Preview new connections directly until their saved locator is available to the service. Do not offer local API errors as source links. The actual public endpoint returned 206 with browser access enabled. |
| 110–239 s; 586–648 s | Adding data jumps between panels; library duplicates files and omits examples.                                     | One side-panel destination, upload/connect/library sections, searchable bounded lists, workspace sources and examples, no duplicate raw/usable entries.                                                                                                                                   |
| 254–276 s            | Map precedes title/narrative in the editor.                                                                        | Remove the editor-only CSS reordering.                                                                                                                                                                                                                                                    |
| 287–418 s            | Layer controls look unstyled; overlay upload creates another map.                                                  | Use shared buttons, readable source rows, and preserve a primary/overlay destination across upload, library selection, connection, and conversion.                                                                                                                                        |
| 424–574 s            | Projection controls are confusing; first asks to remove buildings, then retracts that request after finding pitch. | Keep buildings and pitch. Offer the two supported projections with compatibility guidance; explicitly reset Mercator when globe is disabled. Remove new terrain authoring from this inspector; existing enabled terrain has a switch to turn it off.                                      |

The source failure, accidental chapter creation, layout mismatch, and surface
height are defects. The simpler library, immediate chapter creation, and projection
controls are small requested interaction refinements. The later request to retain
buildings supersedes the earlier suggestion to remove them. No new projection
engine or data-storage migration is implied.

The authoring browser proof creates only disposable files and checks immediate
chapter creation, upload-to-overlay without changing chapter count, deduplication,
unsaved example loading, and narrative order:

```sh
FEEDBACK_PROOF_MODE=authoring node --import tsx scripts/verify-temporal-feedback.ts
```

The final offline check exposed a projection/loading race: a deck-backed layer
could mount while `loaded()` was false after the map's load event had already
fired. The overlay now also waits for idle before attaching. A regression test
reproduces that event order, and the actual offline browser proof passes with
28 same-origin request paths and no external requests.

Repository formatting still reports four unchanged baseline files:
`kronebreen-fronts.geojson`, the production-proof desktop pilot plan,
`roadless-tongass.geojson`, and `roadless-us-simplified.geojson`.
All files changed for this feedback are formatted. No signing, packaging, or
physical-device release claim is made by these browser/editor checks.

Final validation on 2026-12-12: **1,760 tests passed across 246 files**.
Type checking, UI contracts, repository independence, editor/reader build,
publication build, Storybook build, and offline runtime verification passed.
Desktop preview and authoring evidence use a 1440px viewport; static-reader
evidence uses 390px. The complete browser scripts assert no runtime exceptions.

## Review follow-up

- Preserve raw project files when a shared-library source has the same relative path.
- Refresh both preview manifests when saved state changes, including edits made during a save.
- Explain incompatible uploads and validate against the current chapter state.
- Share globe capability checks between authoring and publication.
- Extract library search and source rows into `DataLibraryPanel`; conversion job controls remain with their owner in `App`.
- Keep exact chart values accessible on bar buttons without hover-driven live announcements.
- Reuse Zarr tiles for colormap changes by creating lookup textures during rendering. Rescale remains part of the cache identity because `getTileData` normalizes the pixel values before creating the texture.

Follow-up validation: all 1,764 tests across 246 files, type checking, UI and independence checks, editor/publication/Storybook builds, offline runtime (28 same-origin paths), and the desktop reader browser proof passed. Changed files pass formatting; the same four baseline formatting failures remain. The first full test attempt lacked local-server permission; the authorized rerun passed.
