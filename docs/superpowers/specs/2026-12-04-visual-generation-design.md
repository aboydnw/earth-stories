# Bounded visual generation workflow

Status: proposed. Requires [Part 1](2026-12-04-scene-editing-design.md) and
[Part 2](2026-12-04-artwork-changes-design.md).

## Architecture

The local service runs a fixed inspect → direct → build → validate/render →
review → revise → assemble workflow. Art director, scene builder and visual
reviewer are separate model invocations with scoped inputs and strict output
schemas, using the selected account/model. The application owns tools and
transitions. It can implement these roles with the existing structured Responses
transport; native provider tool-calling is not a prerequisite and is not claimed.
No extra agent framework is introduced.

The model never writes projects, fetches arbitrary files/URLs, applies changes
or publishes. Tools operate on an immutable source snapshot and staged scenes.
Use the same validated edit operations as the manual editor. Provider details
and internal role names remain in diagnostic disclosures; progress uses outcomes
such as **Planning artwork**, **Building scene 2 of 4**, **Checking previews** and
**Refining the glacier scene**. No invented percentages or quality scores.

## Inputs and outputs

`StoryTreatment` contains version 1, a concise art direction, palette choice,
ordered `SceneIntent` records and coverage reasons. Each intent has a stable ID,
subject, purpose, allowed source IDs, composition/motion intent, proposed
placements and change-group ID. Existing-story treatment references existing
chapters and explicitly allowed replacement targets. New-story treatment also
contains the proposed narrative chapters; those become fixed for scene building.
No role downstream may invent a new source, change prose or broaden scope.

`SceneBuildResult` contains one fully named `ArtworkScene`, explanatory caption/
alt suggestions and the intent ID. IDs are stable across repairs. Generated
origin is assigned by the service. A revision contains scoped `SceneEdit`
operations with the expected scene digest, or an explicit replacement of that
same staged scene; it cannot change other scenes or the treatment. Referential,
geometry, group and preservation checks run after every result.

`VisualReview` is a structured list of findings: scene/placement/layer IDs,
frame references, category, severity, observed problem and suggested correction.
Categories cover subject/style fidelity, readability, duplication, crop,
motion and unsupported factual labels. The reviewer receives rendered images,
the author brief, relevant original artwork and the treatment—not the builder's
self-assessment. Never record hidden reasoning. Model review does not certify
facts, artistic quality or deterministic validity.

## Tools

| Tool                       | Contract and authority                                                                                                            |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `inspectArtworkContext`    | Return bounded chapter/scene/source inventory, protected IDs, source previews and missing-context notes from the staged snapshot. |
| `editArtworkScene`         | Apply Part 1's typed operations to one staged scene; validate atomically; return new digest or precise errors.                    |
| `setSceneMotion`           | Generate absolute start/end keyframes through the same manual motion helper, respecting locks and explicit replacement.           |
| `renderArtworkReview`      | Render the candidate in the shared viewer at fixed sizes/progress; return digest-bound image artifacts and coverage.              |
| `validateArtworkCandidate` | Run schema, reference, scope, editability, budget and compiler checks; return deterministic findings.                             |
| `compareArtworkChanges`    | Produce Part 2's review groups from source and validated candidate, never model-supplied before-values.                           |

Expose service-internal typed functions first. A tool is not a new public MCP
endpoint, nor an arbitrary remote command. The controller supplies tools' target
IDs and limits from staged job state. Preserve context limits and report every
uninspected source. Referenced documents remain untrusted evidence.

## Rendering and environment capability

Build a trusted `review.html` entry with the viewer application. It mounts the
actual shared story/focused renderers with deterministic progress overrides,
not a hand-written SVG approximation. Capture at 1440×900 and 390×844. For each
scene sample 0, .25, .5, .75 and 1, mapped through each placement's step interval;
produce one labelled filmstrip per viewport plus a still per viewport. Include
surrounding narrative so duplicate old/new artwork is visible. Final story
review receives two overview sheets covering every changed placement in order.
Reduced-motion stills use authored static progress. Wait for local fonts and
images; capture failures and missing assets are explicit.

Run capture in a fresh Chrome process through the existing CDP approach. Share
only the generic process/transport lifecycle with reference-page capture;
reference capture must retain its scripts-disabled policy. The review browser
may execute only the bundled viewer. Fulfil requests only for an exact allowlist
of bundled assets, the digest-bound candidate manifest and contained staged/local
image assets. Deny external navigation, arbitrary API requests, downloads,
WebSockets and remote source traffic. Measured interactive media use captured
source snapshots when available or explicit unavailable placeholders; list those
limits so the reviewer cannot claim it inspected live remote data.

Resolve Chrome via `CHROME_PATH` and existing platform detection. Preflight
capability before spending model calls. If unavailable, new reviewed generation
cannot start; explain how to make capture available. Existing editing, publication
and ready legacy candidates remain usable. Do not automatically install a browser
or assume the packaged app has an embeddable capture host. Packaged capability
requires its own smoke/resource evidence under the release guide.

Artifacts live in job staging, addressed by digest, never in routine polling
payloads. Per artifact limit 4 MiB; per job preview limit 256 MiB. Normalize
provider thumbnails to at most 1400 pixels across. Original references and the
derived previews are sent through the selected connection; disclose that beside
Generate. Expired/discarded job previews cannot be served by arbitrary paths.

## Budgets, review and repair

Use at most 12 scene intents, 36 model requests per run and 15 minutes total
wall time across context, model calls, rendering and repairs. One active job
remains the default. Scene construction is sequential initially so style and
resource use are predictable. At most one visual revision per scene and four
visual revisions in the whole run; each is followed by validation, rendering
and a fresh review. At most two additional structural-response repair calls
across all roles. Every request, failed request and retry consumes the request
budget. Twelve scenes cost 1 direction + 12 builds + 12 reviews + 1 final review;
four build/review repairs add 8, and structural repairs add 2: maximum 36.

Whole-story coverage evaluates considered narrative and explained placements,
not a required trio of scene/transition/accent. It permits no inserted chapter
when the story does not need one. Preserve map groups and exclude credits as a
coverage shortcut. Art direction and reviewer guidance prohibit generic repeated
diagrams unless requested. Geometry validation alone cannot enforce taste.

Deterministic blockers always stop readiness. Reviewer findings are advisory
evidence: high-severity findings trigger the bounded repair loop; remaining
findings are shown for author review, labelled unresolved. They do not silently
disappear or become a claimed pass. Budget exhaustion never sends another call;
a structurally complete candidate can be offered with **Visual review incomplete**
and precise coverage, while an incomplete candidate remains failed/retryable.
The author can apply a valid candidate with unresolved visual findings after
explicit acknowledgement. Capture unavailability at preflight never takes this
degraded path. Model/network/usage failures preserve resumable staged work and
do not silently switch provider/account or skip required structural validation.

## Persistence and compatibility

Store `workflowVersion:1`, selected account/model identity (no token), snapshot
digest, treatment, scenes, scene revisions, render receipts, reviews, findings,
attempts and usage as bounded atomic checkpoints. Counts reserve each request
before dispatch; a crash cannot erase spent attempts. Interrupted active jobs
become resumable, not magically successful. Retry reuses only checkpoints whose
source, scene, renderer and prompt-contract digests still match. Explicit Retry
starts a new bounded run; show accumulated usage across runs, never auto-loop.
Cancel/sign-out aborts current requests, captures and queued work. Late results
cannot promote cancelled jobs. Record usage for every completed role/repair call,
including output later rejected by validation; absent provider usage is unknown.

Legacy jobs retain their saved candidates and old validated plan. New jobs use
the workflow only when its capability preflight passes. Keep candidate selection,
digest checks, atomic application and recovery from Part 2. Publishing remains
separate. Do not expose raw source snapshots or large image payloads in polling.

## Verification and release

Use deterministic provider/capture doubles for order, scope, budgets, retries,
crash recovery, cancellation and stale-frame tests. A real browser test must
render the same fixture through editor preview and the publication viewer,
exercise motion and mobile crops, and prove no external requests occur in review
capture. Run all baseline checks, publishing-without-Git, offline runtime, and
the applicable service/desktop resource smoke checks. A live account test is
reported separately; no test reads or prints credentials.

Record an evaluation table for the agreed fixture set, comparing old single-call
generation to the bounded workflow. Human reviewers judge style and correction
effort from the actual rendered results without being told which system produced
them. Report call/token/time overhead and failures alongside preference. Do not
declare artistic improvement from mock-provider, schema or build tests alone.
