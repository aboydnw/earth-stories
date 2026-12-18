# Local projects

An Earth Stories project is a directory the author can inspect, copy, archive,
or put under version control. The minimum project is:

```text
my-story/
  story.json
```

Local data and media may live anywhere below that directory, conventionally in
`assets/`. Connected web sources remain URLs in `story.json`.

Imported raw data is recorded in the project-local data library. Prepared
outputs are written beneath the same project and can be reused by multiple
chapters without being imported again. Example data is seeded separately and
cannot be renamed, edited, or removed; adding an example story creates an
independent editable project copy.

The application opens on a workspace that lists local projects and bundled
example stories. Opening a project enters a three-part visual editor: chapter
structure on the left, the shared publication renderer in the center, and
story, chapter, or data settings in the right inspector. This interface state
does not add fields to `story.json`; the project remains the portable source of
truth.

Workspace rows can rename a story or remove it from the active list. Removal is
recoverable: Earth Stories moves the complete project directory into `.trash`
inside the configured projects directory instead of deleting its files.

## Save safety

The local service validates the full project against the authoring schema before
writing. It rejects attempts to change the project ID, preserves the original
creation time, updates the modification time, backs up the previous JSON, and
then replaces it atomically. A lock prevents two overlapping writes from
silently overwriting each other.

Backups are implementation safety copies, not a version-history interface. They
live at `.earth-stories/backups/<timestamp>.json` inside the project.

## API boundary

The editor uses a private loopback API:

- `GET /api/projects` lists valid project folders.
- `POST /api/projects` creates a project.
- `GET /api/projects/:id` opens and validates one.
- `PUT /api/projects/:id` validates and saves one.
- `DELETE /api/projects/:id` moves one into the workspace's local trash.
- `GET /api/projects/:id/assets/*` serves a file contained by that project.
- `POST /api/projects/:id/assets?filename=…` imports a file into the project.
- `POST /api/projects/:id/conversions` starts an inspect/prepare/verify job.
- `GET /api/projects/:id/conversions/:jobId` returns typed progress and results.
- `POST /api/discover` inspects a public connection before it is committed.
- `GET /api/projects/:id/export/preflight` validates publication readiness.
- `POST /api/projects/:id/export?format=folder|zip|archive|embed` replaces the
  latest release and returns the requested representation.

This API is not a public integration contract. Tools should integrate through
the versioned `story.json` schema or publication manifest instead.

## Shared workspace data

The workspace Data tab also owns a story-independent library under
`<projects-directory>/.data-library/<dataset-id>/`. Local uploads are immutable
files exposed after an atomic staging-directory rename; public connections are
validated source records. Uploading does not create or mutate a story.

**Add to story** adds a source under the ordinary project write lock and backup
policy. Local sources use the reserved `workspace-data/<uuid>/data.<extension>`
namespace in v3 path/locator strings. The service resolves only this explicit
namespace into the managed library, enforcing canonical containment. All other
local paths remain contained by the story directory. Two stories share the same
file; removing a story does not remove the shared dataset. Unused datasets can
be deleted from the workspace after a reference check.

Editable stories with these references depend on their workspace library. Copy
or back up that library alongside the projects when moving the workspace. This
is distinct from publication: preflight verifies the shared file, and building
materializes it into ordinary included assets. Built publications remain
independent of the workspace. Missing library files block the build without
replacing the previous successful publication. Existing project-local assets
and historical project versions retain their behavior.

TIFF uploads automatically prepare a validated map copy using the local
conversion runtime. Preparation preserves the dataset ID, attribution, authored
presentation and original file, and atomically updates the library record to
use `prepared.tif`. Existing story references remain intact. Suitable COGs are
copied without re-encoding; other TIFFs receive tiled storage and overviews.
Prepared files publish through the ordinary included-asset path. The manual
preparation action remains available for older uploads.

`POST /api/data-library/:id/prepare` starts this job for uploaded workspace TIFFs.
It accepts no caller-supplied filesystem paths or output options. Job polling,
installation approval, cancellation and retry use `/api/conversion-jobs/:id`.
Concurrent requests for the same source reattach to its active job.

The loopback API adds `GET/POST /api/data-library`,
`GET /api/data-library/:id/content` (including byte ranges), and
`POST /api/data-library/:id/stories/:storyId`. The browser receives source records
and content URLs, never host paths or filesystem credentials.

## Publication profiles

The MVP exposes two practical delivery policies during authoring:

- **Included** copies a local publication-ready asset into the ZIP.
- **Connected** keeps a public URL and records its runtime requirements.

**Automatic** chooses between them from the source location. These policies are
the foundation for future portable and offline profiles, but the MVP makes no
offline guarantee because the basemap and connected assets may require network
access.

## Latest publication

Successful builds replace the project’s `publication/` directory. A candidate
is fully assembled before the existing directory is moved aside; if the final
rename fails, the prior publication is restored. After success the prior copy
is deleted. Publication history is intentionally deferred.

## Generated candidates

The local service keeps generation records under `.generation/<job-id>` in the
workspace. This hidden staging area is excluded from project listings. Atomic
records track stages, completed asset digests, usage, errors, and an immutable
candidate. The service owns all paths and provider credentials; browser routes
expose job actions and candidate assets, never arbitrary filesystem operations.

Acceptance persists the destination and digest before importing. A hidden sibling
holds the validated project, assets, and a private receipt until atomic rename
makes it visible. Repeated acceptance uses that receipt and does not overwrite
authored edits. The original brief is retained privately under `.earth-stories/`;
unused references are not publication assets. Discarding staging cannot remove
an accepted project. Keep workspace backups private: reference files and briefs
may contain sensitive source material.

Generation reference uploads are stored once in a private candidate input file. Polling and stage checkpoints contain the brief and reference metadata, not upload payloads. Prepared references remain available for retries; accepted projects keep reference metadata with their generation brief. Existing inline-reference checkpoints are migrated when the service starts.

ChatGPT sign-in state is separate from project staging: standalone service records
live under `~/.earth-stories/chatgpt.json`, and desktop uses a dedicated
`credentials.json.chatgpt` record in its application-data directory. The protected
record contains account/client mappings, a stable host ID, and rotating tokens;
none are exposed in editor API responses or copied into a project. A service lease
prevents concurrent processes refreshing the same token. The lease uses an
exclusive loopback listener at a port derived from the credential-store identifier;
it serves no protocol or credentials and the operating system releases it when
the process exits. Old PID/recovery files are ignored. If the port is already in
use, only ChatGPT is unavailable; project editing and publishing still work.
After closing the competing service, Continue with ChatGPT retries the connection.
Transient refresh failures preserve credentials. Rotated tokens awaiting identity
verification are stored privately and cannot be used until verification succeeds.
Sign-out cancels active
generation, attempts session revocation, clears local tokens, and preserves the
account registration for later reconnection. The UI reports unconfirmed revocation.

Existing-story AI enhancements stage an original project snapshot and bounded
context under `.generation/<job>/source.json`. Routine status responses exclude
these image/data inputs. The candidate retains the original project ID and asset
paths. New artwork changes can add or explicitly replace selected placements,
insert illustrated chapters, and propose bounded supporting narrative edits. Applying compares the current parsed project against the original
under the project write lock, checks inspected/local source file size and modification
time, and uses the ordinary atomic-save/backup mechanism. A repeat after a saved
candidate but missing job receipt recognizes that same content and avoids duplicate
chapters. No publication is produced or replaced by applying an enhancement.

The library listing returns separate `sources` and `invalidEntries` arrays. A
missing, malformed, or unsafe dataset record is identified by its dataset ID in
the Data workspace while readable datasets remain usable. Upload failures clean
up their staging directories; abrupt process termination can leave `.pending-*`
files. Automatic reclamation is not enabled because it must distinguish abandoned
uploads from active writers before deleting data.

## Editable artwork and older projects

Normalized stories use `earth-stories/project/v5`; stories with Article, authored
widths, map captions, below-map stops or local layer overrides use v6. Content is stored once;
chapter groups retain familiar authoring and optional shared presentation refers
to content IDs. The service/editor expose a lossless v4 chapter-authoring projection.
Artwork remains in a project-level `artworkScenes` registry. See
[story composition](story-composition.md) for the adapter and manual controls.

Versions 1–4 are read compatibly without rewriting the file. The first save keeps
the original bytes in `.earth-stories/pre-v5-story.json`, outside rolling backup
retention, and writes v5 atomically. Any existing pre-v4 backup remains untouched.
Adopting manual reader fields writes v6 and preserves the preceding bytes in
`.earth-stories/pre-v6-story.json`. Versions 5 and 6 both open through the same
lossless authoring adapter. Older applications cannot edit v6 projects; use a separate copy of the preserved
old file when returning to an older application.

A reused scene is shared. Choose **Edit shared scene** to change every named use,
or **Make a copy here** for an independent scene at this placement. Copying keeps
object identities inside the new scene and does not duplicate image files.
Artwork undo/redo changes the affected artwork without reverting unrelated prose.
The preview motion control only changes the displayed frame; it does not save a
new animation or mark the story dirty.

The compiler resolves scene references to publication v4 for composed output,
and v3 for ordinary output.
Editor-only names, locks and groups do not enter reader manifests. Hidden objects
remain editable but render invisibly, including throughout their motion tracks;
their source references are retained. Preview and publication use the shared
viewer renderer.

## Scoped artwork review and recovery

Enhancement defaults to **Add artwork**. **Replace selected artwork** authorizes
only the checked placements, not every use of a shared scene. Whole story means
considering the entire narrative; a useful result can contain one visual moment
and no new chapters. Focused artwork limits changes to selected chapters. Source
records, measured media, metadata and original chapter order stay protected.
Explicitly reviewed appearance changes require whole-story scope.

The generation record stores an immutable source, author scope, and independent
change groups. Each group includes its dependent text and placement changes.
Selection rebuilds the candidate on the service and changes its digest. Apply must
match that exact reviewed digest; stale requests and empty selections are refused.
Both before/after thumbnails use the actual shared renderer. Preview and acceptance
use the same selected candidate. No selection operation publishes or saves a story.

Accepted replacements and presentation changes retain private targeted recovery records inside the
project, independently of generation staging. A pending record is written before
the atomic project save and committed after it. Retrying a save-before-receipt
interruption finalizes the same receipt. Orphan pending records cannot be restored.
Public API responses expose only summaries, not receipt paths or raw records.

**Restore previous artwork** checks the affected artwork and supporting text and
creates an ordinary undoable draft. Other prose/source edits survive. If affected
content has changed, **Add previous scene as a copy** retains those edits and adds
an unplaced scene; **Use existing scene** can place it later. The editor can include
its validated unsaved draft in the read-only restore preview request, while the
service still checks the saved revision. Deleting a generation record preserves
applied assets and recovery. Recovery never publishes.

Reviewed generation stores versioned atomic checkpoints and digest-addressed preview
PNGs inside the private generation job. Model request reservations are saved before
dispatch, including failed/interrupted attempts; explicit retry resets per-run budgets
and retains cumulative usage. Reuse requires matching source, references, scene,
renderer, prompt, account and model identities. Preview artifacts are limited to
4 MiB each and 256 MiB per job and are served only from retained verified receipts.
They are separate from authored project assets and project-owned recovery records.
The trusted `review.html` entry is inert without a service-supplied manifest and has
no credential or filesystem interface, including when copied into a publication.

Workspace dataset metadata can be edited from the dataset preview. Updates validate
source identity and schema, preserve managed file locations and measured size, and
validate public HTTP(S) connections. A per-entry exclusive lock, atomic replacement,
and private pre-save backup protect the record. Data bytes remain immutable. Library
metadata changes apply to future selections; sources already attached to a story
retain their own metadata. Image and CSV assets remain story-local.

### Workspace dataset lifecycle

Workspace TIFF uploads automatically start raster preparation. One dataset ID
represents the original upload and its prepared map: `original.json` records the
upload identity, `data.*` retains the uploaded bytes, and `prepared.tif` is the
validated map representation. Existing story source paths remain valid.
`GET /api/data-library/:id/original` serves an attachment, not an alternate viewer.
Pending raster IDs in the library response identify imports that cannot yet be
previewed or attached to a story.

`DELETE /api/data-library/:id` removes an unused dataset after a usage check.
Preparation/save locks and a workspace reference lock protect the operation.
Saved and archived stories, and legacy derived datasets, prevent deletion while
they reference the dataset. The UI requires destructive confirmation and reports
blocking story names. Original uploads outside the managed workspace are never
deleted. Connections remove their local record, not the remote data.
