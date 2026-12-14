# Interactive control audit — PR #60

Point-in-time assessment and implementation: PR #60 (December 12, 2026).
This is a historical audit, not a living registry or an enforcement mechanism.
Use [the style guide](actions.md) for future changes. This inventory covers authored controls in
the browser editor, shared product UI, and the single reader used by preview and
publication. Each row represents a source control; repeated data rows, dates,
chapters, and menu options inherit that assignment. Labels in braces are dynamic.

Primary completes the current task; secondary supports it; tertiary is a utility
or dismissal. Danger is a separate tone. Selection has a neutral surface and a
persistent indicator, not primary orange. See [the style guide](actions.md).

## Context decisions

- Editor toolbar: Publish is primary; Save and Preview are secondary. Publish
  becomes secondary while data or publication dialogs are open. Inspector
  actions remain supporting or quiet even when their label says Create or Add.
- The workspace Add data entry becomes secondary while its dialog is open.
- Workspace creation, Add data dialogs, generation approval, and tool-install
  approval each have their own primary commit. Generated-result and generation
  form states are mutually exclusive. Destructive confirmation uses solid danger.
- Publication workshop: Build publication is primary; web publishing and exports
  are secondary steps. Workflow guidance remains secondary even when reporting
  an error; status color does not grant action priority.
- Native tabs, menus, rows, and disclosures retain their semantic/keyboard
  contracts. Chapter selection and keyboard focus have distinct indicators.
- Reader playback, date/speed selection, motion switches, navigation and image
  dismissal use publication variables. Charts and image targets keep authored
  rendering, with reader focus treatment. Atlas keeps its editorial square edges.

## Visual spacing review

Follow-up review at 1440px and 390px used the running browser editor and disposable
projects, including an editable copy of Edge of Ice. Checked empty and populated
fields, wrapped copy, disabled controls, selected rows, open sections, and dialogs.

| Surface                                | Findings and adjustments                                                                                                                      |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Workspace creation                     | Aligned title field and Create story at 40px; removed duplicate label spacing; Create story becomes secondary behind delete/settings dialogs. |
| Data library upload/connection dialogs | Matched field and action heights; background Add data becomes secondary while the dialog is open.                                             |
| Story settings                         | Replaced compounded field margins and grid gaps with a consistent 16px field rhythm; separated Labs actions.                                  |
| Prose and video inspectors             | Joined narrative toolbar to text area; normalized labels/hints and section spacing; badges fit their text.                                    |
| Populated image and map inspectors     | Checked long labels, replacement actions and expanded layer settings; removed compounded layer-card margins.                                  |
| Story data chooser                     | Removed double dialog-body padding; made connection fields consistent with shared fields; subdued background Publish.                         |
| Publication workshop                   | Kept Build publication primary and other outputs secondary; fixed stretched close button at narrow widths and separated status copy.          |
| Reader/editor canvas                   | Inspected populated prose/image and unavailable-map layouts; authored typography remains in its reader domain.                                |

All inspected screens stayed within the viewport at the tested widths. External
map rendering was unavailable in this browser run; map controls and the fallback
were visible, but this review does not establish imagery-rendering coverage.
The source-control inventory below covers remaining conditional controls; it is
not a claim that every remote-service or platform-specific state was rendered.

## Control inventory

### apps/editor/src/App.tsx

| Control                                                                   | Assignment          | Source                                      |
| ------------------------------------------------------------------------- | ------------------- | ------------------------------------------- |
| Back to editor                                                            | Secondary           | [2016](../../apps/editor/src/App.tsx#L2016) |
| Skip to story editor                                                      | Navigation link     | [2166](../../apps/editor/src/App.tsx#L2166) |
| Save                                                                      | Secondary           | [2171](../../apps/editor/src/App.tsx#L2171) |
| Preview                                                                   | Secondary           | [2179](../../apps/editor/src/App.tsx#L2179) |
| Labs                                                                      | Tertiary disclosure | [2355](../../apps/editor/src/App.tsx#L2355) |
| Enhance with AI                                                           | Secondary           | [2360](../../apps/editor/src/App.tsx#L2360) |
| Add illustrated scene                                                     | Secondary           | [2385](../../apps/editor/src/App.tsx#L2385) |
| Basemap and credits                                                       | Tertiary disclosure | [2539](../../apps/editor/src/App.tsx#L2539) |
| Undo artwork                                                              | Tertiary            | [2682](../../apps/editor/src/App.tsx#L2682) |
| Redo artwork                                                              | Tertiary            | [2690](../../apps/editor/src/App.tsx#L2690) |
| Cancel                                                                    | Tertiary            | [2819](../../apps/editor/src/App.tsx#L2819) |
| {discoveringConnection ? "Inspecting connection…" : "Inspect connection"} | Secondary           | [2888](../../apps/editor/src/App.tsx#L2888) |
| {" "} {dynamic label}                                                     | Secondary           | [2950](../../apps/editor/src/App.tsx#L2950) |

### apps/editor/src/ArtworkChangeReview.tsx

| Control                            | Assignment      | Source                                                    |
| ---------------------------------- | --------------- | --------------------------------------------------------- |
| Preview this change in the story ↗ | Navigation link | [220](../../apps/editor/src/ArtworkChangeReview.tsx#L220) |

### apps/editor/src/ArtworkInspector.tsx

| Control                                                | Assignment                     | Source                                                 |
| ------------------------------------------------------ | ------------------------------ | ------------------------------------------------------ |
| {shared ? "Stop shared editing" : "Edit shared scene"} | Secondary                      | [206](../../apps/editor/src/ArtworkInspector.tsx#L206) |
| Make a copy here                                       | Secondary                      | [216](../../apps/editor/src/ArtworkInspector.tsx#L216) |
| {Select group ${group.name}}                           | Secondary; selection indicator | [228](../../apps/editor/src/ArtworkInspector.tsx#L228) |
| {Select ${object.name}}                                | Secondary; selection indicator | [244](../../apps/editor/src/ArtworkInspector.tsx#L244) |
| {dynamic label}                                        | Tertiary                       | [307](../../apps/editor/src/ArtworkInspector.tsx#L307) |
| {dynamic label}                                        | Tertiary                       | [324](../../apps/editor/src/ArtworkInspector.tsx#L324) |
| Bring forward                                          | Tertiary                       | [520](../../apps/editor/src/ArtworkInspector.tsx#L520) |
| Send backward                                          | Tertiary                       | [534](../../apps/editor/src/ArtworkInspector.tsx#L534) |
| Replace motion                                         | Secondary                      | [563](../../apps/editor/src/ArtworkInspector.tsx#L563) |
| Duplicate object                                       | Secondary                      | [578](../../apps/editor/src/ArtworkInspector.tsx#L578) |
| Group selected objects                                 | Secondary                      | [601](../../apps/editor/src/ArtworkInspector.tsx#L601) |
| Ungroup {g.name}                                       | Tertiary                       | [623](../../apps/editor/src/ArtworkInspector.tsx#L623) |
| Remove selected objects                                | Quiet destructive              | [633](../../apps/editor/src/ArtworkInspector.tsx#L633) |
| Add label                                              | Secondary                      | [649](../../apps/editor/src/ArtworkInspector.tsx#L649) |
| Add shape                                              | Secondary                      | [658](../../apps/editor/src/ArtworkInspector.tsx#L658) |
| Add image                                              | Secondary                      | [667](../../apps/editor/src/ArtworkInspector.tsx#L667) |
| Beginning                                              | Tertiary                       | [698](../../apps/editor/src/ArtworkInspector.tsx#L698) |
| End                                                    | Tertiary                       | [706](../../apps/editor/src/ArtworkInspector.tsx#L706) |
| Scene settings                                         | Tertiary disclosure            | [715](../../apps/editor/src/ArtworkInspector.tsx#L715) |
| Use existing scene                                     | Tertiary disclosure            | [740](../../apps/editor/src/ArtworkInspector.tsx#L740) |
| Use selected scene here                                | Secondary                      | [757](../../apps/editor/src/ArtworkInspector.tsx#L757) |

### apps/editor/src/ArtworkLayerEditor.tsx

| Control                              | Assignment          | Source                                                 |
| ------------------------------------ | ------------------- | ------------------------------------------------------ |
| {scene.layers.length} artwork layers | Tertiary disclosure | [13](../../apps/editor/src/ArtworkLayerEditor.tsx#L13) |

### apps/editor/src/ArtworkRecovery.tsx

| Control                                                            | Assignment | Source                                                |
| ------------------------------------------------------------------ | ---------- | ----------------------------------------------------- |
| Retry artwork history                                              | Tertiary   | [109](../../apps/editor/src/ArtworkRecovery.tsx#L109) |
| {busy ? "Checking previous artwork…" : "Restore previous artwork"} | Secondary  | [131](../../apps/editor/src/ArtworkRecovery.tsx#L131) |
| Add previous scene as a copy                                       | Secondary  | [146](../../apps/editor/src/ArtworkRecovery.tsx#L146) |

### apps/editor/src/ArtworkVisualReview.tsx

| Control                  | Assignment          | Source                                                  |
| ------------------------ | ------------------- | ------------------------------------------------------- |
| Rendered review previews | Tertiary disclosure | [69](../../apps/editor/src/ArtworkVisualReview.tsx#L69) |
| Generation usage         | Tertiary disclosure | [80](../../apps/editor/src/ArtworkVisualReview.tsx#L80) |

### apps/editor/src/ChapterAddMenu.tsx

| Control                      | Assignment         | Source                                               |
| ---------------------------- | ------------------ | ---------------------------------------------------- |
| Add chapter                  | Secondary          | [58](../../apps/editor/src/ChapterAddMenu.tsx#L58)   |
| {icon} {title} {description} | Tertiary menu item | [216](../../apps/editor/src/ChapterAddMenu.tsx#L216) |

### apps/editor/src/ChapterCanvas.tsx

| Control                                            | Assignment | Source                                              |
| -------------------------------------------------- | ---------- | --------------------------------------------------- |
| Add a layer                                        | Secondary  | [81](../../apps/editor/src/ChapterCanvas.tsx#L81)   |
| Undo view change                                   | Tertiary   | [135](../../apps/editor/src/ChapterCanvas.tsx#L135) |
| {automaticFit ? "Use fitted view" : "Fit to data"} | Secondary  | [145](../../apps/editor/src/ChapterCanvas.tsx#L145) |
| Reset to saved view                                | Tertiary   | [159](../../apps/editor/src/ChapterCanvas.tsx#L159) |

### apps/editor/src/ChapterDataSelector.tsx

| Control            | Assignment | Source                                                  |
| ------------------ | ---------- | ------------------------------------------------------- |
| Change             | Secondary  | [31](../../apps/editor/src/ChapterDataSelector.tsx#L31) |
| Edit shared source | Tertiary   | [39](../../apps/editor/src/ChapterDataSelector.tsx#L39) |
| Choose data        | Secondary  | [55](../../apps/editor/src/ChapterDataSelector.tsx#L55) |

### apps/editor/src/ChapterRail.tsx

| Control                                                                                           | Assignment                                  | Source                                            |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------- |
| Story settings Title, theme, basemap and credits                                                  | Neutral native control; selection indicator | [58](../../apps/editor/src/ChapterRail.tsx#L58)   |
| {String(index + 1).padStart(2, "0")} {chapter.title // "Untitled"} {chapter.type} {dynamic label} | Neutral native control; selection indicator | [98](../../apps/editor/src/ChapterRail.tsx#L98)   |
| Move chapter up                                                                                   | Tertiary icon                               | [135](../../apps/editor/src/ChapterRail.tsx#L135) |
| Move chapter down                                                                                 | Tertiary icon                               | [145](../../apps/editor/src/ChapterRail.tsx#L145) |
| Duplicate chapter                                                                                 | Tertiary icon                               | [155](../../apps/editor/src/ChapterRail.tsx#L155) |
| Delete chapter                                                                                    | Quiet destructive icon                      | [164](../../apps/editor/src/ChapterRail.tsx#L164) |
| Story data Import or connect a source                                                             | Neutral native control; selection indicator | [184](../../apps/editor/src/ChapterRail.tsx#L184) |

### apps/editor/src/ChatGPTConnectionPanel.tsx

| Control                                                             | Assignment      | Source                                                       |
| ------------------------------------------------------------------- | --------------- | ------------------------------------------------------------ |
| {status?.accounts.length ? "Add account" : "Continue with ChatGPT"} | Secondary       | [206](../../apps/editor/src/ChatGPTConnectionPanel.tsx#L206) |
| Reconnect                                                           | Secondary       | [217](../../apps/editor/src/ChatGPTConnectionPanel.tsx#L217) |
| Cancel sign-in                                                      | Tertiary        | [228](../../apps/editor/src/ChatGPTConnectionPanel.tsx#L228) |
| Open sign-in window                                                 | Navigation link | [243](../../apps/editor/src/ChatGPTConnectionPanel.tsx#L243) |
| Check connection again                                              | Tertiary        | [250](../../apps/editor/src/ChatGPTConnectionPanel.tsx#L250) |

### apps/editor/src/DataLibraryPanel.tsx

| Control                                                | Assignment             | Source                                                 |
| ------------------------------------------------------ | ---------------------- | ------------------------------------------------------ |
| Edit details                                           | Tertiary               | [84](../../apps/editor/src/DataLibraryPanel.tsx#L84)   |
| {action}                                               | Secondary              | [93](../../apps/editor/src/DataLibraryPanel.tsx#L93)   |
| {Remove ${source.label} from the project data library} | Quiet destructive icon | [102](../../apps/editor/src/DataLibraryPanel.tsx#L102) |
| {${action}: ${example.title}}                          | Secondary              | [163](../../apps/editor/src/DataLibraryPanel.tsx#L163) |

### apps/editor/src/DataWorkspace.tsx

| Control                                             | Assignment                                  | Source                                              |
| --------------------------------------------------- | ------------------------------------------- | --------------------------------------------------- |
| Add data                                            | Neutral selection toggle                    | [327](../../apps/editor/src/DataWorkspace.tsx#L327) |
| Upload local file                                   | Neutral native control; selection indicator | [459](../../apps/editor/src/DataWorkspace.tsx#L459) |
| Connect source                                      | Neutral native control; selection indicator | [467](../../apps/editor/src/DataWorkspace.tsx#L467) |
| {addPending ? "Inspecting…" : "Inspect connection"} | Secondary                                   | [519](../../apps/editor/src/DataWorkspace.tsx#L519) |
| Cancel                                              | Tertiary                                    | [556](../../apps/editor/src/DataWorkspace.tsx#L556) |
| {addPending ? "Adding…" : "Add data"}               | Primary                                     | [563](../../apps/editor/src/DataWorkspace.tsx#L563) |
| Back to data                                        | Tertiary                                    | [666](../../apps/editor/src/DataWorkspace.tsx#L666) |
| Open story                                          | Secondary                                   | [680](../../apps/editor/src/DataWorkspace.tsx#L680) |
| {attaching ? "Adding…" : "Add to story"}            | Primary                                     | [733](../../apps/editor/src/DataWorkspace.tsx#L733) |

### apps/editor/src/DesktopDiagnosticsPanel.tsx

| Control                                                  | Assignment | Source                                                      |
| -------------------------------------------------------- | ---------- | ----------------------------------------------------------- |
| {busy ? "Exporting diagnostics…" : "Export diagnostics"} | Secondary  | [37](../../apps/editor/src/DesktopDiagnosticsPanel.tsx#L37) |

### apps/editor/src/DesktopToolsPanel.tsx

| Control                                                                            | Assignment        | Source                                                  |
| ---------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------- |
| Remove {capability} tools                                                          | Quiet destructive | [106](../../apps/editor/src/DesktopToolsPanel.tsx#L106) |
| {preparing ? "Preparing pinned tools…" : "Prepare this computer for offline work"} | Secondary         | [130](../../apps/editor/src/DesktopToolsPanel.tsx#L130) |

### apps/editor/src/EditorBrand.tsx

| Control                  | Assignment                     | Source                                        |
| ------------------------ | ------------------------------ | --------------------------------------------- |
| Return to your workspace | Tertiary workspace destination | [4](../../apps/editor/src/EditorBrand.tsx#L4) |

### apps/editor/src/EditorShell.tsx

| Control                                          | Assignment | Source                                          |
| ------------------------------------------------ | ---------- | ----------------------------------------------- |
| {expanded ? "Close expanded map" : "Expand map"} | Tertiary   | [83](../../apps/editor/src/EditorShell.tsx#L83) |

### apps/editor/src/EditorViewTabs.tsx

| Control        | Assignment                                  | Source                                             |
| -------------- | ------------------------------------------- | -------------------------------------------------- |
| {region.label} | Neutral native control; selection indicator | [46](../../apps/editor/src/EditorViewTabs.tsx#L46) |

### apps/editor/src/FlyoverPathEditor.tsx

| Control                        | Assignment        | Source                                                  |
| ------------------------------ | ----------------- | ------------------------------------------------------- |
| Add keyframe from current view | Secondary         | [36](../../apps/editor/src/FlyoverPathEditor.tsx#L36)   |
| Orbit preset                   | Secondary         | [48](../../apps/editor/src/FlyoverPathEditor.tsx#L48)   |
| Approach preset                | Secondary         | [59](../../apps/editor/src/FlyoverPathEditor.tsx#L59)   |
| Jump                           | Tertiary          | [120](../../apps/editor/src/FlyoverPathEditor.tsx#L120) |
| Move up                        | Tertiary          | [128](../../apps/editor/src/FlyoverPathEditor.tsx#L128) |
| Move down                      | Tertiary          | [139](../../apps/editor/src/FlyoverPathEditor.tsx#L139) |
| Recapture                      | Secondary         | [150](../../apps/editor/src/FlyoverPathEditor.tsx#L150) |
| Delete                         | Quiet destructive | [168](../../apps/editor/src/FlyoverPathEditor.tsx#L168) |

### apps/editor/src/GenerationProgress.tsx

| Control           | Assignment | Source                                                 |
| ----------------- | ---------- | ------------------------------------------------------ |
| Cancel generation | Tertiary   | [44](../../apps/editor/src/GenerationProgress.tsx#L44) |

### apps/editor/src/GenerationResult.tsx

| Control                                  | Assignment          | Source                                                 |
| ---------------------------------------- | ------------------- | ------------------------------------------------------ |
| Preview story ↗                          | Navigation link     | [65](../../apps/editor/src/GenerationResult.tsx#L65)   |
| {dynamic label}                          | Primary             | [73](../../apps/editor/src/GenerationResult.tsx#L73)   |
| Edit instructions                        | Secondary           | [99](../../apps/editor/src/GenerationResult.tsx#L99)   |
| {dynamic label}                          | Quiet destructive   | [108](../../apps/editor/src/GenerationResult.tsx#L108) |
| Your instructions                        | Tertiary disclosure | [176](../../apps/editor/src/GenerationResult.tsx#L176) |
| What AI changed                          | Tertiary disclosure | [184](../../apps/editor/src/GenerationResult.tsx#L184) |
| Original text changes ( {edits.length} ) | Tertiary disclosure | [268](../../apps/editor/src/GenerationResult.tsx#L268) |
| Sources used and unavailable             | Tertiary disclosure | [287](../../apps/editor/src/GenerationResult.tsx#L287) |

### apps/editor/src/GitHubConnection.tsx

| Control                       | Assignment        | Source                                                 |
| ----------------------------- | ----------------- | ------------------------------------------------------ |
| Connect GitHub                | Secondary         | [203](../../apps/editor/src/GitHubConnection.tsx#L203) |
| Continue on GitHub            | Navigation link   | [217](../../apps/editor/src/GitHubConnection.tsx#L217) |
| Cancel connection             | Tertiary          | [225](../../apps/editor/src/GitHubConnection.tsx#L225) |
| Install / select repositories | Navigation link   | [238](../../apps/editor/src/GitHubConnection.tsx#L238) |
| Create one on GitHub          | Navigation link   | [327](../../apps/editor/src/GitHubConnection.tsx#L327) |
| Refresh repositories          | Tertiary          | [336](../../apps/editor/src/GitHubConnection.tsx#L336) |
| Disconnect GitHub             | Quiet destructive | [345](../../apps/editor/src/GitHubConnection.tsx#L345) |
| Retry connection check        | Secondary         | [374](../../apps/editor/src/GitHubConnection.tsx#L374) |

### apps/editor/src/GuidedStopsEditor.tsx

| Control                           | Assignment                     | Source                                                |
| --------------------------------- | ------------------------------ | ----------------------------------------------------- |
| {stop.title // Stop ${index + 1}} | Secondary; selection indicator | [27](../../apps/editor/src/GuidedStopsEditor.tsx#L27) |
| {Move stop ${index + 1} up}       | Tertiary                       | [37](../../apps/editor/src/GuidedStopsEditor.tsx#L37) |
| {Move stop ${index + 1} down}     | Tertiary                       | [47](../../apps/editor/src/GuidedStopsEditor.tsx#L47) |
| {Remove stop ${index + 1}}        | Quiet destructive              | [57](../../apps/editor/src/GuidedStopsEditor.tsx#L57) |
| Capture new stop                  | Secondary                      | [76](../../apps/editor/src/GuidedStopsEditor.tsx#L76) |
| Recapture selected stop           | Secondary                      | [90](../../apps/editor/src/GuidedStopsEditor.tsx#L90) |

### apps/editor/src/IllustrationLayerControls.tsx

| Control                   | Assignment        | Source                                                          |
| ------------------------- | ----------------- | --------------------------------------------------------------- |
| {${prefix} move backward} | Tertiary          | [96](../../apps/editor/src/IllustrationLayerControls.tsx#L96)   |
| {${prefix} move forward}  | Tertiary          | [106](../../apps/editor/src/IllustrationLayerControls.tsx#L106) |
| {${prefix} remove}        | Quiet destructive | [116](../../apps/editor/src/IllustrationLayerControls.tsx#L116) |

### apps/editor/src/MapLayerStyleEditor.tsx

| Control                                    | Assignment          | Source                                                    |
| ------------------------------------------ | ------------------- | --------------------------------------------------------- |
| Replace unavailable layer                  | Secondary           | [99](../../apps/editor/src/MapLayerStyleEditor.tsx#L99)   |
| Remove unavailable layer                   | Quiet destructive   | [108](../../apps/editor/src/MapLayerStyleEditor.tsx#L108) |
| {Move ${source.label} down}                | Tertiary icon       | [152](../../apps/editor/src/MapLayerStyleEditor.tsx#L152) |
| {Move ${source.label} up}                  | Tertiary icon       | [162](../../apps/editor/src/MapLayerStyleEditor.tsx#L162) |
| {Settings for ${source.label}}             | Tertiary disclosure | [175](../../apps/editor/src/MapLayerStyleEditor.tsx#L175) |
| {Reset ${source.label} to shared defaults} | Tertiary            | [258](../../apps/editor/src/MapLayerStyleEditor.tsx#L258) |
| Shared source defaults                     | Tertiary disclosure | [275](../../apps/editor/src/MapLayerStyleEditor.tsx#L275) |
| Edit shared source defaults                | Tertiary            | [281](../../apps/editor/src/MapLayerStyleEditor.tsx#L281) |
| Use basemap only                           | Tertiary            | [291](../../apps/editor/src/MapLayerStyleEditor.tsx#L291) |
| Replace layer                              | Secondary           | [301](../../apps/editor/src/MapLayerStyleEditor.tsx#L301) |
| Remove layer                               | Quiet destructive   | [310](../../apps/editor/src/MapLayerStyleEditor.tsx#L310) |
| Add layer                                  | Secondary           | [325](../../apps/editor/src/MapLayerStyleEditor.tsx#L325) |

### apps/editor/src/MarkdownToolbar.tsx

| Control       | Assignment    | Source                                                |
| ------------- | ------------- | ----------------------------------------------------- |
| {label}       | Tertiary icon | [85](../../apps/editor/src/MarkdownToolbar.tsx#L85)   |
| Bulleted list | Tertiary icon | [107](../../apps/editor/src/MarkdownToolbar.tsx#L107) |
| Numbered list | Tertiary icon | [120](../../apps/editor/src/MarkdownToolbar.tsx#L120) |

### apps/editor/src/OverlayListEditor.tsx

| Control         | Assignment        | Source                                                |
| --------------- | ----------------- | ----------------------------------------------------- |
| Shared settings | Tertiary          | [29](../../apps/editor/src/OverlayListEditor.tsx#L29) |
| Remove          | Quiet destructive | [38](../../apps/editor/src/OverlayListEditor.tsx#L38) |
| Add overlay     | Secondary         | [55](../../apps/editor/src/OverlayListEditor.tsx#L55) |

### apps/editor/src/OverlayPickerPanel.tsx

| Control                      | Assignment            | Source                                                 |
| ---------------------------- | --------------------- | ------------------------------------------------------ |
| {source.label} {source.kind} | Secondary chooser row | [44](../../apps/editor/src/OverlayPickerPanel.tsx#L44) |
| Add data                     | Secondary             | [57](../../apps/editor/src/OverlayPickerPanel.tsx#L57) |

### apps/editor/src/ProvisioningDialog.tsx

| Control                    | Assignment | Source                                                 |
| -------------------------- | ---------- | ------------------------------------------------------ |
| Cancel preparation         | Tertiary   | [42](../../apps/editor/src/ProvisioningDialog.tsx#L42) |
| Install tools and continue | Primary    | [45](../../apps/editor/src/ProvisioningDialog.tsx#L45) |

### apps/editor/src/PublicationNextSteps.tsx

| Control                                             | Assignment          | Source                                                   |
| --------------------------------------------------- | ------------------- | -------------------------------------------------------- |
| Other hosting options Netlify CLI and upload limits | Tertiary disclosure | [31](../../apps/editor/src/PublicationNextSteps.tsx#L31) |
| Netlify large-file guidance                         | Navigation link     | [44](../../apps/editor/src/PublicationNextSteps.tsx#L44) |
| Netlify CLI setup                                   | Navigation link     | [76](../../apps/editor/src/PublicationNextSteps.tsx#L76) |
| Deploy command reference                            | Navigation link     | [84](../../apps/editor/src/PublicationNextSteps.tsx#L84) |
| Cloudflare upload limits                            | Navigation link     | [98](../../apps/editor/src/PublicationNextSteps.tsx#L98) |

### apps/editor/src/PublishMenu.tsx

| Control                                                      | Assignment             | Source                                          |
| ------------------------------------------------------------ | ---------------------- | ----------------------------------------------- |
| Publish                                                      | Neutral native control | [67](../../apps/editor/src/PublishMenu.tsx#L67) |
| Publish publicly Choose a profile and build your publication | Tertiary menu item     | [85](../../apps/editor/src/PublishMenu.tsx#L85) |

### apps/editor/src/PublishPanel.tsx

| Control                                                                                                                       | Assignment          | Source                                             |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------- | -------------------------------------------------- |
| Close publication workshop                                                                                                    | Tertiary icon       | [504](../../apps/editor/src/PublishPanel.tsx#L504) |
| Try again                                                                                                                     | Tertiary            | [517](../../apps/editor/src/PublishPanel.tsx#L517) |
| Check again                                                                                                                   | Tertiary            | [541](../../apps/editor/src/PublishPanel.tsx#L541) |
| {loading ? "Building…" : "Build publication"}                                                                                 | Primary             | [564](../../apps/editor/src/PublishPanel.tsx#L564) |
| {" "} {dynamic label}                                                                                                         | Secondary           | [632](../../apps/editor/src/PublishPanel.tsx#L632) |
| Download {" "} {lastFormat === "zip" ? "ZIP" : "HTML"} again                                                                  | Navigation link     | [649](../../apps/editor/src/PublishPanel.tsx#L649) |
| Build and download ZIP                                                                                                        | Secondary           | [659](../../apps/editor/src/PublishPanel.tsx#L659) |
| Release settings {project.publication.profile} · {" "} {preflight ? bytes(preflight.estimatedIncludedBytes) : "size pending"} | Tertiary disclosure | [684](../../apps/editor/src/PublishPanel.tsx#L684) |
| More output options ZIP, archival HTML, and embed code                                                                        | Tertiary disclosure | [828](../../apps/editor/src/PublishPanel.tsx#L828) |
| {title} {description}                                                                                                         | Secondary           | [834](../../apps/editor/src/PublishPanel.tsx#L834) |
| Copy iframe                                                                                                                   | Tertiary            | [856](../../apps/editor/src/PublishPanel.tsx#L856) |
| Export chapter media Still images and short map recordings                                                                    | Tertiary disclosure | [869](../../apps/editor/src/PublishPanel.tsx#L869) |
| Download attributed images PNG captures of ready map chapters.                                                                | Secondary           | [874](../../apps/editor/src/PublishPanel.tsx#L874) |
| Record animated maps Six-second MP4 or WebM chapter captures.                                                                 | Secondary           | [886](../../apps/editor/src/PublishPanel.tsx#L886) |
| Verify and share after deployment Preview and test the public link                                                            | Tertiary disclosure | [902](../../apps/editor/src/PublishPanel.tsx#L902) |

### apps/editor/src/PublishToWeb.tsx

| Control                                                                                    | Assignment      | Source                                             |
| ------------------------------------------------------------------------------------------ | --------------- | -------------------------------------------------- |
| {record.url}                                                                               | Navigation link | [213](../../apps/editor/src/PublishToWeb.tsx#L213) |
| {" "} {running ? "Publishing…" : record ? "Update published story" : "Publish to the web"} | Secondary       | [235](../../apps/editor/src/PublishToWeb.tsx#L235) |
| {copied ? "Link copied" : "Copy link"}                                                     | Tertiary        | [250](../../apps/editor/src/PublishToWeb.tsx#L250) |
| {publishedUrl}                                                                             | Navigation link | [274](../../apps/editor/src/PublishToWeb.tsx#L274) |
| Retry publication details                                                                  | Secondary       | [288](../../apps/editor/src/PublishToWeb.tsx#L288) |

### apps/editor/src/RawDataAssets.tsx

| Control                  | Assignment | Source                                              |
| ------------------------ | ---------- | --------------------------------------------------- |
| Inspect                  | Secondary  | [143](../../apps/editor/src/RawDataAssets.tsx#L143) |
| Prepare                  | Secondary  | [157](../../apps/editor/src/RawDataAssets.tsx#L157) |
| Review tool installation | Secondary  | [172](../../apps/editor/src/RawDataAssets.tsx#L172) |
| Retry tool installation  | Secondary  | [182](../../apps/editor/src/RawDataAssets.tsx#L182) |

### apps/editor/src/ReaderPaletteEditor.tsx

| Control          | Assignment | Source                                                  |
| ---------------- | ---------- | ------------------------------------------------------- |
| Use theme colors | Tertiary   | [46](../../apps/editor/src/ReaderPaletteEditor.tsx#L46) |

### apps/editor/src/ShareRehearsal.tsx

| Control                                                                       | Assignment | Source                                               |
| ----------------------------------------------------------------------------- | ---------- | ---------------------------------------------------- |
| {" "} {dynamic label}                                                         | Secondary  | [129](../../apps/editor/src/ShareRehearsal.tsx#L129) |
| {" "} {busy === "link" ? "Checking published link…" : "Check published link"} | Secondary  | [143](../../apps/editor/src/ShareRehearsal.tsx#L143) |

### apps/editor/src/SourceDetailsEditor.tsx

| Control               | Assignment | Source                                                  |
| --------------------- | ---------- | ------------------------------------------------------- |
| Back to data library  | Tertiary   | [53](../../apps/editor/src/SourceDetailsEditor.tsx#L53) |
| Switch to UNDP GeoHub | Secondary  | [83](../../apps/editor/src/SourceDetailsEditor.tsx#L83) |

### apps/editor/src/StoryCreationScreen.tsx

| Control                                            | Assignment          | Source                                                    |
| -------------------------------------------------- | ------------------- | --------------------------------------------------------- |
| {enhancing ? "Back to story" : "Back to stories"}  | Tertiary            | [498](../../apps/editor/src/StoryCreationScreen.tsx#L498) |
| Remove                                             | Quiet destructive   | [729](../../apps/editor/src/StoryCreationScreen.tsx#L729) |
| Add links                                          | Secondary           | [757](../../apps/editor/src/StoryCreationScreen.tsx#L757) |
| Cancel editing                                     | Tertiary            | [797](../../apps/editor/src/StoryCreationScreen.tsx#L797) |
| {dynamic label}                                    | Primary             | [806](../../apps/editor/src/StoryCreationScreen.tsx#L806) |
| Edit instructions                                  | Secondary           | [856](../../apps/editor/src/StoryCreationScreen.tsx#L856) |
| Retry generation                                   | Primary             | [866](../../apps/editor/src/StoryCreationScreen.tsx#L866) |
| Reload artwork review                              | Secondary           | [885](../../apps/editor/src/StoryCreationScreen.tsx#L885) |
| Open created story                                 | Primary             | [922](../../apps/editor/src/StoryCreationScreen.tsx#L922) |
| {enhancing ? "Discard changes" : "Discard result"} | Quiet destructive   | [931](../../apps/editor/src/StoryCreationScreen.tsx#L931) |
| Generation details                                 | Tertiary disclosure | [942](../../apps/editor/src/StoryCreationScreen.tsx#L942) |

### apps/editor/src/StoryPresentationEditor.tsx

| Control                                                   | Assignment          | Source                                                        |
| --------------------------------------------------------- | ------------------- | ------------------------------------------------------------- |
| Advanced presentation                                     | Tertiary            | [155](../../apps/editor/src/StoryPresentationEditor.tsx#L155) |
| Create shared visual                                      | Secondary           | [204](../../apps/editor/src/StoryPresentationEditor.tsx#L204) |
| Separate this passage and its media                       | Secondary           | [343](../../apps/editor/src/StoryPresentationEditor.tsx#L343) |
| Remove shared visual                                      | Quiet destructive   | [366](../../apps/editor/src/StoryPresentationEditor.tsx#L366) |
| Split text into shorter passages                          | Tertiary disclosure | [386](../../apps/editor/src/StoryPresentationEditor.tsx#L386) |
| Split after “ {b.markdown.split("\n")[0]!.slice(0, 60)} ” | Secondary           | [391](../../apps/editor/src/StoryPresentationEditor.tsx#L391) |
| Use simple layout                                         | Tertiary            | [412](../../apps/editor/src/StoryPresentationEditor.tsx#L412) |

### apps/editor/src/SuppliedArtworkFields.tsx

| Control                                                              | Assignment        | Source                                                      |
| -------------------------------------------------------------------- | ----------------- | ----------------------------------------------------------- |
| Remove {image.artworkRole === "original" ? "illustration" : "layer"} | Quiet destructive | [257](../../apps/editor/src/SuppliedArtworkFields.tsx#L257) |

### apps/editor/src/VisualAccentInspector.tsx

| Control                  | Assignment        | Source                                                    |
| ------------------------ | ----------------- | --------------------------------------------------------- |
| Remove companion artwork | Quiet destructive | [62](../../apps/editor/src/VisualAccentInspector.tsx#L62) |

### apps/editor/src/VisualSequenceInspector.tsx

| Control             | Assignment        | Source                                                      |
| ------------------- | ----------------- | ----------------------------------------------------------- |
| {dynamic label}     | Secondary         | [59](../../apps/editor/src/VisualSequenceInspector.tsx#L59) |
| Remove visual scene | Quiet destructive | [70](../../apps/editor/src/VisualSequenceInspector.tsx#L70) |

### apps/editor/src/WorkflowStatusMenu.tsx

| Control                     | Assignment                 | Source                                                 |
| --------------------------- | -------------------------- | ------------------------------------------------------ |
| {Workflow status: ${label}} | Tertiary status disclosure | [71](../../apps/editor/src/WorkflowStatusMenu.tsx#L71) |

### apps/editor/src/WorkspaceScreen.tsx

| Control                                 | Assignment                                  | Source                                                |
| --------------------------------------- | ------------------------------------------- | ----------------------------------------------------- |
| Stories                                 | Neutral native control; selection indicator | [93](../../apps/editor/src/WorkspaceScreen.tsx#L93)   |
| Data                                    | Neutral native control; selection indicator | [101](../../apps/editor/src/WorkspaceScreen.tsx#L101) |
| Create story                            | Neutral navigation tab                      | [141](../../apps/editor/src/WorkspaceScreen.tsx#L141) |
| {Show project folder for ${item.title}} | Tertiary icon                               | [196](../../apps/editor/src/WorkspaceScreen.tsx#L196) |
| {Rename ${item.title}}                  | Tertiary icon                               | [206](../../apps/editor/src/WorkspaceScreen.tsx#L206) |
| {Remove ${item.title}}                  | Quiet destructive icon                      | [216](../../apps/editor/src/WorkspaceScreen.tsx#L216) |
| Workspace settings                      | Tertiary                                    | [267](../../apps/editor/src/WorkspaceScreen.tsx#L267) |
| Show folder                             | Secondary                                   | [289](../../apps/editor/src/WorkspaceScreen.tsx#L289) |
| Choose workspace                        | Secondary                                   | [297](../../apps/editor/src/WorkspaceScreen.tsx#L297) |
| Close                                   | Tertiary                                    | [305](../../apps/editor/src/WorkspaceScreen.tsx#L305) |

### packages/ui/src/ActionButton.tsx

| Control        | Assignment                   | Source                                           |
| -------------- | ---------------------------- | ------------------------------------------------ |
| Shared wrapper | Shared emphasis/tone wrapper | [16](../../packages/ui/src/ActionButton.tsx#L16) |

### packages/ui/src/CollectionRows.tsx

| Control                                       | Assignment                     | Source                                             |
| --------------------------------------------- | ------------------------------ | -------------------------------------------------- |
| {number} {title} {badge} {description} {meta} | Neutral collection destination | [25](../../packages/ui/src/CollectionRows.tsx#L25) |
| {${label}, ${kind}, ${usage}}                 | Neutral collection destination | [65](../../packages/ui/src/CollectionRows.tsx#L65) |

### packages/ui/src/ConfirmDialog.tsx

| Control        | Assignment               | Source                                            |
| -------------- | ------------------------ | ------------------------------------------------- |
| Cancel         | Secondary                | [58](../../packages/ui/src/ConfirmDialog.tsx#L58) |
| {confirmLabel} | Destructive confirmation | [62](../../packages/ui/src/ConfirmDialog.tsx#L62) |

### packages/ui/src/PanelShell.tsx

| Control     | Assignment | Source                                         |
| ----------- | ---------- | ---------------------------------------------- |
| Close panel | Tertiary   | [49](../../packages/ui/src/PanelShell.tsx#L49) |

### packages/ui/src/ProductPatterns.tsx

| Control                                                                                              | Assignment                                  | Source                                                |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------- |
| {stage.label} {stage.description ?? workflowStateCopy[stage.state]} {workflowStateCopy[stage.state]} | Neutral native control; selection indicator | [45](../../packages/ui/src/ProductPatterns.tsx#L45)   |
| {actionLabel}                                                                                        | Secondary                                   | [85](../../packages/ui/src/ProductPatterns.tsx#L85)   |
| {label}                                                                                              | Neutral workflow navigation                 | [303](../../packages/ui/src/ProductPatterns.tsx#L303) |
| {title} {dynamic label} {dynamic label} {dynamic label}                                              | Tertiary                                    | [356](../../packages/ui/src/ProductPatterns.tsx#L356) |

### packages/ui/src/StatePanel.tsx

| Control       | Assignment | Source                                           |
| ------------- | ---------- | ------------------------------------------------ |
| {actionLabel} | Secondary  | [103](../../packages/ui/src/StatePanel.tsx#L103) |

### packages/viewer/src/AtlasStoryViewer.tsx

| Control                                                 | Assignment              | Source                                                     |
| ------------------------------------------------------- | ----------------------- | ---------------------------------------------------------- |
| {readAll ? "Chapter view" : "Read all chapters"}        | Reader selection/toggle | [229](../../packages/viewer/src/AtlasStoryViewer.tsx#L229) |
| {Chapter ${index + 1}: ${item.title}}                   | Reader navigation link  | [252](../../packages/viewer/src/AtlasStoryViewer.tsx#L252) |
| {motion.paused ? "Resume motion" : "Pause motion"}      | Reader neutral utility  | [293](../../packages/viewer/src/AtlasStoryViewer.tsx#L293) |
| Skip transition                                         | Reader neutral utility  | [300](../../packages/viewer/src/AtlasStoryViewer.tsx#L300) |
| Enable scene motion                                     | Reader selection/toggle | [312](../../packages/viewer/src/AtlasStoryViewer.tsx#L312) |
| Return to chapter view                                  | Reader neutral utility  | [409](../../packages/viewer/src/AtlasStoryViewer.tsx#L409) |
| {Previous chapter: ${chapters[activeIndex - 1]!.title}} | Reader navigation link  | [425](../../packages/viewer/src/AtlasStoryViewer.tsx#L425) |
| {Next chapter: ${chapters[activeIndex + 1]!.title}}     | Reader navigation link  | [436](../../packages/viewer/src/AtlasStoryViewer.tsx#L436) |
| Back to the beginning ↗                                 | Reader navigation link  | [444](../../packages/viewer/src/AtlasStoryViewer.tsx#L444) |

### packages/viewer/src/ChartChapter.tsx

| Control                | Assignment              | Source                                                 |
| ---------------------- | ----------------------- | ------------------------------------------------------ |
| View chart data        | Reader disclosure       | [196](../../packages/viewer/src/ChartChapter.tsx#L196) |
| {describePoint(point)} | Authored content target | [231](../../packages/viewer/src/ChartChapter.tsx#L231) |

### packages/viewer/src/ComposedStory.tsx

| Control                                        | Assignment             | Source                                                  |
| ---------------------------------------------- | ---------------------- | ------------------------------------------------------- |
| {paused ? "Enable motion" : "Turn motion off"} | Reader neutral utility | [358](../../packages/viewer/src/ComposedStory.tsx#L358) |

### packages/viewer/src/FlyoverChapter.tsx

| Control      | Assignment             | Source                                                 |
| ------------ | ---------------------- | ------------------------------------------------------ |
| Skip flyover | Reader navigation link | [76](../../packages/viewer/src/FlyoverChapter.tsx#L76) |

### packages/viewer/src/ImageLightbox.tsx

| Control                       | Assignment             | Source                                                |
| ----------------------------- | ---------------------- | ----------------------------------------------------- |
| Open original image (new tab) | Reader navigation link | [43](../../packages/viewer/src/ImageLightbox.tsx#L43) |
| Close image                   | Reader dismissal       | [48](../../packages/viewer/src/ImageLightbox.tsx#L48) |

### packages/viewer/src/MapChapter.tsx

| Control     | Assignment             | Source                                               |
| ----------- | ---------------------- | ---------------------------------------------------- |
| Open source | Reader navigation link | [979](../../packages/viewer/src/MapChapter.tsx#L979) |

### packages/viewer/src/PublicationChapterRenderer.tsx

| Control                                       | Assignment              | Source                                                               |
| --------------------------------------------- | ----------------------- | -------------------------------------------------------------------- |
| {Open ${alt // caption // "image"} full size} | Authored content target | [49](../../packages/viewer/src/PublicationChapterRenderer.tsx#L49)   |
| Open original video                           | Reader navigation link  | [231](../../packages/viewer/src/PublicationChapterRenderer.tsx#L231) |

### packages/viewer/src/ScrollytellingBlock.tsx

| Control         | Assignment             | Source                                                        |
| --------------- | ---------------------- | ------------------------------------------------------------- |
| Skip guided map | Reader navigation link | [122](../../packages/viewer/src/ScrollytellingBlock.tsx#L122) |
| Skip guided map | Reader navigation link | [180](../../packages/viewer/src/ScrollytellingBlock.tsx#L180) |

### packages/viewer/src/StoryContinuations.tsx

| Control              | Assignment             | Source                                                     |
| -------------------- | ---------------------- | ---------------------------------------------------------- |
| {continuation.label} | Reader navigation link | [22](../../packages/viewer/src/StoryContinuations.tsx#L22) |

### packages/viewer/src/TemporalControls.tsx

| Control                                          | Assignment              | Source                                                     |
| ------------------------------------------------ | ----------------------- | ---------------------------------------------------------- |
| Select date                                      | Reader neutral utility  | [48](../../packages/viewer/src/TemporalControls.tsx#L48)   |
| {timestep.label}                                 | Reader selection/toggle | [68](../../packages/viewer/src/TemporalControls.tsx#L68)   |
| Previous timestep                                | Reader neutral utility  | [87](../../packages/viewer/src/TemporalControls.tsx#L87)   |
| {playing ? "Pause animation" : "Play animation"} | Reader neutral utility  | [96](../../packages/viewer/src/TemporalControls.tsx#L96)   |
| Next timestep                                    | Reader neutral utility  | [106](../../packages/viewer/src/TemporalControls.tsx#L106) |
| {Play at ${option} times speed}                  | Reader selection/toggle | [118](../../packages/viewer/src/TemporalControls.tsx#L118) |

### packages/viewer/src/VisualizationProvenance.tsx

| Control                                       | Assignment             | Source                                                          |
| --------------------------------------------- | ---------------------- | --------------------------------------------------------------- |
| {dynamic label} {freshnessLabel}              | Reader disclosure      | [34](../../packages/viewer/src/VisualizationProvenance.tsx#L34) |
| Open source                                   | Reader navigation link | [73](../../packages/viewer/src/VisualizationProvenance.tsx#L73) |
| {provenance.licenseName ?? "License details"} | Reader navigation link | [84](../../packages/viewer/src/VisualizationProvenance.tsx#L84) |

## Native and rendering boundaries

- Form inputs and selects (including dynamically generated fields), checkbox and
  radio labels, file-import labels, color pickers, and ranges remain form controls.
  Shared field styles own their borders/focus; checked boxes use neutral ink plus
  a check mark. File-import labels retain secondary surface styling and focus-within.
- MapLibre navigation/attribution, drawing/drag handles, SVG artwork manipulation,
  chart data marks, native video controls, and external embeds are rendering or
  platform controls. Preserve their domain styles and accessible interaction paths.
- The development-only Riffrec recorder is third-party UI outside the product
  provider; its consent/recording contracts remain owned by that plugin.
- Programmatic download anchors are not visible controls. The application's
  hosted-unavailable screen has no actions.

247 source controls reviewed. This is a point-in-time snapshot for PR #60, not an automatically enforced
registry. Future changes follow actions.md; this table is retained as audit evidence. Existing state tests and composed browser checks provide
behavioral evidence; a source inventory alone does not prove visual compliance.
