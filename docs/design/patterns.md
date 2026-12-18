# Product patterns

## Workspace collections — Established

Represent loading, ready, empty, partial success, and failure distinctly.
Previously loaded content stays usable during refresh. A project that fails to
open does not hide successful projects. Removal is recoverable and names the
local trash behavior.

## Save lifecycle — Established

Use `clean`, `dirty`, `saving`, `saved`, `validation-error`, and
`service-error`. Saving is quiet and persistent; failure remains visible and
must not imply work is stored. The editor header shows Save and Publish; Save is
enabled only for changed content or a retryable save failure. Routine saved and
readiness badges are omitted. Publishing or leaving with unsaved work needs a
clear decision.

## Data preparation — Established

The user-facing stages are inspecting, waiting for input, downloading tools,
converting, verifying, ready, retryable failure, and unsupported format. State
what is happening and whether the user can leave. Keep source files and choices
after recoverable failure, prevent duplicate jobs, and lead success to the map.

## Data library — Established

Distinguish empty, immutable example, local source, connected source, missing
source, partial project failure, and source usage. Connected means the source
requires networking. Never display a fallback dataset as though it were the
stored selection. Workspace uploads and public connections do not require a
story. Label storage as **Shared local file**, **Local file**, or **Web connection**.
Dataset details offer **Add to story**; a shared local file remains in the workspace
library and its editable-story dependency is disclosed beside that action.

## Editor chapters — Established

Adding, duplicating, reordering, and deleting preserve the selected chapter and
preview whenever possible. Rows and inspector headings show only blocking errors from publisher
readiness; omit routine Ready and optional-review badges. Disabled actions explain unavailable
prerequisites. Destructive removal names dependent data effects and remains
recoverable where the product supports it.

The center canvas mounts the selected chapter through the viewer-owned renderer.
**Preview** opens the complete saved reader publication. Focused maps
have a definite height. Guided-tour stops place text over the left or right side
of the map, or below it, following the authored Text position. Narrow canvases
place the text below the map. Moving an authoring map updates the project draft
after a short pause and offers one-step Undo. `View updated` means the in-memory
project draft changed; only the global Save action means it is persisted on this
computer. **Starting view** coordinates are an advanced path—ordinary map composition
happens directly on the map with Fit and Reset actions.

Chapter-only content and behavior stay in the chapter inspector. Source label,
delivery, interpretation, shared appearance, filtering, legend, and provenance
are available under Source defaults in the layer dialog and through Edit details
on the dataset preview. The scope notice explains that shared changes affect other chapters
and preserve local overrides. Dialog edits are staged until Save changes; Cancel
discards both local overrides and shared edits. Secondary chapter controls use task-based disclosure rather than a
single long settings form.

At 960px and below, Chapters, Canvas, and Edit become keyboard-operable tabs.
The regions stay mounted while only the active one is visible, preserving the
map view, selected chapter, and draft values.

## Publishing — Established

Preflight separates blocking errors, portability/network warnings, and
information. Build progress uses real stages. A failed build preserves the
previous publication. The workshop places progress, errors, and completion
immediately after the build action, before separate publishing controls. Success
identifies the local output: a desktop folder with a native reveal action or a
browser ZIP with a retained download-again link. Focus moves to completion so the
result is discoverable by keyboard and at enlarged text sizes. A failed folder
reveal must not erase a successful build or its saved location. Building is
explicitly local; hosting instructions and provider links never upload files on
the author's behalf. The resulting folder/ZIP carries the same instructions.
The editor’s **Publish** button opens the workshop directly; **Preview** is a
separate header action.
Preflight still runs and authorizes builds; omit routine check summaries and
optional-warning panels. Show actionable blocking errors and operation failures.
Network requirements, publication profiles, and delivery guarantees remain
visible where authors choose the output. Stale results never authorize a build.

## Authoring guidance — Provisional

`Story → Chapters → Data → Preview → Publish` is a derived, non-linear view of
the current project, never a persisted wizard. Every stage remains clickable.
Data is optional when no chapter references a source; an empty source library
alone is not incomplete. Show one contextual next action at a time. Unsaved or
failed saves take precedence over ordinary guidance, followed by structural
story/chapter blockers, required data, preview review, server publication
blockers, warnings, and publish.

## Map and reader controls — Established principles

Map loading, unavailable sources, attribution, network dependency, animation,
and reduced-motion behavior remain explicit. Map controls carry their own
legible surface over changing basemaps and stay at the map-control layer. Story
prose becomes readable without waiting for map code.

Concise attribution remains visible on the map for legal and visual context.
Expanded source, license, coverage, transformation, freshness-policy, and
active-filter details live in a keyboard-accessible disclosure beside the
visualization and remain readable when the visualization cannot load.

## Content

Use “on this computer,” “project folder,” “local service,” and “connected
source.” Prefer outcomes over implementation names. Errors say what failed,
what remains intact, and the next action. Avoid account, cloud, and workspace
server terminology unless the product actually introduces those concepts.

### Reader preview from the editor

The editing canvas always shows the selected chapter. **View as reader** saves
that draft and opens its reader view in a separate tab, preserving editor
selection and scroll position. Failed saves retain edits and do not open a stale
preview; blocked popups offer a link after saving. A preview reviews the saved
revision, not later edits. Publishing remains a separate explicit action.
Development feedback controls occupy a reserved bottom dock rather than cover
navigation. The example animation experiment labels its static baseline and
requires an animated treatment before enabling rehearsal controls.

### Illustrated chapters and reader palettes

Illustrated chapters contain validated image, text, and vector path layers.
The focused canvas offers a scene scrubber; full reader scrolling advances the
same shared renderer. Reduced motion and archival export use the authored still
frame. Missing artwork is explicit. The inspector edits captions, descriptions,
layer text, image source choices, motion strength, scroll length, and still frame.
It is not a general animation timeline.

Unspecified reader colors retain the active theme defaults; archive scenes,
contrast checks, and palette controls resolve these through `resolveReaderPalette`.
Reader palette overrides belong to authored story content, are scoped to reader
roots, and never recolor product controls or data visualization ramps. Resetting
an override restores theme colors. Publication checks warn about low text contrast.

### Story creation from a brief

The workspace creation entry collects one brief and classified references. It
offers Continue with ChatGPT, saved accounts, available models, and Manage usage before generation. It identifies when the ChatGPT plan is in use; sign-in errors and usage limits do not switch billing paths.
Progress survives a page reload and names the current stage; failed or cancelled
jobs can be retried using a completed valid plan. The result shows reader colors,
chapters, composed scenes, missing-content notes, and a separate candidate reader preview.
Acceptance is disabled until validation succeeds and while import is pending.
Only **Create this story** creates an editable workspace project; publishing
remains a separate author action. The earlier chapter-specific Studio prototype
has been removed. Existing-story enhancement is accessed from Story settings
and requires explicit application of a reviewed candidate. No conversation history is exposed.

Legacy recipes select landscape, flow, reveal, or diagram layouts and remain
readable. New generation supplies validated custom path/text layers and motion
tracks. Executable code, injected markup, and generated raster files are not
accepted. Every scene retains a still frame for reduced motion and archival export. Reader palettes use contrast-checked
estuary, clay, or alpine roles. These are authored illustrations, never implied
measurements or replacements for source data.

### Continuous vector narratives

Visual sequences belong to the reader and authored rendering domains. A single
sticky vector canvas accompanies ordinary HTML narrative steps. Composition must
reserve quiet space for text, retain readable palette contrast, and remain usable
in narrow previews. Sequences reference chapter IDs, not duplicated prose; maps
and other media keep their existing renderers and interrupt continuity. Focused
previews expose a step-bounded scrubber. When a step is already an illustrated
chapter, its original artwork and caption stay visible alongside its narrative. Reduced-motion and print layouts retain
all narrative with descriptive stills. Preview, publication and archival export
use the same normalized geometry and keyframe interpretation. No generated code,
markup, external image URL or product-chrome styling enters a scene description.

### AI visual enhancement review

Enhancement stays in the editor navigation, with one visual-direction field,
annotated references, and compact account/model controls next to Generate.
Reopening older briefs combines their context and visual direction without
truncation; new-story creation retains separate content and visual fields.
The active ChatGPT account and a still-available saved model are selected by
default. Account switching remains unavailable for generation until sign-in
finishes. Adding an account is a separate action.

Ready results lead with Preview story, followed by equally prominent secondary
Apply to story and Edit instructions actions. Controls fit their labels and wrap
on narrow screens. A quieter Discard changes action belongs in that same group.
What AI changed explains the generated preview and names the chapters receiving
immersive scenes, transitions, and companion artwork. Instructions, changes, source coverage and generation
details use disclosures; supporting edits to original text remain expanded.
Preview opens separately and states that the result is not applied or published.
Applying preserves ordinary editing and author-controlled publishing.

Generate gathers map context through temporary focused chapter renderers, one
chapter at a time. The form does not display another copy of the source story.
Missing previews and unavailable sources remain explicit review notes.

Generated art should support the story's thematic subject with recognizable,
coherent illustrations and visible scroll movement. Avoid unsolicited diagrams,
new factual labels, and decoration of credits. Existing maps and charts remain
authoritative. Keyframe positions are absolute; scroll length sets minimum
travel. Quality checks apply to new generation, never reinterpret saved scenes.

Reference links can include an explanation on each line and an unambiguous bare
domain. Authors can edit the URL, notes, and intended use before generation.
Public HTML supplies bounded text and, when available, a static appearance
capture in an isolated browser with scripts disabled. This does not imply that
interactive page content was inspected. Browser availability or blocked resources
produce explicit limitations and a screenshot-upload fallback.

### Story-wide companion artwork

Generation uses a compact page identity and a prominent indeterminate working
region with the actual stage and Cancel generation. It reports no invented
percentage or completion estimate. Reduced motion keeps a still indicator.
Review controls appear only when a result can be reviewed; applying or discarding
disables competing actions.

New enhancement briefs default to Whole story: consider the full narrative and
explain where artwork helps. No new chapter or particular mix of placements is
required. Focused artwork limits the selected chapters or placements. Existing
saved candidates retain their review flow. Scope and placement checks protect
narrative content and existing map groups; credits do not satisfy narrative coverage.

Companion artwork is optional authored vector content attached to a stable chapter
ID. The shared viewer reserves leading, trailing, or margin space around chapter
copy. It never overlays a measured map, chart, source attribution, or controls.
Margin placement becomes an inline strip on narrow screens; grouped map steps
retain their shared map. Groups with companion artwork reserve a separate narrative
column beside the map on wide containers and stack below the map on narrow
containers and in print; artwork never enlarges an overlaid map card. Motion follows
the reader's scroll container, with a readable authored still for focused previews,
reduced motion, print, and archival export. Placement, alternative text, motion strength, static frame, and removal
are ordinary chapter-inspector controls. Chapter deletion reconciles references.
Sequence edits that conflict with companion art are blocked with an explanation
rather than deleting artwork. Focused map
previews place accented copy in document space above the map, preserving controls.

The project/publication contract limits companion artwork to 12 accents and one
per chapter; it cannot overlap an immersive sequence. Vector scene limits and a
combined sequence/accent budget apply. It grants no script, CSS, image-fetch, or
filesystem authority to generated content. Preview and explicit Apply remain the
only route to changing a saved story; publication remains author controlled.

### Supplied artwork in AI enhancement

The illustration input belongs to the existing Enhance with AI / story-creation
brief. Keep the original illustration separate from ordinary style references:
the agent may place the illustration itself in the story, while reference files
remain inspiration or evidence. Prepared layers are optional and manually supplied;
explain whole-image motion when there are none. Replacing or removing the original
clears its prepared layers so unrelated canvases cannot be mixed accidentally.

Reuse the existing full-story preview and explicit approval controls. Do not save
artwork into the authored project before approval, and do not add a separate
illustration creation flow. Continuous scenes, transitions and companion artwork
use the same reader and retain authored image colors. Layer controls reuse the
product UI fields and buttons; all scene types expose position, proportional size,
opacity, order and restrained motion presets. Preserve existing custom keyframes
until the author explicitly selects a replacement preset.

## Manual storytelling and Article reader

The editor header groups Save, Preview and Publish. Preview saves pending edits,
including a live ordinary-map camera gesture, before opening the saved reader.
Tab-opening failure offers a saved-draft link; save failure never opens an older
revision as current. Whole-story preview remains distinct from chapter editing.

Fresh blank stories select Article explicitly. Older projects and example copies
retain their reader choice. Article is a reader-domain treatment: bundled Plus
Jakarta Sans, a compact authored masthead, a 65-character prose lane, wider maps
and charts, and source credits attached to visuals. Missing bylines and dates are
not fabricated. Reader widths are inline, wide and full; Atlas retains its own
composition. Narrow charts scroll within their figure rather than shrinking labels.

Map styling defaults to the chapter. Shared defaults remain in source settings and
are reached through an explicit action explaining affected uses. Local overrides
win until Reset restores inheritance. Hiding a layer does not delete its source
or provenance. Hidden compact panels remain mounted to preserve draft state.

A tour's stops are its contiguous guided chapters. Capture adds a new view;
recapture changes the selected stop. Reordering preserves chapter IDs. Ordinary
content splits a tour. In Article, narrow and reduced-motion readers expose each
stop's map and text in normal flow, while desktop overlay tours retain the shared
map. Flyovers keep their existing continuous path and reduced-motion stepping.

New AI and experimental illustration actions live in Story settings → Labs.
Existing illustrated chapters, sequences and accents keep contextual editors.
Labs has no separate enable switch and does not affect existing publications.

## Selecting and editing artwork

Select the artwork actually visible in the canvas. A continuous scene and an
illustration inside one of its chapters have separate placement identities, even
when their object IDs match. The Artwork inspector names the selected scene and
its objects, shows its recorded origin and all uses, and keeps chapter prose and
image descriptions in their chapter-owned controls. Use **Image**, **Illustrated
scene**, and **Guided map** as distinct content concepts; a supplied image is one
editable image object, not automatically segmented artwork.

The object list is the keyboard selection path, including hidden objects. Use
arrow keys for movement (Shift for larger steps), numeric fields for precision,
and canvas dragging/resizing for direct manipulation. Locks prevent geometry,
order and motion edits until unlocked. Groups select objects together; Bring
forward and Send backward describe stacking explicitly. A gesture is one undo
step. Invalid input remains visible with an explanation.

Preview motion is separate from authored motion. The selected placement owns the
scrubber and constrains it to the selected narrative step. **Replace motion** is
an explicit action. Reader pages have no authoring handles. Reusing a named scene
shows its actual renderer-backed thumbnail and explains sharing before applying;
shared edits require an explicit choice, with **Make a copy here** always available.

## Scoped artwork changes

Enhancement begins with Add artwork or Replace selected artwork. Replacement
choices name placements and chapters with actual artwork thumbnails; sharing does
not expand the author's replacement permission. Whole story means considering the
full narrative, including chapters where no new art helps. It does not impose a
mix of placement types or require a new chapter.

Review cards appear in story order, showing before/after artwork, a concrete
reason, affected chapters, and supporting text edits together. Each card is one
indivisible checkbox. Before/after images use the compiler and shared renderer;
they are not model-supplied mockups. An unchecked change cannot link to a preview
that implies it was included. Selection is serialized against the current review,
and Apply is disabled during selection, after preview failure, or with no choices.
Reload artwork review retries a failed preview without spending another model call.

Previous artwork recovery lives with the selected artwork. It names the chapters
in the restored group, prepares an undoable draft, and preserves unrelated edits.
A conflict offers an independent previous-scene copy. Product controls do not
expose backup paths, receipts, or other storage details.

### Rendered artwork review

Generation progress names completed work: planning artwork, building scenes,
preparing previews and checking previews. Counts come from staged scenes; do not
show invented percentages. Findings stay visible with their severity, observation,
correction and rendered evidence. Capture failures and missing measured media are
explicit limitations. A changed selection has no whole-story review until rerun;
selection itself never spends model calls. Applying incomplete or high-severity
review requires the author to check an acknowledgement and choose **Apply with
these review notes**, bound to the current candidate digest. Usage and internal
capture evidence stay in disclosures, outside routine editing controls.

## Optional story appearance

Keep Add chapter and ordinary content editing as the primary workflow. Appearance is optional and experimental presentation controls live in Labs; users need not learn the persisted schema. Shared scene controls belong to the reader domain, while form controls reuse product UI contracts. Fonts use local stacks; surfaces are bounded renderer treatments. Reference-only artwork is never an implicit hero image. See [story composition](../story-composition.md).

### Map layer ordering and legend compatibility

The primary map source remains the bottom layer and retains its bounds and
source-specific controls. Reorder controls move overlays relative to each other;
a basemap-only flyover keeps its primary source empty. Overlay legends are off
unless explicitly enabled in that chapter, preserving existing reader output.
Local appearance changes between guided stops retain the shared map instance.

### Reader feedback refinements (December 2026)

The editor's **Preview** saves the current draft before navigating to the reader
in the same tab. A failed save keeps the editor open; **Back to editor** returns
to the same story. This supersedes the historical new-tab preview behavior.

Legacy reader chapters use a folio plus a narrative column, with media below;
text must not leave an unused third column. Explicit chapter widths and Article
reading measures still apply. Guided maps permit panning and navigation controls
while scrolling continues to select authored chapter cameras. Snapshot output
remains noninteractive. Bar charts expose complete labels and values on hover,
keyboard focus, and tap, with a visible active-bar outline.

### Chapter data selection after recorded feedback

Map and guided-tour chapters appear immediately and remain selected. A new map
shows a neutral **Add a layer** state and a pending rail marker until its first
source is chosen; genuine
missing sources remain errors and publication checks remain authoritative.
Primary-source changes and overlay additions use the same focus-managed modal:
upload, public connection, and one searchable library below. The modal identifies
whether it is choosing data or adding a layer. Escape returns focus to its trigger. Async imports and conversions retain that destination; they must not
create an unexpected chapter or follow a later selection.

The library combines this story's usable sources, shared workspace data, and
public examples. Raw conversion inputs remain available only when they do not
already have a usable source; the same file is not shown twice. Lists have bounded
scrolling, full readable file names, and search. Deleting a chapter retains data
for reuse. This does not relocate existing project-local files into shared storage.

Layer cards are grouped under **Data**, in visual top-to-bottom order. Keep
visibility and order arrows on the compact card; disclose opacity, color, legend
title, reset, and shared defaults under **Layer settings**. Stroke controls are
not offered, but existing authored stroke values remain intact. Source defaults
remain distinct from chapter-local overrides. Tool-install confirmation temporarily replaces
the chooser contents without losing its destination. Its title names the
capability. Escape and Close dismiss approval without cancelling the job;
**Review tool installation** in the chapter data picker reopens it. **Cancel preparation** is
the explicit cancellation action, and failures still allow leaving the dialog.

Story settings belong with the story title in the rail. Avoid repeating chapter
headings above the canvas or inspector, and keep genuine errors with their
context instead of a persistent global readiness banner.

The focused map canvas keeps title and narrative above the map, matching ordinary
reader order. The inspector surface extends through its scroll content. Map
projection offers Mercator and Globe; globe is disabled for incompatible renderers
and explicitly resets to Mercator when turned off. Keep 3D buildings with guidance
about zoom and pitch. New terrain is no longer offered in the ordinary map inspector. Previously
authored terrain remains in the schema and shared renderer, with a conditional
Terrain checkbox so authors can switch it off.

The authored stroke preservation test uses an explicit fixture color, recorded in
`scripts/ui-color-exceptions.json`; it is test data, not a product palette token.

The shared dialog recipe uses the `bg.raised` semantic token for portalled
surfaces. `PanelShell` and `ConfirmDialog` inherit that surface instead of
overriding it individually. Nested semantic tokens must stay registered alongside
their defaults; browser checks verify both dialog surfaces remain opaque.

## Media chapters, map layers, and legends

Image and chart chapters are created immediately, even when no compatible data
exists. Their editor canvas explains the next step. Images are uploaded or
selected from existing story images in the right inspector; an invalid upload
keeps the chapter intact. Charts select their source kind in the inspector and
open a chooser restricted to that kind. Incomplete chapters remain drafts and
publication validation continues to require their sources.

Map layers use compact neutral cards with visibility, reorder, settings, and
remove actions. The primary layer stays below overlays; removing it promotes the
first overlay, or returns an ordinary map to its empty state. Layer settings open
in a dialog. Save changes commits the local override; Cancel, Escape, and closing
the dialog discard it. Reset to shared defaults is also staged until Save.

Every map legend has the fixed heading **Legend**. Simple swatches use dataset
labels; categorical legends retain their category labels and dataset grouping.
There is no legend-heading editor. Legacy `legendTitle` fields remain readable
for project/publication compatibility but do not control the displayed heading.
The shared viewer applies this rule in data preview, editor preview, and static
publications, with navigation controls kept clear of the legend.

The workspace data map fills the available viewport below navigation, with a
280px controls sidebar and direct trackpad/wheel zoom. On narrow screens the map
stays above a separately scrollable controls area; controls do not push the map
below a long page.

### Layer order and source credits

Layer cards and chapter cards use the same neutral item-card contract. Chapter
selection is communicated by expanded actions and `aria-current`, without a
colored fill or accent stripe. Keep the chapter number vertically centered
beside the title/type pair, including wrapped titles.

Map layers can move across the whole list. The bottom layer occupies the
existing primary-source slot, with remaining layers stored bottom-to-top as
overlays; preserve local visibility, styles, legend choices, and camera on
reorder. Primary-source fit and playback controls follow the new bottom layer.
The shared renderer uses one interleaved deck overlay so raster and native
vector layers follow that same draw order, including asynchronous arrivals.

Do not show freshness disclosures below individual visuals. Detailed source
metadata stays in source settings and in the publication manifest. Authored
attribution and license links remain available once in Sources and credits at
the end of the reader; map attribution remains on the map. Do not invent
missing metadata or add empty placeholder credit panels.

### Tour controls and publishing entry

Tour-stop controls belong inside the padded chapter inspector. Stops reuse the
neutral item-card treatment and expand the selected stop's actions; reorder and
remove use the same icon controls as chapter and layer lists. Capture is a
secondary action, and recapture is a quieter supporting action.

The header's **Publish** button opens the publication workshop directly. There
is no single-option dropdown. Save-before-opening, blocking findings, and
compiler preflight remain authoritative; opening the workshop never publishes
or uploads the story by itself. Preview remains its own header action.

Guided tours omit Visual width and Map caption controls. Existing authored layout
and caption values remain in the project and reader. Each selected stop's title
and narrative stay in the separate Content section. Other chapter types retain
their Layout controls. The editor no longer offers Expand map; desktop uses the
three-column workspace and narrow screens use Chapters, Canvas, and Edit tabs.

## Guided tours and source controls — Established

A guided tour occupies one chapter-rail card. Its stops appear only in the tour
inspector. Chapter reorder, duplicate, and delete operate on the whole tour;
stop actions operate on one stop. The rail uses the first stop's title and shows
the stop count. The selected stop remains selected when returning to the tour.
Explicit tour IDs preserve boundaries between adjacent tours. Legacy stories
without IDs retain contiguous-stop grouping until an operation assigns stable
boundaries; no authored content or camera is discarded.

Moving the editing map updates the selected stop after the same short pause as
an ordinary map chapter. Undo and Reset to saved view use the shared map controls.
Switching stops or editing the stop list first commits any pending camera move.
**Add stop** starts a new stop at the current view; no separate recapture action
is required.

In the interactive reader, changing datasets prepares the incoming map in
parallel with the outgoing map's flight. Both cameras must reach the requested
view and the incoming data must be ready before a 400 ms crossfade begins. The
outgoing map remains mounted through the fade. New stop navigation cancels the
old handoff; instant transitions and reduced motion skip the fade. Preview and
publication use this same renderer. The local-only Guided tour transitions
Storybook fixture covers same-dataset flights and a dataset change.

Source settings omit empty connection sections and use summaries appropriate to
the source type. Filters explain the field/value match. Category styling uses a
category property, named values, color inputs, and explicit add/remove controls,
not a comma-separated syntax. Source-library navigation uses an arrow back
button that returns to the data library.

## Content-first inspectors and dataset details — Established

The chapter rail contains Story settings and chapters; there is no separate Story data action.
Story settings uses the same neutral selected surface as chapter cards. Title and
content come first in chapter inspectors, with layers immediately after map content
and layout controls last. Experimental shared visuals and passage splitting live in Labs.

Image chapters upload or replace their own image and expose label, attribution and
provenance in the sidebar. The image picker no longer offers other story images.
CSV chart metadata is also inline; geographic chart inputs retain the normal dataset
picker. Existing source references remain compatible. Workspace Data lists geospatial
sources, not images or CSV files.

Dataset previews provide Edit details with staged Save/Cancel and recoverable errors.
They do not attach data to a story; authors choose data from the target chapter.
Library detail edits set defaults for future selections; existing stories retain their
copied metadata and overrides. Example catalog entries are read-only. A source owned
by a story saves back to that story. Preview opacity/ramp controls remain temporary;
persistent defaults are edited in the dialog.

### Scientific raster authoring

Class value, human-readable label and authored color are distinct. Preserve
inactive category definitions when switching to continuous rendering. Explain
unmatched values and NoData without inventing class meaning.

Annual raster frames use explicit labels and a common display scale. The author
chooses the initial frame or an initial swipe pair and divider. Reader controls
change the viewing session; they do not rewrite the authored starting state.
Retain the displayed frame during buffering, distinguish loading from the visible
year, stop playback on failure, and provide retry. Honor reduced motion. Swipe
uses an accessible range input and one shared map camera; common overlays appear
once above both sides. Scientific methods and limitations remain optional,
collapsed provenance content labelled as author supplied.
