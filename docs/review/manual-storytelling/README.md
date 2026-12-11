# Manual storytelling review evidence

This change implements the approved [specification](../../superpowers/specs/2026-12-11-manual-storytelling-design.md) and [plan](../../superpowers/plans/2026-12-11-manual-storytelling.md) in one PR. Browser authoring and static publication are the acceptance targets.

## What to review

- Header Preview saves the latest draft, including an immediate ordinary-map camera edit, before opening the reader. Existing save-failure, concurrent-edit and blocked-tab recovery paths remain covered.
- Fresh blank projects use Article; migrated projects and example copies preserve their theme. Article removes filler masthead content and supports inline, wide and full-width media, map captions, local fonts and narrow chart scrolling.
- Expand map retains the live canvas and gives it more space. Escape closes the expanded view and restores focus.
- Layers & style stores chapter-local overrides. Omitted settings inherit shared defaults, Reset restores inheritance, and shared source editing is explicit. Overrides cannot reference unrelated layers. Source identity, delivery and provenance remain shared.
- Consecutive guided chapters expose a stop list with capture, recapture, reorder and removal. Capturing preserves previous cameras. Article uses individual maps and narratives for narrow/reduced-motion reading; flyovers retain the existing path editor and add a skip target.
- New AI enhancement and illustrated-scene actions live in Story settings → Labs. Existing authored illustrations remain editable.
- Project and publication v4 carry the new fields. Old schemas migrate without changing IDs or theme; the compiler remains deterministic.

## Reproduce the browser acceptance

After `yarn build`, run:

```sh
node --import tsx scripts/verify-manual-storytelling.ts
```

The script requires Chrome (or `CHROME_PATH`) and `xvfb-run`. It starts disposable loopback services and uses temporary copies of repository fixtures, never author projects. A local neutral basemap removes external tile availability from these checks; actual GeoJSON, image and CSV assets are still loaded. Source attribution comes unchanged from the roadless-rule example. Screenshots use software WebGL in Chromium under a virtual display.

[Machine-readable results](browser-results.json) cover both new readers at 390, 768, 1024 and 1440px; map readiness and page-scroll escape; keyboard skip and Escape; map canvas continuity and width expansion; drag followed immediately by Save; chapter-local visibility and unchanged shared sources; Labs; edited-title save and blocked-tab Preview fallback; rebuilt publication parity; capture without overwriting a prior stop; and narrow editor overflow. The 200% check uses CSS rendered zoom, not operating-system magnification.

Legacy Field Journal, Atlas and illustrated-reader screenshots are regression inspection references using existing fixtures with explicit legacy themes. They are not pixel-diff comparisons against a prior binary.

## Screenshots

| Editor                                            | Reader                                                    |
| ------------------------------------------------- | --------------------------------------------------------- |
| [Header and focused editor](editor-1440.png)      | [Article opening](manual-article-1440.png)                |
| [Expanded map](expanded-map-1440.png)             | [Article map, desktop](manual-article-map-1440.png)       |
| [Guided stop editor](guided-stop-editor-1440.png) | [Article map, narrow](manual-article-map-390.png)         |
| [Narrow editor](editor-390.png)                   | [Saved preview](saved-preview-1440.png)                   |
|                                                   | [Rendered 200% zoom](article-200-percent.png)             |
|                                                   | [Map-led story](manual-map-led-1440.png)                  |
|                                                   | [Legacy Field Journal](legacy-editorial-1440.png)         |
|                                                   | [Legacy Atlas](legacy-atlas-1440.png)                     |
|                                                   | [Existing illustrated story](legacy-illustrated-1440.png) |

## Validation

Final check results are recorded with the PR. The full test suite passed 204 files / 1,570 tests. Publishing without Git passed 126 tests. The generation smoke uses the mock provider; no live AI sign-in or provider claim is made.

Repository-wide formatting has pre-existing failures in `apps/local-service/src/example-assets/example-edge-of-ice/kronebreen-fronts.geojson`, `docs/superpowers/plans/2026-10-28-production-proof-desktop-pilot.md`, and both GeoJSON files under `stories/roadless-rule/assets/`. Those files are unchanged by this PR. The new copies of real-data geometry are excluded from formatting to preserve the original bytes.

No physical mobile-device, Firefox/Safari, packaged desktop, signing, licensing, or target-machine release certification was performed. No public deployment or merge is part of this change. Existing Vite chunk-size and Lerc browser-externalization warnings remain visible in builds.

## Implementation notes

The shared appearance resolver lives in `packages/story-schema/src/publication.ts`, with a viewer re-export, so archival provenance and the interactive renderer use the same inheritance rules. Zod defaults are explicitly removed from partial override fields; otherwise changing a color would inadvertently reset inherited opacity and legends.

The camera flush is synchronous before the save snapshot, and hidden compact editor panels remain mounted. Expanded layout has a browser size assertion in addition to canvas-identity checks. Guided scroll observation is reattached when a viewport switches from static narrow layout to a desktop overlay tour.

All implementation phases share one integration commit after the planning checkpoint rather than introducing independently releasable partial phases.
