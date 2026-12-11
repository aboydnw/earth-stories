# Architecture

## Product boundary

Earth Stories is a local authoring application, not a locally deployed SaaS
stack. The editable project is owned by the author and the publication is a
compiled static artifact.

```text
authoring project -> compiler -> publication manifest + viewer + assets
```

The two contracts are deliberately separate:

- `StoryProject` preserves editable intent and source provenance.
- `PublicationManifest` contains resolved browser-facing data and build facts.

## Runtime rule

`@earth-stories/viewer` is the only interactive story renderer. The editor
embeds it for preview and the static viewer app embeds it for publication. A
story feature is not MVP-compatible until both paths support it.

## Design-system rule

`@earth-stories/ui` is the source of truth for product-interface tokens,
recipes, and reusable components. The editor and publication workshop consume
that package; Storybook documents its supported states. This is a copied and
adapted continuation of the CNG design system, not an upstream dependency.

The reader shares the Development Seed defaults but keeps publication themes
separate from product chrome. Fresh blank stories use Article. The CNG-derived,
editorial and Atlas themes remain available, and existing projects retain their
authored theme.

## Local authoring runtime

`yarn dev` starts two cooperating processes:

```text
browser editor :5173 -> loopback project service 127.0.0.1:4317 -> project folders
                       |
                       +-> validated story.json
                       +-> local project assets
                       +-> timestamped save backups
```

The service binds only to the loopback interface. It lists, creates, opens, and
saves projects and serves assets from inside a selected project directory. Path
containment checks prevent asset requests from escaping that directory. Writes
use a per-project lock, a fully flushed temporary file, and an atomic rename.
The previous `story.json` is copied to `.earth-stories/backups/` first.

This service is an implementation detail of the local application, not a
multi-user server or remotely operated API. `story.json` and assets remain the
portable source of truth; the editor can later be placed in a native wrapper
without changing the project format.

## Independence from CNG Sandbox

This repository contains copied and adapted source, not references to the old
application. In particular it must not add:

- git submodules or subtree update scripts;
- dependencies with filesystem or GitHub paths pointing to CNG Sandbox;
- calls to CNG APIs, tilers, storage proxies, or viewer domains;
- schemas containing CNG workspace IDs;
- CI jobs that check out or build CNG Sandbox.

Historical provenance belongs in documentation and commit messages, not in the
runtime architecture.

## Publication service boundary

The MVP service owns project lifecycle, local asset imports and reads, preflight,
and publication builds. It assembles a candidate directory beside the project,
then replaces `<project>/publication/` through a recoverable two-phase rename.
Only the latest successful release remains. ZIP, archival, and embed responses
are derived from that same directory so their manifests cannot drift.

The latest folder contains the shared viewer, compiled manifest, included
assets, `embed.html`, self-contained `archival.html`, dependency report,
preflight summary, embed instructions, and deployment instructions.

The compiler—not the editor—is authoritative for delivery policy and rejects
missing source references or incompatible chapter/source combinations. Connected
assets remain external dependencies and are reported with their CORS, network,
and byte-range requirements.

Publication profiles are compiler inputs stored with the project but selected
in the release workflow. The compiler resolves each profile plus any per-asset
override into the manifest's final `included` or `connected` decision. Portable
remote files are streamed into the candidate release by the local service;
browser code never receives filesystem authority or cloud credentials.

COG, PMTiles, GeoParquet, GeoJSON, and XYZ rendering live in the shared viewer.
Heavy COG and GeoParquet runtimes are dynamically imported only when a chapter
uses those formats. Map presentation is schema data, not editor-only state, so
the same opacity, colors, camera, legend, and attribution survive every
interactive output and archival map capture.

## Local conversion boundary

Raw files are inspected, prepared, and verified by a local worker through the
versioned `conversion/v1` JSON Schema contract. TypeScript and Pydantic models
are generated from that single source and tested on both sides. The loopback
service owns job state and path containment; the worker receives no general
network inputs from the job protocol and only receives validated project-owned
input and output paths. The worker currently runs with the host process's OS
permissions; OS-level filesystem sandboxing and network denial are not yet
enforced.

Pixi provisions capability environments lazily: core, vector, raster,
multidimensional raster, and point cloud. DuckDB Spatial is the primary vector
preparation engine with GDAL as its compatibility fallback; rio-cogeo creates
and validates COGs; xarray selects one author-chosen 2D multidimensional slice;
PDAL writes COPC; and the standard-library GPX path writes trajectory sidecars.
Exact bootstrap versions, checksums, platform lockfiles, tool credits, download
disclosure, progress events, retry, and visible failure states are part of the
runtime contract rather than installation polish.

## Manual storytelling contracts

Manual reader fields use normalized project v6 and publication v5: Article, chapter
width intent, map captions and local layer overrides. The service retains the
existing v4 authoring projection; legacy normalized projects remain v5 and legacy
publications remain v3/v4 until new fields are authored. Old inputs migrate without
selecting Article or changing stable IDs. Fresh blank creation selects Article;
copied examples preserve their theme. Older binaries reject the new persisted
version markers rather than silently dropping newly authored fields.

Local layer appearance resolves against shared source defaults without changing
asset IDs, provenance or delivery. Compilation carries the chapter overrides;
the shared map renderer applies them for ordinary maps, tours, flyovers and
captures. Reset removes an override and restores shared-default inheritance.

## Story composition

Editable persistence is normalized project v5; the mature editor/service use a lossless chapter-authoring adapter. Optional presentation references stable content IDs, while the compiler resolves shared scenes and text ranges into publication v4. Preview and publication use the same renderer. See [story composition](story-composition.md) for contracts, recovery and capability limits.
