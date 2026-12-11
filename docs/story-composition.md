# Story appearance and shared visuals

Start with a blank story and use **Add chapter** as before. Text, Image, Map,
Chart, Video, Illustrated scene, Guided tour and Flyover remain the authoring
choices. A basic story needs no advanced setup and no AI connection.

**Story appearance** adds optional typography, spacing, page surface, text panels
and text width alongside the existing reader palette. These are reader settings;
they do not change the editor chrome or the colors of measured data.

Open **Advanced presentation** to connect consecutive chapters with a shared
visual. Choose a background scene, a layout, and how far the scene has progressed
at each reading step. Text stays in its normal editor. Media can appear inline or
in the persistent stage. Passage splitting preserves the original Markdown bytes;
check the preview when splitting structured Markdown such as lists or code.
Removing a shared visual or using simple layout preserves text, media and sources.
The artwork inspector can edit or independently copy scenes used by shared visuals.
Shared visuals cannot overlap an existing visual sequence until it is explicitly
removed or replaced. Companion artwork remains visible at its leading, trailing or margin placement.
Appearance-only changes preserve the Atlas reader and its chapter navigation.

## What is stored

```mermaid
flowchart TD
  Chapters["Chapters: familiar authoring groups"] --> Content["Content: original text and media, stored once"]
  Presentation["Optional shared presentation"] -->|references| Content
  Presentation --> Scenes["Artwork scenes and progress"]
  Appearance["Story appearance"] --> Presentation
  Sources["Images, reference artwork and data"] --> Content
  Sources --> Scenes
```

The saved project is `earth-stories/project/v5`, or v6 when it uses the new manual
reader fields (Article, widths, captions, below-map stops or local layer styling). Chapter IDs and content IDs remain
stable. Chapter groups specify reading order; optional presentation sections refer
to that content without holding copies. The editor/service still use a lossless v4
chapter-shaped authoring projection. `contentBindings` in that projection stores
only IDs and text boundaries; it is not a second persisted narrative.

Old projects are converted on read and written in v5 on save. The original file is
retained as `.earth-stories/pre-v5-story.json` outside rolling backup retention.
Adopting manual reader fields instead writes v6 and preserves the previous file
as `.earth-stories/pre-v6-story.json`. Existing pre-v4 backups remain untouched. Older applications cannot edit v5 files.

## Enhance with AI

The director proposes independent changes to presentation and appearance. Scene
builders produce assigned artwork; the reviewer sees actual shared-viewer frames.
The application validates and assembles the candidate. Wording, data, source
attribution and reading order remain protected. Existing bounded supporting text
edits are listed separately in review and remain coupled to their artwork group.
There is no arbitrary generated HTML, CSS or JavaScript execution.

A shared visual can cover only chapters within the selected scope. Story-wide
appearance changes require all chapters selected. Replacing an existing shared
section requires explicitly selecting it for replacement. Each choice shows its
layout and appearance changes; unchecked groups are not applied. Acceptance uses
the reviewed candidate digest and saves targeted recovery records.

Recovery preserves unrelated text/source edits. If the affected presentation has
changed since acceptance, restoration refuses to overwrite it. A previous scene
can be offered as an independent copy when one exists. Presentation recovery is
also available from Advanced presentation, including story appearance changes.

## Uploaded references and derivatives

An uploaded illustration defaults to **reference**, so it guides color, texture
and composition without being pasted into a new chapter. Check **Include this
image in the story** for explicit display. Uploaded originals remain project
assets even when unused visually. Unused reference files, derivatives and derivative
parents are excluded from public output; displayed derivatives retain parent
provenance without publishing the original file. **Allow adapted artwork** records permission;
it does not imply a provider supports image editing.

The current ChatGPT connection provides structured planning and vector generation,
not generative image editing. This limitation is shown in the upload UI and in
candidate warnings. An optional image-edit provider contract is implemented and
exercised with a deterministic test provider. No live image-edit provider is wired
in this change. Supported providers must return bounded, validated raster bytes
with the same canvas dimensions. Derivatives retain the parent source identity,
model and transformation; original files are not overwritten. Requests are limited
to six derivatives per treatment and reuse validated staged results on retry.

Prepared raster layers can have independent visibility ranges, opacity keyframes,
and normalized vector masks. These controls also work manually in the artwork
inspector. They preserve raster texture and do not require SVG tracing or imply
automatic object separation. Named layers and reading-step IDs identify the states.

## Reader and publication

One shared viewer renders preview, reader publication and embed. Composed output
uses publication v4; ordinary output remains compatible with v3. Background artwork
can persist while HTML text and foreground charts/maps change. Cut switches states;
fade/reveal interpolate scene progress and introduce foreground media. Background
art does not capture reader gestures. Original chapter links remain valid.

Phone layouts default to stacked scene states. Reduced motion, print and the
**Turn motion off** control show all content in a static sequence. The archive
includes relevant scene states and original evidence/provenance. The compiler
continues to own asset inclusion, delivery policy and offline verification.

`node --import tsx scripts/verify-story-composition.ts` exercises the actual browser
at desktop and phone sizes, including scroll motion, static fallbacks, content
coverage and horizontal overflow. It uses synthetic artwork/data and intercepts
network requests. Set `CHROME_PATH` to a local Chrome executable and build the
viewer first. This verifies rendering behavior, not live-model illustration quality.
