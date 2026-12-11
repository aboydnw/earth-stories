# Story composition and familiar chapter authoring

Status: approved direction, implementation specification. The author approved the schema on December 7, including the refinement that chapter authoring remains simple, and explicitly authorized execution immediately after planning.

## Product outcome

Enhance with AI can compose an existing story as a coherent page: one visual can persist through multiple passages and substantive media without copying, rewriting, or dropping the author's content. A blank story remains immediately usable through Add chapter and the existing eight familiar choices. Advanced composition is optional and manually editable; AI is not a prerequisite.

## Model

The persisted project becomes `earth-stories/project/v5`. Its content is normalized; chapter groups reference content rather than owning another copy. Existing source/data/provenance and publication delivery contracts remain authoritative.

- `content`: stable, identified text and media blocks. Text blocks contain Markdown, retaining headings, lists, links and their exact text. Media blocks contain the existing validated image/map/chart/video/flyover/illustration configuration, without a duplicate narrative or title.
- `chapters`: author-facing ordered groups, each with its existing stable ID, title, familiar creation preset, and ordered content IDs. Chapters determine default reading order, not mandatory visual boundaries.
- `sources`, `dataAssets`: project-owned files/data and author references (reference intent is recorded on image sources). A reference records whether it is reference-only or explicitly intended for display, whether derivatives are allowed, and attribution. A derivative records its parent and transformation; no invented licensing or measured positions.
- `artworkScenes`: reusable named image/vector/text compositions. Existing layers and motion remain editable. Image sequences and masks support prepared raster states without tracing watercolor into flat SVG. Named layers and reading-step IDs identify useful milestones; state progress is deterministic.
- `presentation`: optional `design` and ordered `sections`. Absence means the familiar default reader. Design chooses palette, font family from supported local stacks, text width, spacing, background treatment, and panel treatment. It does not recolor measured data.
- Each section has an ID/name, layout (`flow`, `side-by-side`, `overlay`), optional background scene, and steps. A step references content by ID and chooses background progress plus the principal media placement (`inline` or `stage`). It can use a map's existing view settings without altering the dataset. Section layout and transitions have explicit static/mobile alternatives.

A persistent stage is owned by its section. It can keep artwork visible while text and foreground charts/maps change. Related steps retain visual identity; unrelated media use a deliberate cut or fade, not a universal geometric morph. Ordinary sections need no stage or motion.

```mermaid
flowchart TD
  Chapters["Familiar chapters"] --> Content["Original content blocks"]
  Sections["Optional composed sections"] -->|reference| Content
  Sections -->|coordinate| Scenes["Artwork and visual states"]
  Assets["Assets and references"] --> Content
  Assets --> Scenes
  Design["Story appearance"] --> Sections
```

## Conversion and compatibility

A single deterministic conversion maps v1–v4 projects to v5, preserving chapter IDs, exact narrative, sources, scenes, placement identity and existing links. Save creates the existing backup before atomically replacing a legacy file. Existing projects are not disposable fixtures.

To avoid rebuilding all mature chapter controls at once, the service/editor may use an explicitly named chapter-authoring projection of v5. This is an adapter, not a second persisted source of truth. Serialization writes only normalized v5 content; round-trip tests prove losslessness. Content edits reconcile block IDs; unchanged passages retain identity. Composition references are validated against the current content. Existing generation candidates and recovery records remain readable through the same adapters.

The publication manifest advances to `earth-stories/publication/v4` for composed output. Compilation resolves source IDs to included/connected assets and resolves the normalized content for the shared reader. Existing non-composed publication input remains readable. Preview, publication, embed, archival and reduced-motion paths must account for composition; none may silently discard content.

## Authoring experience

Add chapter retains Text, Image, Map, Chart, Video, Illustrated scene, Guided tour and Flyover. Each action supplies a default content group and presentation automatically. The chapter rail and ordinary editors remain the primary workflow. Story appearance reveals palette, typography, spacing and surfaces. An Advanced presentation panel allows authors to create/edit/remove shared sections, select participating content and artwork, edit steps and progress, choose layout and reset to the default flow. Selecting a chapter remains useful after enhancement. Shared edits clearly identify their scope; independent artwork copies retain the existing copy operation.

Adding content supplies default flow placement. Deleting content removes dangling references; reordering chapters either reconciles a section in reading order or reports why its advanced presentation needs review. Removing a section or resetting presentation never deletes content or source data. Reconciliation must not silently discard a nontrivial visual treatment.

## Agent authority and process

Director, builder and reviewer retain separate responsibilities. The director receives stable content IDs and the existing presentation and can propose a visual treatment plus sections; the builder produces assigned scenes and assets; the reviewer inspects actual desktop/mobile/static renders and the whole page.

Enhancement proposals reference existing content, preserve wording and default reading order, and must cover all content exactly once in primary reading flow. Persistent media may remain visible over multiple steps without duplicating its content ownership. Structural choices, scene changes and required assets form atomic review groups. Editorial changes remain separately identified; existing bounded supporting edits cannot be hidden in presentation changes. Theme/design changes are explicitly shown in review. Scope must include every chapter affected by a shared section; partial scope cannot modify global design without an explicit whole-story proposal.

Reference-only images are shown to planning/review but need not appear in any image layer. New derivatives are staged project assets, linked to the source reference, and included only on acceptance. The provider must advertise/support image editing; unavailable provider capability produces a clear author-visible limitation and never pretends a vector approximation is a generated raster derivative. The image pipeline validates bytes, size, source ownership and provenance before a scene can reference a result. Prepared layers and coordinated states remain supported when generation is unavailable.

## Runtime and recovery

Use the single shared viewer, ordinary page scrolling, readable HTML narrative, explicit alt text, and no arbitrary authored HTML/CSS/JavaScript execution. Structured design and animation properties become renderer-owned CSS and behavior. Use local font stacks and project-owned textures; no hidden remote font/runtime dependency.

Mobile may stack media and text; reduced motion and print show the relevant settled states and all content in order. Interactive maps retain keyboard and explicit exploration controls; background art does not intercept gestures. Media loading/error states preserve narrative and show the unavailable item rather than silently removing it. Animation work is bounded to active sections. Asset loading respects existing publication policies.

Reject missing/duplicate content references, invalid scene/source references, unordered protected content, unsupported properties, nonfinite motion values and conflicting ownership before acceptance or build. Rejected proposals and failed publishes preserve the last good project/publication. Extend existing digest checking, atomic saves and durable artwork recovery to presentation values, including unrelated-edit reconciliation and clear conflicts.

## Delivery and verification

Implement in coherent slices: normalized contract/conversion, compiler/shared reader, manual advanced controls, AI presentation proposals/recovery, derivative capabilities, then end-to-end verification and documentation. Each slice includes behavior tests before implementation. Do not claim a layer is complete based only on schema support.

Required cases: blank story and every familiar chapter choice; lossless legacy conversion and save/reopen; exact text and data preservation; a mixed text/illustration/chart/map sequence; adding/reordering/deleting after enhancement; resetting presentation; reference-only input; prepared and generated derivatives; disabled provider capability; failed/cancelled generation; scope conflicts; review selection and recovery; phone and reduced-motion reading; preview/publication equivalence; deterministic compilation and verified offline dependencies.

Run Node.js 22+ and pinned Yarn 4.13.0. Required repository checks: `yarn typecheck`, `yarn test`, `yarn check:independence`, `yarn check:ui`, `yarn format:check`, `yarn build`, `yarn build:publication`, `yarn storybook:build`, `yarn test:publishing:no-git`, `yarn test:offline-runtime`. Report environmental limitations explicitly. No public deployment, auto-merge or supported desktop release is implied.
