# Earth Stories

Earth Stories is an experimental local-first visual editor for geospatial
stories. Authors work in local project folders and export static publications
that do not depend on a DevSeed-hosted application.

This repository is a new, independent project. It reuses selected MIT-licensed
ideas and code from the CNG Sandbox prototype, but it has no git, package,
runtime, API, or deployment dependency on that repository.

## Current capability

The repository now implements the complete first MVP workflow:

- separate authoring-project and publication-manifest contracts;
- stable IDs and deterministic compilation;
- one viewer shared by editor preview and static publication;
- a representative story fixture;
- a loopback-only project service with atomic saves and backups;
- a local editor that creates, opens, edits, saves, and previews projects;
- prose, map, scrollytelling, image, video, rich chart, and flyover chapters;
- a reusable, project-local data library plus immutable example data;
- raw GeoTIFF, Shapefile, GeoJSON, CSV, NetCDF, HDF5, LAS/LAZ, and GPX preparation;
- lazy, per-format Pixi environments with progress and retryable jobs;
- local COG import and direct range-request preview;
- connected COG, PMTiles, GeoParquet, XYZ, Zarr, trajectory, and COPC sources;
- URL inspection for access requirements, PMTiles layers, and Zarr variables;
- property styling/filtering, raster controls, Zarr slices, COPC styling, and animation controls;
- fourteen colormaps with an optional reversed ramp, and automatic class colours
  for categorical rasters;
- chart chapters from a CSV table, a raster's value distribution, or one point
  of a time-aware Zarr;
- per-source included/connected publication policies;
- publication preflight with blocking errors, portability warnings, and size estimates;
- latest-release folder and ZIP outputs with a dependency report;
- self-contained archival HTML, fixed-scrollport iframe/embed outputs, attributed
  PNG chapter images, and MP4/WebM animated map captures;
- editable example stories and curated public example connections;
- a local stdio MCP server for agent-driven authoring ([docs/mcp.md](docs/mcp.md));
- an unsigned macOS pilot build for named testers
  ([docs/pilot-macos.md](docs/pilot-macos.md));
- post-build publication verification before the latest release is promoted.

This is still a pilot release rather than a supported end-user product. The
local storytelling and data-preparation workflow is the parity target; hosted
accounts, collaboration, managed storage, and reader-facing AI features remain
intentionally outside scope.

## Develop

Prerequisites: Node.js 22+ and Corepack on macOS, Linux, or Windows x64. Data
preparation bootstraps pinned Pixi environments on first use, so authors do not
install GDAL or PDAL separately.

```bash
corepack enable
yarn install
yarn dev
```

The editor opens at `http://localhost:5173`. `yarn dev` also starts a small
local service at `127.0.0.1:4317`; it is not exposed to the network.

Application builds use TypeScript build mode, so a fresh checkout creates the
referenced package declarations automatically. Running `yarn typecheck` first
is not required.

### Record video feedback

Development builds include a **Record feedback** control. Use it to capture the
Earth Stories tab, optional microphone narration, clicks, network activity, and
console errors while reproducing an issue. Stop the recording to download a
`riffrec-*.zip` session, then share that ZIP with the person investigating the
feedback. Typed values and network request or response contents are not captured.

The recorder is loaded only during local development and is excluded from
production builds. Screen recording requires `localhost` or HTTPS. When Earth
Stories is running on a remote development server, open it through an SSH tunnel
from your laptop, for example:

```bash
ssh -N -L 5173:localhost:5173 anthony@dev-server
```

Then visit `http://localhost:5173`. Local `.feedback/` analysis artifacts are
ignored by Git.

From the editor:

1. Choose a recent story from the workspace, create one, or make an editable copy of an example.
2. Organize chapters in the left outline and use **Add chapter** to choose a chapter type deliberately.
3. Edit the selected chapter in the right inspector while the publication preview remains visible in the center.
4. Open **Story data** to import a supported local file, connect a public URL, or add a curated example connection.
5. Use **Story settings** for the title, theme, basemap, attribution, and other publication-wide details.
6. Open **Publish**, review preflight findings, and choose a release output.
7. Deploy the latest folder or ZIP, preserve the archival HTML, or copy the iframe after supplying the deployed URL.

Every successful build replaces `<project>/publication/`; the MVP intentionally
keeps only the latest release. See [Publishing](docs/publication.md).

The workspace includes example stories that exercise supported COG and PMTiles
workflows. The editor's **Story data** inspector exposes curated example
connections that can be added to any project. See [Examples](docs/examples.md).

The publication workshop offers connected, portable, and custom profiles.
Earth Stories now renders COG, vector/raster PMTiles, GeoParquet, GeoJSON, XYZ,
images, and CSV charts through the same preview and publication runtime.
See [Data preparation](docs/data-preparation.md) for format-specific behavior
and first-use downloads.

Projects are ordinary folders under `earth-stories-projects/` by default. Set
`EARTH_STORIES_PROJECTS_DIR` before starting the app to choose another parent
folder. Every save writes atomically and preserves the previous story file in
the project's `.earth-stories/backups/` folder.

The workspace **Data** tab accepts uploads before a story exists. Open a dataset
and choose **Add to story** to reuse its shared file. Editable stories depend on
that workspace library; published outputs include their own copy. See
[shared workspace data](docs/local-projects.md#shared-workspace-data).

## Build and test

```bash
yarn typecheck
yarn test
yarn check:independence
yarn check:ui
yarn format:check
yarn build
yarn build:publication
yarn storybook:build
```

The fixture publication is written to `dist/publications/field-notes/`.

## Repository map

```text
apps/editor/             Local authoring shell
apps/local-service/      Loopback project API and local asset server
apps/viewer/             Static publication entry point
packages/story-schema/   Authoring and publication contracts
packages/project-store/  Validated local project storage and safe writes
packages/viewer/         Authoritative story renderer
packages/publisher/      Deterministic project-to-publication compiler
packages/ui/             Shared design tokens, recipes, and product components
fixtures/field-notes/    Representative MVP project
docs/                    Architecture and compatibility decisions
```

Implementation notes are recorded in the [MVP completion devlog](docs/devlog/2026-08-04-complete-mvp.md)
and [publication-hardening devlog](docs/devlog/2026-08-04-publication-hardening.md).
Design-system conventions live in [the design-system guide](docs/design-system.md).
The renderer and profile milestone is recorded in the
[storytelling and publication depth devlog](docs/devlog/2026-08-04-storytelling-publication-depth.md).
The pilot starting-point work is recorded in the
[pilot examples devlog](docs/devlog/2026-08-05-pilot-examples.md).
The feature-parity renderer wave is recorded in the
[feature-parity devlog](docs/devlog/2026-08-05-feature-parity-wave.md).
The workspace and editor redesign is recorded in the
[workspace and editor redesign devlog](docs/devlog/2026-08-05-workspace-editor-redesign.md).
Like the other private workspace packages, `@earth-stories/ui` exports its
TypeScript source directly for Vite and project-reference consumption; it is not
published as a precompiled package. Its stylesheet remains a separate explicit
export so consumers control when global design tokens are loaded.

## Support posture

The current phase is an engineering prototype for Development Seed contributors
and technically confident pilot users. Clone-and-run remains the intended
initial distribution. Local unsigned desktop packaging groundwork now exists,
including provisional Linux x64 outputs, but no platform has a supported public
installer. Signing, notarization, target-machine testing, release ownership, and
the other public-release gates remain open. See the
[desktop application guide](docs/desktop-application.md), the
[release-readiness checklist](docs/release/desktop-release-readiness.md), and
the [packaging groundwork devlog](docs/devlog/2026-08-13-desktop-packaging-groundwork.md).

## Contributor troubleshooting

- [GitHub authentication from sandboxed agents](docs/github-auth-troubleshooting.md)
  explains why a restricted `gh auth status` can incorrectly look like an
  expired token and the checks required before asking someone to re-authenticate.

### AI visual enhancement (local pilot)

Create or open an ordinary story, then choose **Story settings → Labs → Enhance with AI**.
Describe the visual direction and attach references; review the proposed visuals
before applying them. The workspace no longer offers a separate **Create with AI**
form. Previously generated candidate links remain available for recovery.

Choose **Continue with ChatGPT**, finish authorization in your system browser,
and select an available story model. Generation uses your ChatGPT plan allowance;
**Manage usage** opens ChatGPT's app limits. API-key authentication and generated
image requests have been removed; there is no automatic billing fallback.

AI composes original layered vector geometry and continuous visual sequences
with coordinated reader palettes and scroll-driven translation, rotation, scale,
and reveals. Sequences place existing chapter text over one persistent scene. These are
illustrations, not measured data. Uploaded reference images can inform the story,
but this flow does not generate raster artwork. Previously created image stories
and ready candidates remain readable.

Sign-in credentials stay outside story projects in protected local storage.
Standalone development uses owner-only files under `~/.earth-stories/`; desktop
uses its dedicated OS-protected credential store when available. The separate
loopback callback opens only during sign-in. Account registrations survive local
sign-out for reconnection, while tokens are cleared and revocation is attempted.
Only one service may own a stored ChatGPT session at a time.

For a browser connected to a remote development server, the ChatGPT sign-in
listener also needs an SSH forward. Set a fixed callback port when starting the
service on the server:

```bash
EARTH_STORIES_CHATGPT_CALLBACK_PORT=4319 yarn dev
```

On your computer, keep this tunnel running alongside your existing editor tunnel
(replace the SSH destination with your own):

```bash
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:4319:127.0.0.1:4319 anthony@dev-server
```

Then choose **Continue with ChatGPT** again. Both sides must use the same callback
port because the browser returns to that address after authorization. Keep any
existing service-port or project-directory settings in your launch command. If
4319 is occupied, choose another unused port on both machines and update both
commands. The listener stays bound to loopback; do not expose it publicly.
Without this setting, local development and the desktop app keep automatically
choosing an available port. Old sign-in links expire; start a fresh attempt
rather than reopening the earlier link.

The brief and selected reference contents are sent to OpenAI. Supported references
are UTF-8 TXT/Markdown, PDFs with extractable text, and PNG/JPEG/WebP images. Public
HTTPS links must point directly to those formats. Scanned PDFs require a text
version; SVG and general webpage scraping are unsupported. Limits: 20 references,
20 MiB each, 200,000 extracted text characters, and 100 MiB combined input files.
Images are decoded, bounded to 16 million pixels and 8192 pixels per edge, and re-encoded as PNG.

Only one generation runs at a time. A new-story job can produce up to 20 chapters; enhancement can add up to 12.
Both support up to 12 continuous custom vector scenes. Invalid structured output gets one repair attempt; usage
limits and incomplete streams stop the job. Cancel stops further work. Retry
reuses the validated plan when available. An unfinished legacy image-generation
job must be replaced with a new vector story; it is not silently reinterpreted.
Candidate URLs survive restart. Discarding a candidate preserves accepted stories.

Run `yarn smoke:generation --mock` for disposable integration verification. This
is not evidence of live account/model access. For a live test, sign in through the
running editor, enhance an existing story, inspect its reader preview, apply the
result, edit it, and reopen it. Accepted replacements offer **Restore previous
artwork**; deleting their generation record does not remove that recovery. No credential is read or printed by the smoke script.
The integration follows the official [local sign-in flow](https://developers.openai.com/siwc/token-sharing-open-source/sign-in)
and [plan-usage limitations](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations).

### Enhance an existing story with AI

Open **Story settings → Labs → Enhance with AI**. Pending edits are saved before the
form opens. Describe the visual direction, add references, and choose **Generate
visual enhancements**. The existing story supplies the context; there is no need
to paste its content into the form.

Choose **Add artwork** or **Replace selected artwork**, then review the before/after
change groups, source-coverage notes, and exact supporting text changes. Keep the
groups you want and inspect the selected reader preview before **Apply to story**.
Whole story considers the full narrative without requiring new chapters or a
particular mix of placements. The result updates
the same editable project through the normal atomic save and backup path. It does
not publish. If the story or an inspected local asset changed during generation,
applying is blocked. **Edit brief and references** preserves your direction and
references while loading the latest story for another generation.

Enhancement can illustrate existing prose directly with continuous scenes and
add illustrated chapters when needed. Sequences end at maps and other media so
those keep their own interactive renderers. It preserves original chapter order, metadata, publication settings, maps, images,
data sources and attribution. Text changes must be small, exact replacements
supporting a named new visual, with reasons shown before applying; general prose
refinement is outside this feature.

Context includes the saved project structure, up to eight supported local images
(up to 8 MiB each), bounded CSV/GeoJSON/trajectory extracts, and available map
captures (at most twelve images total). Data extracts are limited to the first
20,000 UTF-8 bytes per file and 200,000 bytes in total; the serialized story project
is limited to 500,000 characters. External source contents, unsupported/oversized files, raw
unused library assets, and video/audio are not silently claimed as inspected.
Coverage limits appear in the candidate and are supplied to the AI. Existing
connected sources remain connected in the preview and publication.

Continuous scenes can be inspected in **Story settings**, including captions,
labels, motion strength, and the static frame. Select a step to scrub its artwork
in the chapter preview. Chapter edits remain normal content edits; inserting or
reordering chapters splits visual continuity at the new boundary. Removing a
visual scene leaves its narrative chapters intact. Reduced motion and archival
exports show stills with the complete narrative. Legacy template scenes remain
supported, but new ChatGPT generation must return custom geometry rather than
legacy recipes. Artwork quality still requires author review.

### Use your illustration with Enhance with AI

Open **Story settings → Labs → Enhance with AI** and add an **Original illustration**.
The agent receives your existing story, direction and references, plus a small
preview of your illustration. It can use the actual artwork in continuous scenes,
transitions and companion illustrations, adding supporting vectors and motion to
create a cohesive treatment. **Whole story** retains its existing coverage checks;
**Focused artwork** remains available for smaller changes. The same illustration
inputs are also available during story creation.

One PNG, JPEG or WebP is enough for whole-image motion. Optionally supply up to six
manually prepared full-canvas PNG/WebP layers with matching dimensions and
transparency around isolated objects. There is no automatic layer separation,
image generation, SVG conversion or image-to-video. The existing ChatGPT
subscription connection handles composition; no API key is required.

Review the complete story preview before **Apply to story**. Existing content,
maps, data, attribution and publication settings are preserved, apart from the
existing tightly bounded supporting text edits shown in the review. Normalized
PNG originals and layers become editable local image sources only on approval.
Layer position, proportional size, opacity, order and motion can then be adjusted
in the chapter, continuous-scene or companion-artwork inspector. The shared reader
supports scroll motion, reduced-motion stills and self-contained archival figures.

Files are limited to 20 MiB each, 16 million pixels, 8192 pixels per edge, with at
least 100 pixels per edge and 60 MiB of supplied artwork combined. References and
artwork share the 20-file/link limit. Before generation, unsent files are held in
browser memory. Submitted jobs retain inputs locally for retry or editing the
brief. Applying checks for concurrent story changes and saves atomically; a failed
apply can leave unreferenced artwork files but cannot partially change the story.
Removing an applied generation record does not remove its story assets. You remain
in control of publishing.

### Manual storytelling

Fresh blank stories use the Article reader. Existing stories and example copies
keep their theme; choose Article deliberately in Story settings to adopt it.
Use **Preview** beside Save and Publish to see the saved whole story.

Maps, images and charts have inline, wide and full-width layout choices (Atlas
keeps its own layout). **Layers & style** changes only the selected map; use
**Shared source defaults** to change inherited settings across uses. **Expand map**
keeps the same editing canvas, and Escape returns to the previous editor view.

For a guided tour, move the map and choose **Capture new stop**, then add its text.
Use **Recapture selected stop** to replace a stop's view. Flyovers retain captured
views and continuous path preview. New experimental illustration actions are in
**Story settings → Labs**; existing artwork remains editable in context.

Browser acceptance fixtures live in `fixtures/manual-article` and
`fixtures/manual-map-led`. After `yarn build`, run
`node --import tsx scripts/verify-manual-storytelling.ts` with Google Chrome
available to verify disposable local copies and regenerate review screenshots.

### Editable artwork

Select an illustration or continuous scene directly in the canvas to edit the
artwork you see. The Artwork inspector supports named objects and groups,
visibility, locks, position, size, stacking, explicit motion replacement, and
artwork undo/redo. Its motion preview does not change the saved story. Reuse a
scene deliberately across placements, or **Make a copy here** for independent
editing. A supplied image remains an image object; it is not automatically split
into layers.

The editor uses a v4 authoring projection with an artwork scene registry.
Persistence uses normalized v5, or v6 for new manual reader fields. Existing v1–v3
projects open compatibly; the first save preserves the original file separately
from rolling backups. Older applications cannot edit v4. Reader publications
use v3 for legacy stories, v4 for composition, and v5 for manual reader fields,
with the same renderer as editor previews. See
[local project compatibility](docs/local-projects.md#editable-artwork-and-older-projects).

Reviewed artwork generation uses separate direction, construction and visual-review
calls through the selected ChatGPT connection. The service validates scope and
renders desktop/mobile evidence through the shared viewer before review. It limits
runs to 12 scenes, 36 model requests and 15 minutes, with one visual revision per
scene and four overall. Retries retain validated work and cumulative request usage.
Unresolved findings or a newly selected combination require explicit acknowledgement.

Capture needs an installed Chrome (`CHROME_PATH` may specify its executable), the
built `dist/viewer/review.html`, and the packaged native image dependency. Missing
capture capability blocks new reviewed generation before model calls; editing and
saved legacy candidates remain usable. No browser is downloaded automatically.
Original references and derived previews are sent through the selected connection.

Synthetic verification commands (use a disposable workspace):

```sh
node --import tsx scripts/verify-artwork-editing.ts
node --import tsx scripts/verify-artwork-workflow.ts
node --import tsx scripts/evaluate-artwork-workflow.ts --mock --output /tmp/earth-artwork-evaluation
```

The evaluation harness also accepts explicit `--live --service http://127.0.0.1:4317`
and optional `--model`, using the normal connected service. It creates named synthetic
fixtures and staged candidates, makes paid/limited model calls, and never reads
credential files. The diagnostic baseline endpoint is explicit; ordinary generation
never falls back to the legacy planner. Mock comparisons verify orchestration and
preservation, not artistic improvement. Randomized A/B images and an unfilled human
rubric are saved alongside costs, timings, failures and contract versions.

Workspace **Data** imports now include CSV/TSV, GeoPackage, KML/KMZ, FlatGeobuf,
GPX, NetCDF/HDF5 and LAS/LAZ, alongside TIFF, zipped shapefiles and prepared map
formats. Originals remain downloadable; display copies are validated before use.
Zarr uses the connection workflow. See [data preparation](docs/data-preparation.md)
for configuration, limits and platform validation boundaries.
