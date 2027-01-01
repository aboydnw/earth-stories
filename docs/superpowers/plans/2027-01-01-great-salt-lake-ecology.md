# Great Salt Lake ecology Implementation Plan

> **For agentic workers:** Execute inline with executing-plans, task-by-task.

**Goal:** Expand When the water moves into the approved eight-part ecological story using real, attributed evidence and portable example assets.

**Architecture:** Retain the existing NLCD source IDs and comparisons. Compose additional image, chart, map and prose chapters through the existing project schema, without changing the viewer or project contract. Bundle reproducible factual subsets with source URLs, dates, units, transformation notes and checksums.

**Tech Stack:** TypeScript, existing StoryProject/compiler/viewer, Python for source-data extraction, Vitest.

## Global Constraints

- Preserve originals, stable example identity and user-authored copies; selecting an existing example must not overwrite it.
- Keep observations, model estimates and context distinct; no invented samples, migration paths, claims, dates or licenses.
- Source access and ecological validation gates from the approved outline remain in effect. Document unavailable eBird/remote products rather than synthesizing their results.
- Existing shared viewer handles editor and publication. No new product controls or styling system.

### Task 1: Evidence and assets

Files: `scripts/prepare-great-salt-lake.py`, `apps/local-service/src/example-assets/example-great-salt-lake/`, `docs/examples-great-salt-lake.md`.

- [x] Inspect original public data and licenses: USGS imagery/gauges, FWS photograph/wetlands, published chlorophyll station spreadsheets, Utah shrimp/salinity tables.
- [x] Write a reproducible subset script, preserve numeric values and missingness, and record per-file origin/transformations/SHA-256 in `evidence.json`.
- [x] Verify CSV columns, finite values, dates, source coverage and image decoding. Record access limits for eBird, OpenET, SNODAS and gridded chlorophyll.

### Task 2: Story composition

Files: `greatSaltLakeExample.ts`, new `greatSaltLakeEcology.ts`, `exampleAssets.ts`, `examples.test.ts`, `server.test.ts` under `apps/local-service/src/`.

- [x] Add failing checks for the expanded evidence sources, all eight narrative sections, focused compilation, chart columns and copied assets.
- [x] Build an ecology composition around the existing three NLCD maps, with local images/CSV/GeoJSON and explicit provenance. Use approved narrative, not implementation notes, in reader copy.
- [x] Preserve editable-template semantics and validate all included files through the server test.
- [x] Compile full and focused publications; verify source references and image alt text.

### Task 3: Reviewable delivery

- [x] Update example documentation with source inventory, date/period differences, reproducibility and remaining access-dependent elements.
- [x] Run typecheck, complete tests, independence/UI checks, changed-file formatting, app/publication/Storybook builds and publishing no-git checks.
- [x] Inspect the rendered story where browser tooling is available. Report any visual or target-machine validation not run.
- [ ] Commit, push, open a ready-for-review PR and attach it to the chat. Report implemented content and any data-access limitations.

## Verification record

- Expanded example tests: source hashes, valid GeoJSON (including numeric station `0`), chart columns, all eight sections, focused compilation, publication materialization and server copying.
- Full suite: 1,970 passed; the service bundle build hit its 120-second timeout under concurrent build load. Its isolated rerun passed in 14 seconds.
- Typecheck, independence/UI checks, application build, fixture publication build, Storybook and 126 publishing-without-Git checks passed.
- Repository-wide formatting reports four pre-existing files: the Edge of Ice geometry, the October 28 pilot plan, and two Roadless Rule geometries. Changed files are checked separately. Hashed Great Salt Lake geometries are excluded from reformatting, as with existing hashed example assets.
- Browser inspection uses Chrome under a virtual display; plain headless Chrome could not initialize WebGL on this host. This is not installed-macOS validation.
- Conditional source gates and reproduction details are documented in `docs/examples-great-salt-lake.md`; existing user-authored examples are not overwritten.
