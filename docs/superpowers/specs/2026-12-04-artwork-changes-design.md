# Scoped artwork enhancement and review

Status: proposed. Requires [Part 1](2026-12-04-scene-editing-design.md).

## Scope and behavior

Enhance with AI offers **Add artwork** or **Replace selected artwork**. Existing
briefs default to add. Selection identifies placements, not all uses of a shared
scene. The form shows thumbnails and chapter names, and explains the difference
between original artwork to use and references for style/evidence. Whole story
means considering the full narrative; it does not require all three placement
types or a new illustrated chapter. Focused means only selected chapters or
placements. Neither mode permits changing measured map/chart content.

## Typed change sets

Introduce a separate version-1 `ArtworkChangeSet` staged with the generation
record. It contains stable change IDs, source project digest and independent
`ArtworkChange` groups. A change group contains its replacement scene definitions,
placements to remove/upsert, optional inserted illustrated chapters, bounded
supporting text edits and a plain-language reason. Each group is an indivisible
review choice; if text or placement changes depend on one another, put them in
the same group. Scene and placement IDs must be unique across groups. Reject
groups touching the same original placement/chapter text, unsupported sources,
or overlapping sequence/accent coverage after assembly.

Removal is allowed only for placements selected by the author in the original
request. Removing an illustrated chapter's artwork converts that chapter to
prose, retaining ID/title/narrative; it never deletes the narrative chapter.
Replacing at the same placement preserves the placement/chapter ID and binds a
new scene. Replacing several old placements with one sequence is one group and
requires all removed targets in the allowed set. Shared scenes are copied for
targeted replacement, so unselected placements cannot change indirectly. Old
unreferenced scenes remain available for recovery; do not garbage-collect assets.

The service, not the model, calculates exact before/after summaries and validates
the protected projection: project metadata, original chapter order/IDs, source
definitions, measured media, attribution and publication settings stay unchanged.
Only approved inserted chapters and the existing bounded supporting text edits
are exceptions. Limits remain one text edit per chapter, exact unique before
substring <=240 characters, replacement <=360, <=600 changed characters total.
Read source digests and selected targets from staged server state, not model text.

## Candidate selection and acceptance

All valid change groups are initially included. Review shows added/modified/
replaced artwork in story order, with before/after thumbnails, the affected
chapters and direct preview navigation. Source coverage and exact prose changes
remain visible. Toggling a group calls a service candidate-selection operation
with an expected candidate digest. The service rebuilds from the immutable
source plus selected groups, validates/compiles, and atomically stores the new
candidate, selected IDs and digest. Empty selection disables Apply. A stale
selection response cannot overwrite newer UI state.

Apply submits the digest currently reviewed. The service rejects a digest
mismatch, source changes or changed inspected files under the existing project
lock. A selected candidate is the sole source of preview and acceptance. The
same digest/receipt makes retries idempotent. Pending preview/selection work
disables Apply; a failed preview is explicit and never silently shows another
candidate. Legacy whole-result candidates keep their existing apply flow.

## Durable replacement recovery

Before accepting replacement, the service writes a private project-local
artwork revision under `.earth-stories/artwork-revisions/<receipt-id>.json`.
It records source/candidate digests, the original and replacement placement/
scene values and any associated text edits. It contains no provider credentials,
raw references or arbitrary model response. The receipt ID is service-generated.
Validate containment, serialize under the project lock and write the revision
atomically before saving the project. An orphan revision after a failed apply
is harmless; mark it committed only when the matching project state is present.
Recovery from save-before-receipt interruption must produce one committed
revision and no duplicate changes.

Expose **Restore previous artwork** for the latest committed replacement of a
placement. Restoration creates a normal undoable draft change. It is allowed
only if the affected after-values still match; unrelated later edits survive.
If the artwork/text has since changed, offer **Add previous scene as a copy**
without overwriting those edits. Keep backup/receipt internals out of ordinary
controls. This is targeted artwork recovery, not a general version-history UI.
Deleting the generation record never removes applied artwork or its recovery.

## Failure and compatibility rules

No ready result exists until source preservation and placement validation pass.
Unknown targets, conflicting groups, stale digests and unauthorized removal
produce specific recoverable errors. Retry/edit brief retains supplied files
and choices. Old saved briefs retain add semantics; no retroactive deletion.
Legacy candidate and source hashes follow Part 1's explicit migration loader.
No application or recovery action publishes the story.

## Exit criteria

Test unauthorized/indirect replacement, select/deselect consistency, stale
responses/digests, a shared scene used by two placements, sequence dependencies,
text-edit constraints, crash recovery and restore after unrelated edits. Verify
preview equals the accepted candidate, supplied files survive job deletion, and
reopening preserves recovery. Run baseline checks, publishing-without-Git and
offline runtime checks plus a disposable browser journey.
