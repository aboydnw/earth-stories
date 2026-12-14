# Guided tour chapters and shared source editing

Recording: `riffrec-2026-12-14-1128-8037c5.zip`. Narration, sampled frames through
the end of the recording, and interaction events were reviewed together. The
user confirmed one rail entry per tour, matching reader text placement in the
canvas, and shared source fields inside the layer dialog with visual category
color controls.

## Changes

- The chapter rail groups tour stops and shows their count. Move, duplicate, and
  delete operate on the group; stop controls retain their individual behavior.
  The first stop supplies the rail title. Errors in any stop remain visible.
- Optional `tourId` is preserved by both schemas and the compiler. Older stories
  retain contiguous-stop grouping. Reorder/delete/duplicate stamp legacy group
  boundaries before changing adjacency; new and duplicated tours get fresh IDs.
  Existing stop IDs, cameras, content, and source references remain intact.
- Focused tour rendering places the selected stop's text over the left/right
  side of the map or below it. Narrow canvases use below-map content. The shared
  viewer owns this layout; map interaction and attribution remain available.
- Shared source fields are embedded in the layer dialog. Save commits shared
  settings and chapter overrides; Cancel discards both. Scope and inheritance
  remain explicit. The standalone source editor loses its duplicate heading and
  its back button actually returns to the data library.
- Empty local-file connection disclosures are omitted, vector appearance no
  longer advertises an unused colormap, filters explain field/value matching,
  and category colors use named values and color controls with a category field.

## Verification

- Full regression suite: 251 files, 1,796 tests passed. The subsequently added
  schema compatibility test passed separately.
- Focused regression coverage includes whole-tour movement, preserved legacy
  boundaries, compiler propagation, category editing/removal, and shared/local
  dialog Save/Cancel.
- Real browser checks used disposable projects: capture, grouped rail,
  whole-tour duplicate/delete, right/below text geometry, source-edit cancel,
  shared edit and category persistence after save/reload, and 390px dialog with
  reduced motion. Existing user projects were not used as fixtures.
- Type checks, UI/independence checks, editor/reader and fixture builds passed.
  Additional build/proof results are recorded in the PR validation section.

No desktop release or packaging claim is made. Unrelated agent guidance and
planning edits remain outside this change.
