# Desktop application

Earth Stories now has local packaging groundwork, but it does not yet have a
supported public desktop release. The generated artifacts are unsigned and are
for internal evaluation only. Do not ask pilot authors to bypass operating
system security warnings.

The first supported pilot target is macOS arm64 and x64. Candidates use the
[macOS pilot protocol](release/macos-pilot-protocol.md) and its versioned
evidence schema. Automated packaged-resource evidence supplements, but does not
replace, real signature, quarantine, installation, upgrade, rollback, and
uninstall checks.

## Platform status

| Platform                        | Current status                                                                                                                                                                      |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Linux x64                       | Provisional AppImage and Debian package targets. Both can be built locally, but neither has completed target-machine, upgrade, uninstall, confinement, or fresh-machine validation. |
| macOS arm64 and x64             | Packaging is configured, but Developer ID signing, notarization, installation, quarantine, conversion, upgrade, and uninstall validation remain release gates.                      |
| Windows x64                     | Packaging is configured, but HSM-backed Authenticode signing, SmartScreen expectations, installation, conversion, upgrade, and uninstall validation remain release gates.           |
| Windows ARM and other platforms | Not targeted.                                                                                                                                                                       |

Source development remains available on macOS, Linux, and Windows x64 with the
prerequisites in the repository README. That is separate from support for an
installed desktop application.

## Files on your computer

The default workspace is an `Earth Stories` folder in the operating system's
Documents folder. Authors can choose another workspace. A workspace contains
ordinary project folders and should be the primary backup target.

Electron chooses the application-data root. These are its conventional default
locations; an operating system policy or environment setting can relocate
them.

| Data                   | macOS                                          | Windows                                  | Linux                                                            |
| ---------------------- | ---------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------- |
| Projects               | `~/Documents/Earth Stories/`                   | `%USERPROFILE%\Documents\Earth Stories\` | `~/Documents/Earth Stories/`                                     |
| Application data       | `~/Library/Application Support/Earth Stories/` | `%APPDATA%\Earth Stories\`               | `$XDG_CONFIG_HOME/Earth Stories/`, or `~/.config/Earth Stories/` |
| Tools and environments | `<application data>/tools/`                    | `<application data>\tools\`              | `<application data>/tools/`                                      |
| Pixi package cache     | `<application data>/tools/pixi-cache/`         | `<application data>\tools\pixi-cache\`   | `<application data>/tools/pixi-cache/`                           |
| Logs and diagnostics   | `<application data>/logs/`                     | `<application data>\logs\`               | `<application data>/logs/`                                       |
| Stored credential      | `<application data>/credentials.json`          | `<application data>\credentials.json`    | `<application data>/credentials.json`                            |

The application-data root also contains the selected-workspace pointer and
window preferences. ChatGPT sign-in has a separate `credentials.json.chatgpt` record and session
lease alongside the GitHub credential record. Sign-in opens the system browser
and returns to an ephemeral loopback callback; no Codex installation is required.
Stored credentials use the operating system protection
available through Electron when supported. Diagnostics are bounded and contain
allowlisted codes and coarse state, not story content, paths, URLs, or tokens.

## Included raster tools and optional downloads

Desktop packaging includes the locked raster environment (GDAL, Rasterio,
rio-cogeo and Python) plus a pinned, checksum-verified `pixi-unpack` binary.
First TIFF use prepares these bundled bytes into a versioned application-data
folder without downloading tools or asking the author to install packages.
Subsequent imports reuse that environment. Original files remain in the workspace.
A damaged or mismatched bundle fails with an error rather than falling back to
an unexpected network installation.

Other capabilities remain optional downloads: core inspection (about 322 MB),
vector preparation (430 MB), multidimensional preparation (410 MB), and
point-cloud preparation (310 MB). These are approximate apparent installed sizes,
not network-transfer promises. Raster tools occupy about 669 MB installed; the
Linux x64 archive measured about 131 MiB compressed. Actual platform sizes vary.
Workspace Settings distinguish **Included with app**, **Installed**, and
**Needs download**. Optional tools can be prepared before disconnecting.

Packaging now creates a platform-specific raster bundle before staging resources.
The macOS commands build one architecture per run, using native arm64 Node on
Apple Silicon or native x64 Node on Intel. The signing workflow uses a separate
runner for each. A conflicting `EARTH_STORIES_RASTER_PLATFORM` override is
rejected by the macOS commands. The before-pack hook also rejects a mismatch
between the staged bundle and the Electron target. The archive, unpacker,
notices and digest manifest are included in resource verification.

Bundling increases installer size and adds native-code redistribution and
signing work. The previous 250 MiB installer target needs reassessment against
the final platform artifact. Linux packaging and offline conversion checks do
not establish macOS notarization or Windows support. Native binary signing,
licensing/SBOM review, clean-machine installation and offline conversion remain
release gates. No public-release claim follows from this packaging change.

Connected sources, remote basemaps, GitHub publishing and optional tool downloads
still need network access. Bundled TIFF conversion itself does not. Prefer a
local filesystem for the workspace and keep ordinary project backups.

## Install and evaluate

There is no supported public installer yet. Internal evaluators should obtain
an artifact and its checksum material from the same controlled release handoff.
The current release manifest is explicitly unsigned and marked not release
ready, so its checksum can detect accidental or local corruption but does not
prove who published the file.

The provisional Linux outputs are a versioned x64 AppImage and Debian package.
Executable-mount, FUSE, sandbox, and confinement behavior must be recorded on
the target machines before either becomes the primary Linux format. macOS and
Windows artifacts must not be distributed before their signing and platform
validation gates are complete.

## Back up projects

1. Finish or cancel active conversions and publication builds.
2. Close Earth Stories so no save is in progress.
3. Copy the entire selected workspace, or the individual project folders, to a
   separate destination.
4. Keep each project's hidden `.earth-stories/` directory; it contains local
   recovery material.
5. Confirm the copy can be read before changing or removing an installation.

Tool caches and application settings can be recreated and are not a substitute
for the project backup. Copy application data separately only if the evaluation
requires preserving those local settings.

## Manual update and rollback

Automatic updates are deliberately absent. Earth Stories does not silently
download or install a new version. If a **Check for updates** action is added,
it will only open the project's release page until hosted updates, rollback,
and privacy behavior have explicit owners.

For an internal manual update:

1. Back up the workspace and retain the current installer or portable artifact.
2. Close Earth Stories.
3. Verify the new artifact using the checksum material supplied with it.
4. Install or replace the application without deleting the workspace or
   application-data folders.
5. Open a copy of a representative project and verify save, preview,
   conversion, publication, restart, and reopen behavior.

Cross-version upgrade and project-format compatibility have not yet completed
the release matrix. To roll back, close the application, reinstall or restore
the retained earlier artifact, and open a copied project first. If an updated
project no longer behaves correctly, restore its pre-update backup rather than
trying to edit its files by hand.

## Uninstall

Uninstalling the application must not remove an author's workspace, but this
property still needs installer-level validation on every target platform.
Until then, back up projects before uninstalling.

- For a provisional AppImage, close Earth Stories and remove only the AppImage
  file.
- For a provisional Debian package, remove the `earth-stories` package without
  purging user configuration.
- Do not delete the selected workspace when removing application files.
- Tools, caches, logs, settings, and the stored credential live under the
  separate application-data root and may remain after uninstall. Remove that
  root only as a deliberate cleanup after backing up projects and deciding that
  the stored credential and diagnostics are no longer needed.

A supported release still needs a platform-appropriate, explicit way to clear
retained credentials and caches. Project preservation must be verified by
comparing the workspace before and after upgrade and uninstall.

The story-generation pilot adds package-relative PDF worker files and native
raster decoding libraries to the service's staged `node_modules`. The resource
manifest and generated service license notice include these files. Desktop
release validation must exercise reference ingestion and artwork generation with
the bundled Node runtime on each target architecture; a source-development smoke
or successful packaging does not establish installed-app support for this flow.
