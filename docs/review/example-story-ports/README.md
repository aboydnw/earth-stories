# Example story port validation

The seven new templates account for the missing entries in the nine-story CNG
catalog. See [inventory, source evidence and adaptations](../../stories/cng-example-ports.md).

## Automated checks

- Full suite: **243 files / 1,748 tests passed**.
- Focused catalog/materialization/data-integrity suite: **18 tests passed**,
  rerun after the final narrative, globe-introduction and initial-track adjustments.
- Type checking, UI contract and independence checks: passed.
- Editor/reader production builds, publication fixture build and Storybook: passed.
- Publishing without Git: **126 tests passed**.
- Changed-file formatting and `git diff --check`: passed.
- Repository-wide formatting: fails on the same four unchanged baseline files:
  `apps/local-service/src/example-assets/example-edge-of-ice/kronebreen-fronts.geojson`,
  `docs/superpowers/plans/2026-10-28-production-proof-desktop-pilot.md`,
  `stories/roadless-rule/assets/roadless-tongass.geojson`, and
  `stories/roadless-rule/assets/roadless-us-simplified.geojson`.

## Browser evidence

`verify-example-story-ports.ts` builds actual connected publications from disposable
materialized templates and checks the first principal-data map at 1440px and
390px. Screenshots and per-story JSON results are alongside this file. Each case
uses a fresh Chromium process with software WebGL; all seven readers loaded their
selected map without reported errors, runtime exceptions or horizontal overflow.
These are smoke checks, not exhaustive interactions with every chapter or a
performance certification. Map readiness signals metadata/data preparation;
image tiles may continue streaming after that signal. The harness allows time
for connected tiles to paint before capturing evidence.

Run one case:

```sh
PORT_PROOF_STORY=example-lahaina PORT_PROOF_WIDTH=390 \
  node --import tsx scripts/verify-example-story-ports.ts
```

The script requires built editor/viewer assets, Chromium and xvfb. Omit filters
to run all cases in one browser, but isolated cases avoid accumulated rendering
load from these large connected datasets.

The initial combined run exposed a globe-to-planar projection transition before
style loading completed. The ocean/high-places globe introductions are now
separate interactive map chapters; guided data stops remain intact. The harness
also now waits for lazy chapter mounting. A combined run timed out on the global
SST case; the isolated desktop and phone cases passed. These observations are
retained here rather than presenting the first run as successful.

No renderer, offline runtime or desktop packaging code changed. Offline runtime,
physical devices, Safari/Firefox and desktop packaging were not revalidated.
The examples require their public hosts; no verified-offline claim is made.
