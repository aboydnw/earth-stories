# Multi-file upload implementation plan

> Execute inline on the existing PR branch. The user approved queued multi-file uploads with per-file progress and retry.

**Goal:** Import multiple independent geospatial files from the Data library and map/guided-tour upload flows.

**Architecture:** A shared batch component copies files sequentially through the existing upload API, preserving originals and tracking each result independently. Existing preparation and configuration components remain authoritative. The service serializes conversion workers across jobs; upload selection does not launch unbounded conversion processes. Story attachment keeps the target open for the batch and adds subsequent ready sources as overlays.

**Constraints:** Preserve library IDs, original downloads, deletion guards, explicit format configuration, filesystem containment, and single viewer behavior. A zipped shapefile remains one input. No folder/Zarr ingestion or automatic temporal grouping. Use shared product controls and preserve unrelated local edits.

- [x] Extend the shared file picker to accept multiple files, report invalid entries by filename, preserve valid selections, and remove individual selections. Test mixed valid/invalid input and removal; update Storybook.
- [x] Add a reusable upload queue with serial transfers, per-file progress, cancel/retry, and independent ready/configuration/preparation states. Reuse existing preparation components with status notifications and one visible details panel. Test ordering, failure isolation, cancellation/unmount, preparation, and retry without duplicating completed uploads.
- [x] Integrate the queue into DataWorkspace and StoryDatasetImport. Keep connections separate; retain uploaded originals when leaving. Add prepared story sources without closing the target between files. Test library and story flows.
- [x] Serialize conversion execution in ConversionJobs, including retry and cancellation. Test queued jobs cannot execute concurrently and cancellation/failure releases the next job.
- [x] Update data preparation guidance. Run affected tests, typecheck, UI/independence/format checks, production/publication/Storybook builds and relevant regression suites. Push to PR #63 and report any limitations.

## Verification

- Full suite: 276 files, 1,944 tests passed. Subsequent upload/preparation regressions: 30 tests passed, including simultaneous attachment completion and closing/reopening failed preparation details without implicit retry.
- Passed typecheck, shared UI and independence checks, changed-file Prettier and diff checks.
- Passed production, publication and Storybook builds. Existing Vite dependency/chunk-size warnings remain.
- Chromium against a disposable workspace: three real uploads, mixed supported/unsupported selection, simulated failure and per-file retry without duplicates, original downloads, narrow layout and reduced motion.
- Native conversion binaries and target-platform packaging were not rerun; the service's serial execution, cancellation and failure release were exercised with controlled runtime tests.
