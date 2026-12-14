# Tour controls and publishing feedback

Recording: `riffrec-2026-12-14-1103-0a0805.zip`, added to PR #62.

## Findings and scope

The recording shows tour-stop controls outside the inspector's padded container,
with an older selected-button treatment and text-based reorder/removal actions.
The Publish menu contains only one destination. The narration was partly unclear;
the author clarified that Layout should disappear only for guided tours, stop
content should remain in a separate section, and Expand map should be removed.
Captured request cancellations coincide with chapter changes; the recording
contains no HTTP error responses or console-error events requiring another fix.

## Changes

- Place tour controls inside the chapter inspector's 20px inset. Reuse neutral
  item cards and the shared reorder/remove icon controls. Only the selected
  stop expands its actions; Capture is secondary and Recapture tertiary.
- Keep stop title and narrative in the separate Content section.
- Omit guided-tour Layout controls without changing stored width/caption values,
  schemas, compilation, or reader behavior. Other chapter types retain Layout.
- Remove Expand map and its temporary layout state. Desktop keeps three columns;
  compact tabs keep their mounted content and draft state.
- Replace the single-option Publish menu with a direct workshop button. Existing
  save handling, blocking findings, and authoritative build preflight remain.

## Verification

Browser checks use disposable local projects, exercise capture/reorder/removal,
verify 20px left/right tour padding, check separate content and absent tour Layout,
open publishing with one click, and inspect desktop and 390px reduced-motion views.
Regression coverage checks captured camera preservation, unavailable actions,
last-stop protection, preservation of legacy tour width/caption during content
edits, mounted canvas state across compact tabs, and direct publishing.

Repository checks and build results are recorded in the PR. The initial restricted
test run could not bind local servers; the full suite was rerun with the required
local-service access. Repository-wide formatting has existing unrelated failures;
changed files are checked independently.
