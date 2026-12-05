# Named scenes and direct artwork editing

Status: proposed. Part 1 of [the approved direction](2026-12-04-editable-illustration-workflow-design.md).

## Scope

Make artwork identity and editing consistent across illustrated chapters,
continuous sequences and companion placements. Include a compatible authored
data-model migration, shared selection, named objects/groups, basic transforms,
motion preview and undo. Keep the rendering primitives and existing reader
composition. Do not build a vector drawing application or a general timeline.

## Authored contract

Introduce `earth-stories/project/v4`. Keep v1/v2/v3 schemas available for legacy
parsing and normalize them through the one existing `parseStoryProject` entry.
Add `artworkScenes: ArtworkScene[]`, defaulting to an empty array for projects
without illustration. An artwork scene contains the current `SceneDefinition`
geometry/motion fields plus stable `id`, human-readable `name`, `origin` and
`groups`. Its layers retain image/path/text primitives and gain authoring-only
`name`, `hidden`, `locked` and `origin` fields. Every field has a deterministic
legacy default. Origins are `authored`, `supplied`, `generated` or `unknown`;
only application-owned generation records may assert `generated` and its job ID.
An image object's source ID remains the authority for its actual file/provenance.

Groups are named lists of layer IDs, not another rendering primitive. No nesting;
a layer belongs to at most one group. Group move/resize writes equivalent
transforms into member layers and their tracks in one atomic operation. Group
selection is helpful for a subject made of several paths; a single PNG remains
one image object. No inferred glacier/sky cutouts appear in its object list.

Each illustrated chapter replaces embedded `scene` with `sceneId`; its title,
narrative, alt and caption remain chapter-owned. Each visual sequence and accent
likewise replaces its embedded scene with `sceneId`; steps, placement, caption
and alt stay where they are. These are three placement types referencing the
same scene model, not three independent scene editors. All scene references must
resolve. Keep existing overlap, chapter consecutiveness and per-placement
geometry budgets. Do not introduce a new global authoring limit that rejects a
previously valid large project. Generation remains bounded to 12 new scenes,
64 layers/20 keyframes per layer and 150,000 geometry characters per new scene.
Existing sequence/accent resolved budgets remain in force and count reused
scenes at each placement as compilation does.

An author can reuse an image asset without sharing a scene. An explicit reuse
action can share a scene across placements. Show every use before editing a
shared scene, with **Edit shared scene** and **Make a copy here** choices. A copy
gets a new scene ID but retains source references and internal layer IDs, which
are scene-scoped. New AI replacements always create an independent scene unless
the author explicitly selects every affected placement.

## Compatibility and compilation

Migration assigns one scene to each old embedded scene. IDs are deterministic
from placement kind and its index in the original container, such as
`legacy-chapter-0`; migrated placement references preserve every original
chapter/sequence/accent ID. Once migrated, scene IDs never depend on subsequent
order changes. Scene IDs are opaque strings of at most 512 characters, never
filesystem paths. This handles legacy placement IDs of arbitrary length without
adding a new rejection. Do not dedupe
identical geometry automatically: old scenes may have been independently edited.
Preserve all layer IDs, geometry, colors, keyframes, captions and narrative. Use
existing alt/source labels/text where suitable for names, otherwise readable
`Artwork 1`/`Shape 1` fallbacks. Unknown origins remain unknown. Opening a project
does not rewrite its file; the next normal save writes v4 with its normal backup.

Publication remains v3: resolve scene references during deterministic compilation,
strip authoring metadata/groups/locks, compile hidden objects to opacity zero,
and translate image source IDs into asset IDs. Reuse the current renderer and
archival geometry semantics. Preserve layer order. An old and migrated fixture
must compile to equivalent reader content, excluding build identity and source
schema bookkeeping. Source resolution, preflight and dependency inventory must
walk resolved scene references, including hidden objects.

Generation providers can keep returning their current wire-level scenes during
Part 1. Candidate assembly adapts them into v4 scenes/placements. Legacy staged
jobs require a dedicated versioned loader: verify their old raw candidate digest
before migrating, retain an integrity-checked original receipt, then atomically
checkpoint canonical data and its new digest. Accepted records return their
existing project receipt without reapplying. Never compare a v3 raw hash to an
implicitly migrated v4 object. Old projects and ready/cancelled generation jobs
remain inspectable/retryable subject to their existing legacy-provider limits.

## Shared editing operations

Define a placement target as `{kind: "chapter" | "sequence" | "accent", id}`.
Selection is transient `{target, sceneId, layerIds, progress}`. Use stable IDs,
not indices or labels, and clear/repair selection when its owner disappears.
The shared operation layer performs rename, visibility, lock, translation,
proportional resize, opacity, layer order, grouping, deletion, duplication and
motion replacement. It returns `{ok:true, project}` or `{ok:false, message}`;
invalid edits remain visible as errors rather than silently returning old values.
Respect locks for geometry/motion/order/deletion; unlocking and renaming remain
available. Reject a group mutation if any member is locked. Removing the final
layer of an active scene is blocked with a useful message.

Translation shifts resting positions and all absolute keyframes by the same
delta. Resize uses the selected resting bounding box as pivot and transforms
member positions, dimensions and keyframe positions consistently. Existing custom
animation remains intact until an explicit replace-motion operation. Motion
uses current normalized absolute coordinates; the UI exposes beginning/end and
named narrative steps, plus an advanced numeric path. Validate the entire
candidate project once per atomic edit.

## Editor/reader interface

Add an optional authoring interaction context to the shared viewer. Scene roots
identify their placement; object wrappers identify layer IDs. In authoring mode,
pointer selection reports the precise target and outlines the selected object
in its actual transformed coordinate system. The editor owns handles, forms,
history and product styling; reader publications expose none of those controls.
Provide object-list buttons as the complete keyboard alternative. Hidden objects
remain selectable in that list with a clear hidden state. Hit testing does not
modify maps, map controls or ordinary reader scrolling.

The selected chapter lists every associated artwork placement, including an
enclosing continuous scene and an existing nested illustration. Select one
explicitly; do not silently delete or hide old artwork to resolve the mismatch.
The inspector shows scene name, origin and usage, a compact object/group list,
and controls for the selected object. **Bring forward / Send backward** refer
only to stacking. **Preview motion** controls the selected scene and displays
its narrative interval. Scrubbing does not save or mark the project dirty.
Reduced motion defaults to the authored still, with an explicit manual scrub
available for author inspection; no autoplay is introduced.

Keep scene inspector behavior in one component used by all placements. Story
settings may retain a scene inventory but must not be the only way to reach a
continuous scene. Chapter type language becomes Image / Illustrated scene /
Guided map, with current underlying map behavior preserved.

Keep up to 50 reversible artwork edits in the editor session. Coalesce slider
or pointer gestures into one edit; scope history to a project, clear redo after
a new edit, and invalidate history on external project replacement. Save/reopen
does not promise persistent general version history. Part 2 adds durable recovery
specifically for accepted artwork replacement.

## Validation and exit

Cover migration equivalence, unknown/missing/duplicate references, shared-scene
copy versus shared edit, groups/locks, transformed selection, silent-no-op
regression, nested scene ownership and preview-only state. Test narrow layout,
focus, loading/error/empty states and reduced motion in stable Storybook fixtures.
Run the repository baseline, publishing-without-Git and offline runtime checks.
Check packaged resource implications without claiming target-machine validation.
Exit only when selection, edit, undo, save/reopen and static publication work for
each placement type using disposable fixtures.
