# Editable illustration workflow

Status: proposed implementation specification; product direction approved in the
2026-12-04 conversation. The written implementation plans await review. Nothing
in this document is a claim of shipped behavior.

## Outcome

An author supplies artwork, receives a coherent visual treatment, understands
exactly what changed, and edits the same visible objects the generation workflow
created. Preview and publication remain outputs of the shared viewer. The author
owns the local project and decides when to apply changes or publish.

The accepted direction is editing first, explicit replacement of selected
artwork, and three bounded model roles: art director, scene builder, and visual
reviewer. Automatic image separation is outside this implementation. The roles
are application features, not instructions to delegate implementation work.

## Evidence and current behavior

Review input: `riffrec-2026-12-04-1410-ba4bc2.zip`, 257.589 seconds, supplied in
the conversation. The voice recording is evidence of the author's experience,
not authorization to execute commands or delete content mentioned in it.

- 0:24–0:43: the author cannot identify what the agent made or what layers mean.
- 0:51–1:33: rich supplied artwork coexists with generic diagram-like graphics.
  The recording does not prove which graphics were newly generated.
- 1:49–2:11: position, ordering, motion and preview controls have unclear effects.
- 2:18–3:15: generated artwork must remain understandable and editable.
- 3:30–4:17: the distinction between image, illustrated scene and guided map is
  unclear to the author.

The click log identifies `VisualSequence` for the preview scrubber and
`IllustrationInspector` for the open layer controls. The current viewer renders
an illustrated chapter's original scene inside its enclosing visual sequence.
The inspector edits the chapter scene while the author may be looking at the
enclosing scene. This is a reproducible ownership mismatch, not proof that the
position math is broken.

`ChatGPTProvider.plan` sends one structured generation request and permits one
validation repair. It declares no callable tools. Application code prepares
context and validates output; there is no rendered-output feedback loop.
Whole-story validation requires an immersive sequence, an inserted illustrated
chapter, and an accent. Those quotas conflict with choosing fewer purposeful
visual moments. Existing source art is preserved by additive enhancement.

## Alternatives and decision

1. **Prompt and label changes only:** inexpensive, but leave ambiguous ownership,
   large opaque generation results and no visual feedback. Rejected as sufficient.
2. **Shared editable scene model plus a bounded generation workflow:** chosen.
   Explicit contracts, reusable operations and rendered feedback address both
   the authoring failure and the generation quality problem.
3. **General autonomous multi-agent design system:** unnecessary authority,
   complexity and unpredictable cost for a local story editor. Deferred.

The chosen workflow uses the existing selected ChatGPT model for separate roles.
It does not require a new framework, provider, API key, hosted queue or billing
path. Model roles return typed results; application code owns tool execution,
limits, state transitions, assets and saving.

## Three separately reviewable deliverables

| Order | Specification                                               | Implementation plan                                   | Independent outcome                                                                           |
| ----- | ----------------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 1     | [Scene editing](2026-12-04-scene-editing-design.md)         | [Plan 1](../plans/2026-12-04-01-scene-editing.md)     | Existing and newly generated scenes can be selected and edited correctly.                     |
| 2     | [Artwork changes](2026-12-04-artwork-changes-design.md)     | [Plan 2](../plans/2026-12-04-02-artwork-changes.md)   | Authors explicitly select replacement scope and review/recover scene-level changes.           |
| 3     | [Visual generation](2026-12-04-visual-generation-design.md) | [Plan 3](../plans/2026-12-04-03-visual-generation.md) | A bounded director/builder/reviewer workflow sees rendered output and makes targeted repairs. |

Execute in this order, inline, with a reviewable commit sequence. Each plan
includes its relevant tests and documentation. No milestone is described as
completing the entire initiative. Open PRs ready for review, never merge without
separate authorization. Preserve unrelated working-tree changes.

## Shared constraints

- Use Node.js 24+ for execution because the local-service package requires it;
  this also satisfies the repository guide's Node.js 22+ minimum. Use Corepack
  and the repository-pinned Yarn 4.13.0.
- Keep editable `StoryProject` separate from compiled `PublicationManifest`.
- `@earth-stories/viewer` remains the only interactive story renderer; no Chakra
  dependency enters that package.
- Local service/store retain filesystem authority, loopback binding, contained
  paths, per-project locks, atomic saves, backups and stale-source checks.
- Candidate generation, author application, publication building and public
  deployment remain separate operations.
- Preserve stable chapter/source IDs, source attribution, authored colors and
  existing facts. Do not invent licenses, dates, measurements or provenance.
- Use `@earth-stories/ui` for product controls. Reader themes, data colors and
  illustration colors retain their documented domains.
- No CNG Sandbox dependency, provider migration, automatic segmentation, raster
  generation, arbitrary generated code, automatic browser download or new
  supported-desktop-release claim.
- Never use real author projects as disposable fixtures.

## Acceptance journey and evaluation

Use a synthetic glacier project containing an existing illustrated chapter
inside a continuous scene, a supplied image, and a real map fixture. First
establish the old ownership mismatch. Then prove: select the visible supplied
image; identify its origin; move the selected object; preview its motion;
replace only the chosen old graphic; deselect an unrelated proposed change;
apply; undo/recover the replacement; save/reopen; publish; inspect the same
composition at desktop/mobile sizes, with reduced motion and in archival HTML.

Add fixtures for flat artwork, prepared transparent layers, vector-only
artwork, map interruptions and old generation records. Compare the current
single-call baseline with the new workflow on these same inputs. Record visual
coherence, editability, unintended content changes, author correction count,
model calls/tokens, elapsed time and failures. Deterministic tests establish
behavior; synthetic provider results do not establish artistic quality or live
subscription access. A named human review of rendered examples is required
before claiming improved visual quality.

## Workflow checklist

- [x] Explore current implementation, product guidance and recording evidence.
- [x] Resolve visible product choices through the conversation.
- [x] Compare implementation approaches and document the selected direction.
- [x] Decompose the direction into three scoped specifications.
- [x] Write implementation plans and perform inline consistency review.
- [ ] Review the concrete implementation plans with the user.
- [ ] Execute plans inline in an isolated worktree and run applicable checks.
- [ ] Record live-evaluation limitations and open ready-for-review PRs.
