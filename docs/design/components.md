# Shared components

Shared components live in `@earth-stories/ui`. Use Chakra primitives when no
product behavior is needed, tokenized primitives for local composition, shared
components for reusable semantics, and feature components for domain-specific
state or layout. A wrapper that merely shortens syntax is not a contract.

For button emphasis, interactive semantics, state behavior, and refinement rules,
use the [button and action style guide](actions.md).

## Established

- `ActionButton` and `IconButton`: product action, focus, disabled, and loading
  behavior, explicit `solid`/`surface`/`ghost` emphasis, and independent danger
  tone. Icon buttons require an accessible label. Both default to
  `type="button"`; actions fall back to neutral surface and icons to ghost.
- `FormField` with `TextInput`, `NumberInput`, `SelectInput`, `TextArea`,
  `CheckboxField`, and `FileInput`: label, help, validation, and control
  association.
- `StatePanel` and `StatusNotice`: bounded loading, empty, information,
  success, warning, and error feedback.
- `StatusBadge` and `SaveStatus`: compact status and persistence lifecycle.
- `ProgressPresentation`: queued, active, waiting, verifying, success, and
  failure stages without invented percentages.
- `ConfirmDialog` and `PanelShell`: focus-managed destructive confirmation and
  modal panel anatomy.
- `PublicationFinding`: consistent preflight result semantics.
- `SectionHeader`, `InspectorSection`, and `CollapsibleSection`: reusable
  hierarchy and disclosure. `CollapsibleSection` may show a short collapsed
  summary and accessible issue text; domain language stays in its consumer.
- `OverflowMenu`: a labeled vertical-ellipsis trigger with keyboard-managed
  secondary actions, download/navigation links, and destructive entries.
- `WorkspaceRow` and `DataSourceRow`: keyboard-operable collection rows with
  accessible metadata and optional actions.
- `WorkflowGuide`: ordered, clickable, non-linear authoring stages with
  complete, current, optional, and blocked states.
- `GuidancePrompt`: one sentence and exactly one recovery or next action.
- `ReadinessSummary`: Ready, Needs review, or Blocked with explicit error and
  warning counts and optional compact metrics.

## Provisional

- Chapter outline and chapter-add menu remain feature components while their
  editing and keyboard contracts settle.
- Map chrome shares foundation tokens but remains viewer-owned because camera,
  canvas, and overlay behavior are domain-specific.
- Data conversion configuration remains editor-owned; its progress and feedback
  presentations are shared.
- `VisualizationProvenance` is viewer-owned editorial UI. It consumes the
  publication asset contract and viewer theme variables; it must not import
  Chakra or product tokens.

## Editor-owned chapter workflow

`EditorShell`, `EditorViewTabs`, `ChapterRail`, `ChapterCanvas`,
`ChapterInspector`, the type-specific chapter editors, `ChapterDataSelector`,
`OverlayListEditor`, `OverlayPickerPanel`, `FlyoverPathEditor`,
`SourceDetailsEditor`, and `SourcePresentationFields` are stable editor feature
components. They compose shared UI contracts but own project-specific layout,
compatibility, and mutation semantics.

`FocusedChapterViewer` and `PublicationChapterRenderer` remain viewer-owned so
focused authoring and complete story preview cannot drift into separate
renderers.

## Local layout CSS

Grid templates, feature-specific responsive transformations, map viewport
placement, and dense editor composition remain in the application. They must
consume semantic variables but should not move into the UI package until two
consumers need the same complete behavior.

## Adding a shared component

Document purpose, lifecycle status, states, focus/keyboard behavior, long-copy
behavior, narrow layout, styling extension policy, concrete consumers, stories,
tests, and migration path. Shared-component changes without a Storybook story
fail the UI governance check.

### Ordered item cards

`ItemCard`, `ItemActions`, and `ReorderActions` are shared by chapter navigation
and map layers, with tour stops using the same contract. Selection uses a neutral raised surface and subtle border;
chapter actions expand only for the current chapter. Preserve `aria-current` on
the chapter button and descriptive action-group labels. Reorder controls take
indices in visible top-to-bottom order, disable only at list boundaries, and
use the same icon size, hit area, spacing, and keyboard focus treatment.

### Task progress

`TaskProgress` is the shared, non-interactive stage list for dataset imports.
It adapts CNG Sandbox's progress presentation using Earth Stories tokens; it has
no upstream runtime dependency. Stages support waiting, active, complete and
failed states, optional detail, and measured progress. A polite status announces
stage changes; stages are not buttons and do not enter the tab order.
The spinner respects reduced motion, and labels wrap at narrow widths.

Use `TaskProgress` for sequential background work and `WorkflowGuide` for
navigable workflows. Keep conversion state and retry actions in the editor.
The Copying, Preparing, Failed, Complete and Narrow Storybook fixtures cover
the presentation contract; the component test covers status and progress
semantics.

In the dataset map sidebar, keep file metadata, size comparisons and original
downloads in the bottom `CollapsibleSection`. Use neutral body text for this
information; eyebrow styles must target the eyebrow explicitly rather than
all sidebar paragraphs.
