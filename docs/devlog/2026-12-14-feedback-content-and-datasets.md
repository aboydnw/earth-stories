# Content-first editing and dataset details

Feedback recording: `riffrec-2026-12-14-1332-aef829.zip`. The attachment contained
narration and interaction logs, but no screen video. Browser checks reproduced the
relevant editor paths using disposable projects.

- Removed Story data from the chapter rail and the accent selected-state override
  from Story settings. Chapter data selection remains available from the chapter.
- Put chapter content before layers and layout. Moved experimental presentation
  editing into Labs while preserving existing presentation sections and recovery.
- Removed the image reuse picker and put image/CSV source metadata in the chapter
  sidebar. Existing source references remain compatible; reused media has a scope
  notice. Geographic chart inputs retain the data picker. Source actions say
  “Edit source”; workspace Data already excludes image and CSV assets.
- Fixed appearance settings switching prose/image previews to full-story layout.
  Focused titles now share font, size, weight and inset; paper texture appears on
  the actual chapter surface and focused canvas. Composed readers also preserve
  adjacent tour IDs, matching the ordinary reader path.
- Removed Add to story from dataset previews. Edit details opens the reusable
  source fields with staged Save/Cancel, error recovery, and explicit scope.
  Library updates change future defaults; existing stories keep copied metadata.
  Story-owned sources save back to their project; catalog examples remain read-only.
- Added a validated library update endpoint. Dataset identity, kind, size and
  managed file path are protected. Connected locations require credential-free
  HTTP(S). Metadata saves use an exclusive entry lock, private backup, and atomic
  replacement; file bytes remain immutable.

Browser verification covers title metrics and visible texture, image metadata
save/reload, Labs placement, dataset detail save/reload, no attachment form, and
390px dialogs without horizontal overflow. Regression coverage exercises cancel,
failed-save retry, service persistence, immutable files, and tour boundaries.
Validation totals and build results are recorded in PR #62.
