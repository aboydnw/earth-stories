# Feedback: media chapters, data maps, and layer settings

The December 14 recording showed a dim removal dialog, an embedded data map
that scrolled the page, generic data dialogs during image/chart creation, unclear
legend labels, and overly expanded layer controls. The agreed direction was to
create empty media chapters, upload images in the right inspector, stage layer
settings behind Save/Cancel, and use a fixed Legend heading everywhere.

## Changes

- Create image/chart chapters immediately. Upload or select story images in the
  inspector; reject incompatible image files without changing the chapter. Chart
  source selection restricts the chooser to the selected series kind.
- Use compact layer cards with visibility, ordering, settings, and deletion.
  Settings and reset-to-default edits stay local to the dialog until saved.
  Removing a map's primary source promotes an overlay or restores the empty map.
- Give the confirmation dialog an opaque shared surface, reserve title space for
  panel dismissal, and demote Publish while layer settings are open.
- Fill the data viewport with a fixed-width sidebar, direct wheel zoom, and a
  map-first narrow layout. Account for the development recorder's reserved dock.
- Render a single fixed Legend heading, dataset names beside simple swatches,
  and category labels under their dataset grouping. Preserve legacy title fields
  in stored contracts but ignore them in presentation. Standalone maps reuse
  viewer-owned default theme colors; map controls and attribution stay clear.
- Correct the HIFLD storage prefix in the built-in examples. All 15 PMTiles
  endpoints returned successful range responses during verification. Existing
  author-owned copies are not silently rewritten.

The IMERG store successfully opens and renders as Zarr v3. The recorded v2
metadata 404s are format probes, not proof that the data is unavailable. Its
catalog label now correctly says Early rather than Final.

## Verification

- 248 test files / 1,780 tests passed (four workers). The unrestricted parallel
  run had an unrelated large-fixture timeout; its focused rerun and the full
  reduced-concurrency run passed.
- Typecheck, UI contract check, and independence check passed.
- Editor, reader, fixture publication, Storybook, and offline browser proof passed.
- Browser checks used disposable projects: empty image creation and inline upload,
  settings Save/Cancel persistence, opaque confirmation, desktop/390px layouts,
  real country-boundary and rainfall rendering, and wheel input over the map.
- Repository format checking retains four pre-existing failures: Kronebreen
  fronts GeoJSON, the production-proof pilot plan, and the two roadless GeoJSON
  files. Changed files pass formatting.

No desktop packaging or supported-release claim is made by this browser UI work.

## Review follow-up

- Shared empty-source detection now keeps new image and chart chapters pending,
  with specific next steps. Broken authored references and unrelated publishing
  errors still appear as errors; publisher findings remain unchanged.
- Chart file selection and pre-upload validation share the same format list for
  table, histogram, and timeseries chapters, preventing incompatible imports.
- Chart source resets use the shared placeholder helper; obsolete image/menu
  properties were removed.
- The shared dialog recipe owns the raised background token. Both panel and
  confirmation dialogs inherit it; browser checks verified opaque surfaces,
  Save/Cancel behavior, and desktop/narrow layouts.

Review validation: all 248 test files / 1784 tests passed, along with typecheck,
UI and independence checks, changed-file formatting, editor/reader and fixture
publication builds, Storybook, and the browser checks above. An earlier full
suite run was interrupted; the isolated rerun completed successfully.
