# Buttons and clickable elements

This is the product action style guide and the required reference for agents
changing interactive UI. It defines hierarchy, appearance, behavior, and where
refinements belong. The editor action migration is recorded in the [control inventory](action-inventory.md).
Use that inventory to review assignments and intentional native/reader exceptions.

Use the existing design-system [source-of-truth order](README.md#source-of-truth-order).
These rules apply to editor and workspace chrome. Reader controls follow the
same semantic and accessibility rules but use reader theme variables and
viewer-owned components, never Chakra or product palette imports. Authored map
and chart colors must not determine button colors.

## Choose meaning before appearance

First decide whether the element performs an action, navigates, selects a value,
or discloses content. Then choose its emphasis. **Primary is a priority, not a
synonym for clickable.** Most controls in a map editor should be secondary or
tertiary.

| Role                       | When to use                                                                                                            | Appearance                                                                                                                                           | Current implementation                                                                                    |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Primary                    | The single next step that completes or advances the active workflow: Create story, Publish, Install tools and continue | Filled `action.primary`, `action.onPrimary` label; `action.primaryHover` on hover                                                                    | `ActionButton variant="solid"`                                                                            |
| Secondary                  | A visible alternative or repeatable supporting action: Save, Preview, Add layer, Choose a file, Replace layer          | Raised neutral surface, `fg` label, `border` boundary, subtle elevation; subtle surface and emphasized border on hover                               | `ActionButton variant="surface"`                                                                          |
| Tertiary                   | Low-emphasis utility or dismissal: Cancel, Edit details, Reset to shared defaults                                      | Transparent background, `fg.muted` label; neutral emphasized surface and readable text on hover                                                      | `ActionButton variant="ghost"`                                                                            |
| Destructive                | Removes or irreversibly changes an object: Delete story, Remove source                                                 | Quiet entry point in a row/menu; danger text with a clear verb. Strong danger fill only for the final destructive confirmation                       | `ActionButton tone="danger" variant="ghost"` for entry; `solid` for final confirmation in `ConfirmDialog` |
| Icon action                | A familiar compact utility: Close, More options, Move layer up/down                                                    | Usually tertiary; secondary when a persistent boundary is needed over content                                                                        | Shared `IconButton`, explicit `variant`, required `label`                                                 |
| Navigation link            | Opens a destination, document, or download URL                                                                         | Readable link text with an underline in prose; visible hover and keyboard focus. Use a secondary button-shaped link only for a prominent destination | Semantic `<a href>`; no dedicated shared LinkButton contract yet                                          |
| Selection or toggle        | Chooses a view, tab, layer visibility, or setting                                                                      | Neutral unselected state; `selection` and an explicit indicator for the selected state. Selected is not primary-action orange                        | Established tabs, checkbox/select, or feature-owned pressed-button contract                               |
| Disclosure or menu trigger | Opens Layer settings, advanced fields, or an action menu                                                               | Usually tertiary with a directional chevron or ellipsis; secondary when it is a standalone labelled control                                          | `CollapsibleSection`, native `details/summary`, or an established menu component                          |
| Clickable row/card         | Selects or opens a story, chapter, or source                                                                           | Neutral row, subtle hover, selection indicator and focus boundary. Do not fill the entire collection with primary actions                            | `WorkspaceRow`, `DataSourceRow`, or the established chapter rail                                          |

Role names in this guide are not new component props. Do not write
`variant="primary"`, `variant="secondary"`, `variant="tertiary"`, or
`variant="danger"` without first implementing a shared contract.

### Emphasis and grouping

- Use at most one filled primary action in the active task area. A dialog is
  its own task area; the dimmed page behind it does not compete with its action.
  A dense inspector section is not automatically a separate task area.
- While a modal is open, demote its page-level entry action to secondary so it
  does not compete visually through the backdrop. Restore it on dismissal.
- Zero primary actions is valid. A list of layers or data sources usually needs
  neutral actions, not a grid of orange buttons.
- Choose by context: Add layer can be the main action in an isolated empty
  state, but is secondary in an inspector beside a map. Do not duplicate filled
  calls to action in the canvas and inspector.
- In a modal footer, place dismissal first and the commit action last in DOM
  and visual order. Keep destructive confirmation visually distinct. Cancel is
  normally tertiary; a neutral secondary Cancel is acceptable for destructive
  confirmation when it makes the safe exit easier to find.
- A toggle with `aria-pressed` keeps a fixed label. If the label changes to the
  next action (Enable motion / Turn motion off), use an ordinary button instead.
- Use an 8px gap within an action group and 12px between groups, through the
  shared spacing scale. Keep adjacent controls the same height. Separate Delete
  from routine editing actions; do not make it the default focused action.
- On narrow layouts, wrap or stack groups in DOM order. Full width is a layout
  choice, not a new variant. Preserve labels and reachable dismissal; do not
  shrink text or turn every action into an unexplained icon.

## Visual contract

The executable owners are [tokens.ts](../../packages/ui/src/tokens.ts),
[theme.ts](../../packages/ui/src/theme.ts), and the shared components in
[`@earth-stories/ui`](../../packages/ui/src/index.tsx).

| Property        | Standard                                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Minimum heights | `sm`: 36px for dense inspector utilities; `md`: 40px default; `lg`: 44px for workspace and touch-oriented actions                                            |
| Shape           | Shared `control` radius (8px); do not invent pill buttons for ordinary actions                                                                               |
| Type            | Product font, shared small text style and semibold weight; sentence case                                                                                     |
| Label           | A concrete verb and object where needed: Add layer, Save story, Remove source. Avoid Submit, OK, or icon-only ambiguity                                      |
| Icons           | Phosphor, consistent weight, normally 16–20px; optional leading icon plus label. Chevron belongs at the trailing edge of disclosure triggers                 |
| Spacing         | Use recipe padding and icon/label gap. Do not restyle padding per screen to simulate another variant                                                         |
| Width           | Content-sized by default; allow readable wrapping for long labels. Reserve full width for an intentional stacked layout                                      |
| Focus           | Shared 2px `focus.ring` outline with 2px offset; visible on every surface, including selected and danger controls                                            |
| Motion          | Shared fast transition; no layout shift. Honor reduced motion, including suppressing hover/press transforms                                                  |
| Hit area        | Use 44px controls in touch-oriented contexts. Compact desktop controls must retain a usable target and spacing; do not make the icon glyph itself the target |

The previous foundations guide said 32px compact controls; the implemented button
recipe uses 36px. This guide adopts 36px for buttons; the general
`density.compactControl` token remains 32px for other compact controls and is
not the button size contract. A future button size change must update the shared
recipe, foundations, and stories together.

Secondary buttons use neutral text, not orange text on white by default. Primary
orange belongs to the action hierarchy; danger colors belong to destructive
meaning. Selected, focused, disabled, and loading are separate states, not extra
visual variants.

## State and interaction contract

| State         | Required behavior and treatment                                                                                                                                             |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rest          | The role remains identifiable without hovering. Tertiary controls still look operable in context                                                                            |
| Hover         | Change the shared surface/text treatment without changing dimensions. Never rely on hover to reveal the only way to perform an essential action                             |
| Pressed       | Brief shared active treatment; no movement that changes the hit target. A persistent toggle uses `aria-pressed`, not an active CSS pseudo-class alone                       |
| Focus-visible | Keep the shared ring; no `outline: none` without an equivalent. Focus must remain visible inside scroll containers and dialogs                                              |
| Disabled      | Use native `disabled` for unavailable buttons. Retain readable intent, suppress hover/press actions, and explain unmet requirements nearby when they are not obvious        |
| Busy          | Use `loading` and a meaningful loading label; prevent duplicate submissions and keep geometry stable. Announce progress in the workflow, not solely through a spinner       |
| Error         | Preserve the action label and show the actual error nearby. Offer a retry when valid; do not leave a permanent busy or disabled control after failure                       |
| Selected      | Expose `aria-current`, `aria-selected`, `aria-pressed`, or a checked value as appropriate, plus a visible indicator that is not color alone                                 |
| Destructive   | State what is removed and whether recovery exists. Use confirmation for irreversible or high-impact changes; reversible low-impact edits may use immediate action with undo |

A disabled link is not an ordinary link with muted CSS. Remove the action or
render non-interactive explanatory text. Use `aria-disabled` only when a control
must remain discoverable, and explicitly prevent keyboard and pointer activation.
Do not rely on a tooltip as the sole explanation for a disabled control.

### Semantics and keyboard behavior

- Use `<button type="button">` for actions and `<button type="submit">` only for
  intended form submission. Specify `type` on shared action and icon buttons.
- Use `<a href>` for navigation so opening in another tab, copying the address,
  and browser navigation work. Do not use clickable `div`/`span` elements or
  buttons that merely imitate links.
- Give icon-only actions a specific accessible name such as “Move Rivers up.”
  Hide decorative icons from assistive technology. Tooltips supplement names;
  they do not replace them.
- Prefer native `details/summary` or established disclosures. Custom disclosures
  need `aria-expanded` and a relationship to their controlled content.
- Menu triggers expose their expanded state and menu semantics; menus support
  keyboard movement, Escape, and focus return. Tabs use their established tab
  keyboard model. Do not add `role="menu"` to a simple list of navigation links.
- Do not nest buttons or links inside another button/link. A clickable row with
  actions uses sibling targets and a clear primary destination.
- Closing an approval dialog is not implicit consent or cancellation of a job.
  Name cancellation explicitly and preserve a route back to pending work.

## Earth Stories examples

| Surface                  | Recommended hierarchy                                                                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Workspace                | Create story primary; Open existing story secondary; row overflow tertiary                                                                                   |
| Editor toolbar           | Publish primary; Save and Preview secondary; overflow tertiary                                                                                               |
| Map inspector            | Add layer secondary; visibility a checkbox/toggle; reorder and settings tertiary icon/disclosure controls; reset tertiary                                    |
| Data chooser             | Choose file and inspect/connect actions secondary; source selection rows secondary; once a choice needs confirmation, only that confirmation becomes primary |
| Preparation approval     | Install tools and continue primary; Cancel preparation tertiary; Close dismisses. Show capability name and download disclosure                               |
| Destructive confirmation | Named Delete/Remove action uses the shared danger treatment; Cancel neutral; focus starts on a safe control                                                  |
| Published reader         | Navigation uses reader-themed links; map controls remain viewer-owned, with accessible labels and visible focus                                              |

These are the target rules for refinement, not a claim that each current screen
has already been migrated.

## Implementation and refinement workflow

Use explicit existing variants in new and touched product controls:

```tsx
<ActionButton type="submit" variant="solid" loading={saving}>
  Save changes
</ActionButton>
<ActionButton type="button" variant="surface" onClick={addLayer}>
  Add layer
</ActionButton>
<ActionButton type="button" variant="ghost" onClick={dismiss}>
  Cancel
</ActionButton>
<IconButton type="button" variant="ghost" label="Move Rivers up" onClick={moveUp}>
  <ArrowUp aria-hidden="true" size={16} />
</IconButton>
```

The first example is the commit action in a focused form; toolbar Save remains
secondary. Always make the context explicit in review.

1. Inventory the touched controls: semantic element, purpose, emphasis, current
   component, and required states. Identify the one primary action, or state why
   the area needs none.
2. Reuse the shared component and explicit variant. The `ActionButton` fallback is neutral `surface`; explicit variants still
   make intent reviewable. `IconButton` defaults to `ghost`. Both default to
   `type="button"` so a utility cannot accidentally submit its enclosing form.
3. Refine reusable appearance in `theme.ts`, tokens, or the owning shared
   component. Application CSS may own placement, width, and grouping, but must not
   override shared button colors, borders, shadows, focus, or typography through
   selectors such as `.data-panel button` or `.project-data-item button`.
4. When migrating a raw button, remove or narrow the old CSS rule so it no longer
   restyles the shared component. Keep native buttons for specific feature
   interactions only when their complete styling/keyboard contract is documented.
5. If an existing contract cannot express the need (for example, a button-shaped link), add it centrally with stories before
   spreading local overrides. Do not introduce undocumented props or an unrelated
   button library.
6. Update the guide and executable examples together when changing a rule. Use
   [Product UI / Actions](../../packages/ui/src/Components.stories.tsx),
   [product patterns](../../packages/ui/src/Patterns.stories.tsx), and
   [dialogs](../../packages/ui/src/Structure.stories.tsx) as starting fixtures.
7. Verify the composed screen as well as the isolated component. Check rest,
   hover, focus, disabled, busy, long labels, selected/destructive states where
   relevant, 390px and desktop layouts, keyboard navigation, and reduced motion.
   Use the repository's normal UI checks and relevant tests/builds; report limits.

### Adoption and exceptions

- Editor actions use explicit shared variants; danger is an independent `tone`.
  `ActionButton` and `IconButton` own neutral defaults and safe button semantics.
- Menu entries, workspace/chapter rows, tabs, and the brand destination retain
  native controls with documented neutral treatments. Their layout and keyboard
  behavior are not ordinary action-button variants. See the complete inventory.
- Reader controls remain viewer-owned. Playback, date/speed choices, and motion
  switches use reader surfaces and explicit selection indicators; image and chart
  targets preserve their authored visual content.
- Native selects, file pickers, checkboxes, ranges, video controls, MapLibre
  controls, and the development-only recording plugin retain their respective
  platform/library contracts. Do not force them into action buttons.
- Button-shaped navigation has no dedicated shared component yet. Use a real
  link and add a shared contract when needed; do not simulate it with a button.
- `ActionStates` in Storybook demonstrates emphasis, danger, selection, disabled,
  loading, icon, and long-label states. Keyboard, hover, narrow-layout, and reduced
  motion verification also belongs in the composed browser experience.

Refine a coherent surface at a time. Check form behavior, keyboard semantics,
local CSS cascade, and reader/product ownership when changing assignments.

## Field and text spacing

- Standard text inputs and adjacent actions share a 40px minimum height. Inputs
  use 8px vertical and 12px horizontal padding, 14px text, and 20px line height.
  Text areas grow with content; color/range/checkbox controls keep their own shapes.
- Use an 8px label/control/hint gap, 12–16px between related fields, and 20px
  section padding. One container owns each gap; do not combine field margins with
  the parent's grid gap. Inspector headings use the section gap without extra margins.
- Keep formatting toolbars attached to their text areas inside a single control
  group. Space the label and hint outside that group.
- Dialog bodies own their outer padding. Nested panels must not add a second inset.
  Status badges fit their text with real vertical padding rather than stretching
  across the entire form.
- Inspect composed desktop and narrow screens, including open dialogs, long labels,
  empty/filled fields, disabled actions, and expanded sections. The
  `Components/Forms/FormRhythm` fixture records the shared field/action pattern.

### Dataset list actions

`DataSourceRow` reserves a fixed actions column beside its name, format, storage,
and usage cells. Name and View open the dataset; usage is a separate disclosure.
Use `OverflowMenu` for secondary actions, including Edit details, Download
original, and Delete dataset or Remove connection. The menu uses Chakra's menu
keyboard behavior (arrows, Escape, focus return) and the shared icon trigger.
Never nest interactive controls inside the name target. Keep menus visible at
rest and column widths identical regardless of available actions. At narrow
widths, metadata stacks while View and the menu stay beside the name.

Original download is a download link, never a viewer action. Shared library
removal opens `ConfirmDialog`; known story references instead show a usage panel
with story links. Service-side reference checks remain authoritative even when
some stories could not load. Story-owned sources offer Manage in story, and
catalog examples are read-only. The `DatasetActions` Storybook fixture covers
long names, used and unused data, local downloads, and remote connections.

Upload cancellation uses `ConfirmDialog` with a specific destructive action
(**Cancel upload and remove files**) and `cancelLabel="Keep uploading"` for the
safe alternative. The latter dismisses the confirmation without cancelling the
batch. During cleanup both actions are disabled; a cleanup failure offers retry,
with **Back** returning to the stopped batch. The `CancelUpload` Storybook fixture
covers this label distinction. Existing confirmations retain **Cancel** by default.

Story rows use the shared `WorkspaceRow`: title, description and a single chapter
count with the last-updated date, followed by **Open** and a fixed-width overflow
menu. The menu holds **Rename**, **Show project folder** when available, and
**Remove story…**, separated as a destructive action. Removal still requires
confirmation and moves the story to local trash. Unreadable stories disable
opening/renaming while retaining repair and removal actions. Bundled examples
use **Use example** to create an editable copy; existing example copies open
normally. The `WorkspaceRows` Storybook fixture covers these states and narrow
layouts retain metadata while moving actions below the details.
