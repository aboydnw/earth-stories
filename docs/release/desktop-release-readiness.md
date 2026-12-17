# Desktop release readiness

The desktop package is not ready for public release. This checklist separates
working local packaging mechanics from the ownership, signing, validation, and
support commitments required by the desktop distribution plan.

## Pilot disposition (0.1.0-pilot.1)

An unsigned macOS pilot for named testers is being distributed ahead of these
gates. This section records that decision explicitly, as the publication gate
below requires. **Nothing here satisfies that gate.** It describes a pilot, and
a public release still needs every applicable checkbox owned and evidenced.

Deferred for the pilot:

- **Signing, notarization, Authenticode, and the signed release manifest.** The
  artifact is unsigned; testers bypass Gatekeeper by hand and are told exactly
  why in [the pilot guide](../pilot-macos.md). Blocking for public release.
- **SBOM, supported-version policy, vulnerability response owner, and the
  credential renewal calendar.** Not required to hand a build to a named tester
  who knows what they have. All blocking for public release.
- **The target-machine matrix**, reduced to the author's own Mac plus named
  testers reporting their macOS version and chip. Windows and Linux are out of
  scope for this pilot; their gates are untouched.
- **Release publication.** The repository can now build platform artifacts in
  GitHub Actions, but it does not publish them as a release. A release owner
  must review the artifacts and the target-machine evidence first.

Accepted for the pilot:

- **The product icon** is a generated placeholder mark, not cleared artwork.
  It removes the default Electron logo, which is the pilot-relevant part.
  Cleared artwork remains required for public release.

**Redistribution clearance is not deferred.** A pre-release on a public
repository is public distribution, whoever it was aimed at. The font half of
this is now resolved: Satoshi was replaced with Plus Jakarta Sans under the SIL
OFL 1.1. The offline DuckDB runtime is now inventoried too: see
[the runtime SBOM](offline-runtime-sbom.md). Every embedded component requiring
a text notice ships one; SQLite is documented as public domain without a text
payload. The previously suspected worst case — libspatialite, which is
MPL/GPL/LGPL tri-licensed — turned out not to be linked at all. What remains is
narrow and specific: GEOS 3.13.0 is LGPL-2.1-only and is statically linked into
the spatial extension. That single question must be settled before publishing
publicly, or the pilot distributed privately instead. See step 4 of
[the pilot release checklist](pilot-release-checklist.md).

Author obligations that are **not** deferred: installing the distributed `.dmg`
personally before publishing, publishing as a pre-release with the unsigned
warning above the fold, and having the withdrawal procedure written down first.

## Ownership and policy gates

- [ ] Name the release owner.
- [ ] Name the vulnerability-response owner and publish the reporting and
      escalation path.
- [ ] Define the supported-version policy, including how long an older desktop
      version receives fixes.
- [ ] Set a maximum lag behind Electron security releases and assign the person
      who monitors and applies them.
- [ ] Create a certificate and credential renewal calendar with backup owners.
- [ ] Choose the hosted release location and document publication, withdrawal,
      and rollback access.

## Signing and supply-chain gates

- [ ] Provision the Apple Developer ID identity, Apple account ownership,
      protected notarization credentials, notarization, and stapling.
- [ ] Choose and provision an HSM-backed Windows Authenticode signing service;
      keep its credentials unavailable to untrusted pull-request code.
- [ ] Create a signed release-manifest key, document key custody, rotation,
      revocation, and recovery, and keep the private key out of the repository.
- [ ] Generate and review an SBOM for the artifact that is actually shipped.
- [x] Clear redistribution for the bundled fonts. Satoshi was replaced with
      Plus Jakarta Sans (SIL OFL 1.1) alongside DM Mono; both ship from npm
      packages carrying their license text. The desktop installer and offline
      viewer build each ship those exact copyright/license payloads, and tests
      cover both distribution paths.
- [x] Generate the component SBOM for the offline DuckDB runtime.
      [`offline-runtime-sbom.md`](offline-runtime-sbom.md) inventories every
      library embedded in the spatial extension from binary strings, the
      upstream build manifest, and the pinned vcpkg baseline.
- [x] Ship a notice payload for every inventoried runtime component that
      requires one. Fifteen license texts ship in `credits/runtime/`, covered
      by `apps/viewer/src/runtimeCredits.test.ts`; SQLite is public domain and
      is documented in the SBOM without a text payload.
- [ ] Resolve the one copyleft component: GEOS 3.13.0 is LGPL-2.1-only and is
      statically linked into the spatial extension. The technical facts counsel
      needs are recorded in the SBOM; the remaining decision is legal.
- [ ] Clear redistribution for Pixi/conda packages, native codecs, and any
      future bundled conversion executable. Update the third-party notices with
      the result.
- [ ] Replace the default Electron application icon with cleared product
      artwork in every required platform format.

The current metadata command deliberately records `manifestSigned: false`,
`releaseReady: false`, and `signed: false` for every artifact. There is no flag
that turns those values into a release claim.

## Target-machine validation gates

Use [`macos-pilot-protocol.md`](macos-pilot-protocol.md) and validate the final
record against `desktop-platform-evidence.schema.json`. Evidence from
`verify:installed` covers packaged resources and recorded privacy observations;
it does not prove platform trust or clean-machine behavior.

- [ ] macOS arm64: install from the distributed artifact, verify Developer ID,
      notarization, stapling, quarantine behavior, conversion, restart, upgrade,
      rollback, and uninstall with projects unchanged.
- [ ] macOS x64: run the same matrix on x64 hardware or an explicitly accepted
      representative environment.
- [ ] Windows x64: verify interactive installation, signing, SmartScreen
      expectations, conversion, restart, upgrade, rollback, and uninstall with
      projects unchanged.
- [ ] Linux x64: choose the primary portable and package targets using pilot
      evidence; test two distributions and record FUSE, executable-mount,
      sandbox, and confinement behavior.
- [ ] On every supported platform, run the installed application on a fresh
      machine without Node.js, Yarn, git, GDAL, or PDAL and exercise create,
      save, prepare, preview, publish, restart, and reopen.
- [ ] Verify the selected workspace is byte-identical after upgrade and
      uninstall on every supported platform.
- [ ] Complete keyboard and accessibility checks for first run and native file
      dialogs.
- [ ] Define the supported and unsupported behavior for synchronized folders,
      network shares, removable storage, and offline use.

## Automated and local executable gates

`.github/workflows/desktop-artifacts.yml` builds macOS, Windows, and Linux
artifacts on a version tag or manual dispatch. It runs the test and typecheck
suites before packaging, verifies each platform's unpacked resources against
the staged manifest, and retains the output for review. Separate macOS arm64 and x64 jobs
check the matching application bundle and its packaged icon;
Windows and Linux use their own unpacked resource directories. The Windows
check also requires the NSIS-generated `elevate.exe` helper, without allowing
arbitrary extra files. These resource checks do not validate executable
signatures. macOS
and Windows signing use separate repository secrets when provisioned
(`DESKTOP_MAC_CSC_*` and the Apple notarization secrets for macOS,
`DESKTOP_WIN_CSC_*` for Windows), and each is exposed only to its own
packaging step. Secrets are never available to pull-request code. CI packages
macOS with `package:mac:signed`. That command fails before building when its
configured signing inputs are absent, forces code signing, and verifies the matching
unpacked application for the expected Developer ID/team, hardened runtime,
architecture, Gatekeeper assessment, and a stapled ticket. Its scoped report
still records `releaseReady: false`; installer/archive and target-machine checks
remain separate. See [the signed candidate procedure](macos-signed-candidate.md).
The local `package:mac` used for unsigned engineering builds keeps keychain
discovery disabled. The workflow intentionally does not
create a GitHub release or claim target-machine validation.

Until the remaining ownership and signing gates are complete, also run these
checks locally from a clean checkout and preserve their logs with the internal
release candidate:

```bash
yarn typecheck
yarn test
yarn check:independence
yarn check:ui
yarn build
yarn test:publishing:no-git
yarn workspace @earth-stories/desktop package:dir
yarn workspace @earth-stories/desktop verify:resources
yarn workspace @earth-stories/desktop smoke:electron
```

Build the provisional Linux artifacts, then create and verify their unsigned
metadata using an explicit version, artifact directory, and notices file. The
version must be the one in `apps/desktop/package.json`, which is what
electron-builder stamps into the artifact names:

```bash
yarn workspace @earth-stories/desktop package:linux
yarn workspace @earth-stories/desktop release:metadata --artifacts build/artifacts --version 0.1.0-pilot.1 --notices build/resources/credits/THIRD_PARTY_NOTICES.md
yarn workspace @earth-stories/desktop release:verify --artifacts build/artifacts --version 0.1.0-pilot.1 --notices build/resources/credits/THIRD_PARTY_NOTICES.md
```

The Electron smoke check needs a graphical environment; the repository command
uses Xvfb on Linux. Resource and checksum verification prove that local outputs
match the staged inputs. They do not replace signing, notarization,
target-machine installation, credential isolation in a protected workflow, or
release ownership.

## Publication gate

Do not publish a desktop release until every applicable checkbox above has an
owner, evidence, and an explicit disposition. Publish the versioned installers,
release notes, checksums, third-party notices, SBOM, and signed manifest
together. Record the rollback artifact and withdrawal procedure before making
the release visible to pilot authors.

## Reviewed artwork capture capability

The viewer build now includes an inert `review.html` entry. Resource fixture tests
cover its inclusion, and service import remains usable without native capture
packages. New reviewed generation preflights the installed Chrome executable,
native image support and review bundle before any model call. An unavailable host
must explain the limitation without blocking manual editing or saved legacy results.
No Chrome download or embedded Electron capture fallback is promised.

The implementation's local Linux browser evidence uses an explicit test-only Chrome
launcher with `--no-sandbox` because this host cannot launch Chrome's normal sandbox.
Production capture retains normal Chrome sandboxing. This evidence does not validate
packaged macOS/Windows capture, signing, distribution or target-machine support.
Those gates above remain open and need their own installed-app capture evidence.

## Bundled raster validation

- [ ] Record per-platform installer and expanded raster sizes; reassess the
      previous 250 MiB target against the approved bundled-raster experience.
- [ ] Review the archive's 98 Linux raster package records (other platforms may
      differ), package licenses and the pixi-unpack BSD notice; retain the full
      original package license content included in the archive.
- [ ] Validate signing/notarization and execution of the unpacker and extracted
      native libraries on clean macOS arm64/x64 and Windows x64 machines.
- [ ] Disable networking on first launch, import a TIFF, restart, import another,
      and verify neither operation requests installation or changes resources.
- [ ] Exercise insufficient disk space, interrupted setup, damaged bundle,
      target mismatch and reinstall/upgrade recovery without touching projects.

Linux automated packaging and conversion evidence belongs in the PR; it does
not check off these target-machine release gates.

## Expanded data-import runtimes (PR #63)

The packaging hook now requires matching `raster`, `multidim` and `pointcloud`
archives. Linux x64 generated-fixture operations cover CSV/TSV, GPKG vectors and
rasters, KML/KMZ, FlatGeobuf, static/timed GPX, regular NetCDF/HDF5 slices and
LAS-to-COPC/existing-COPC reuse. Browser proofs cover preview and exported maps;
these are development proofs, not signed installed-app certification.

Before release, repeat native fixture operations and first-use extraction in the
installed application on macOS arm64/x64 and Windows x64. Confirm each runtime's
upstream notices, scratch-space behavior, cancellation, update cleanup and no
network/package prompt. Do not infer those platform passes from Linux packaging
or a successful version probe. The new archives add approximately 528 MiB
compressed in aggregate on Linux; installer size and extracted disk use need to
remain visible in release review.
