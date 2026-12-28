# Pilot release checklist (unsigned macOS)

The sequence for cutting an unsigned macOS pilot and handing it to named
testers. This does **not** satisfy the
[desktop release readiness](desktop-release-readiness.md) publication gate; see
the pilot disposition section there for what is deliberately deferred.

Everything here runs on a Mac. electron-builder cannot produce macOS artifacts
on Linux, so the development VM cannot cut this release.

## 1. Build

The release version is the `version` field in `apps/desktop/package.json`.
electron-builder names every artifact from it, and the metadata commands below
refuse artifacts that carry any other version. It is `0.1.0-pilot.2` today; for
the next pilot, bump it in a committed change _before_ building, and use the
same value everywhere below.

Run the commands in this checklist from the repository root of a clean
checkout on the Mac:

```bash
corepack enable
yarn install
yarn typecheck && yarn test && yarn check:independence && yarn check:ui
yarn build
yarn workspace @earth-stories/desktop package:mac
# Apple Silicon uses mac-arm64; Intel uses mac.
APP_DIRECTORY=mac
if [ "$(node -p 'process.arch')" = arm64 ]; then APP_DIRECTORY=mac-arm64; fi
yarn workspace @earth-stories/desktop verify:resources \
  --resources "build/artifacts/$APP_DIRECTORY/earth-stories.app/Contents/Resources" \
  --icon build/icon.icns
```

`package:mac` builds the architecture of the current Mac into
`apps/desktop/build/artifacts`. Run separately on Apple Silicon and Intel Macs;
verify only the matching unpacked application on each machine. It sets
`CSC_IDENTITY_AUTO_DISCOVERY=false` so electron-builder does not reach into the
keychain and sign with an unrelated identity.

The resource check inspects the matching unpacked Mac application, including the
packaged icon's bytes. Yarn runs workspace scripts from `apps/desktop`, so
their path arguments are relative to that directory. The verifier's default
resource location is the Linux unpacked build; use the explicit Mac paths above.

## 2. Record checksums and notices

Yarn runs each workspace script from `apps/desktop`, so the metadata arguments
below are relative to that directory. Keep your shell at the repository root
for the other commands in this checklist.

```bash
yarn workspace @earth-stories/desktop release:metadata \
  --artifacts build/artifacts \
  --version 0.1.0-pilot.2 \
  --notices build/resources/credits/THIRD_PARTY_NOTICES.md

yarn workspace @earth-stories/desktop release:verify \
  --artifacts build/artifacts \
  --version 0.1.0-pilot.2 \
  --notices build/resources/credits/THIRD_PARTY_NOTICES.md
```

The generated manifest records `signed: false`, `manifestSigned: false`, and
`releaseReady: false`. Those values are correct for a pilot. Nothing in this
checklist should change them.

## 3. Install it yourself first

Mount the built `.dmg`, install it, and work through the exercise list in
[the tester guide](../pilot-macos.md) on your own machine. A pilot the author
has not installed from the distributed artifact is not a pilot — the build
directory works long before the shipped `.dmg` does.

Confirm specifically that:

- the Gatekeeper steps in the tester guide actually match what macOS does on
  your version, and
- the app icon appears in the dock and in the installer, rather than the
  default Electron logo.

If either is wrong, fix the guide before publishing, not after.

## 4. Settle what the artifact redistributes

The bundled fonts are clear: Plus Jakarta Sans and DM Mono are both SIL OFL
1.1, ship from npm packages carrying their license text, and are recorded in
the third-party notices.

The offline DuckDB runtime is roughly 120 MB of the artifact, and its spatial
extension embeds GDAL and a tree of native libraries.
[The runtime SBOM](offline-runtime-sbom.md) now inventories that tree
component by component. Every component requiring a text notice ships one in
`credits/runtime/`; SQLite is public domain and has no text payload. Confirm
every expected payload is present and non-empty in the built artifact:

```bash
for notice in \
  DUCKDB_LICENSE DUCKDB_WASM_LICENSE DUCKDB_SPATIAL_LICENSE GDAL_LICENSE \
  GEOS_LICENSE PROJ_LICENSE LIBTIFF_LICENSE LIBJPEG_TURBO_LICENSE \
  NLOHMANN_JSON_LICENSE EXPAT_LICENSE ZLIB_LICENSE LIBDEFLATE_LICENSE \
  LIBGEOTIFF_LICENSE JSON_C_LICENSE LERC_LICENSE; do
  test -s "apps/desktop/build/resources/viewer/credits/runtime/$notice" || exit 1
done
```

One question is left, and it is legal rather than technical: **GEOS 3.13.0 is
LGPL-2.1-only** and is statically linked into the spatial extension. The
binaries are the official unmodified signed upstream artifacts, and the SBOM
records the source, build manifest, and toolchain baseline needed to relink.

A public pre-release redistributes that runtime to anyone who downloads it.
Before publishing publicly, either:

- get a decision on whether shipping the unmodified upstream binary with the
  full LGPL-2.1 text and cited corresponding source satisfies §6, or
- distribute the pilot privately instead, which keeps the question where it
  already is — a public-release gate rather than a pilot one.

Do not publish publicly while that question is open.

## 5. Publish as a pre-release

```bash
gh release create v0.1.0-pilot.2 \
  --repo aboydnw/earth-stories \
  --prerelease \
  --title "Earth Stories 0.1.0-pilot.2 (unsigned macOS pilot)" \
  --notes-file docs/release/pilot-release-notes.md \
  apps/desktop/build/artifacts/earth-stories-0.1.0-pilot.2-mac-arm64.dmg \
  apps/desktop/build/artifacts/earth-stories-0.1.0-pilot.2-mac-x64.dmg \
  apps/desktop/build/artifacts/earth-stories-0.1.0-pilot.2-mac-arm64.zip \
  apps/desktop/build/artifacts/earth-stories-0.1.0-pilot.2-mac-x64.zip \
  apps/desktop/build/artifacts/earth-stories-0.1.0-pilot.2-SHA256SUMS.txt \
  apps/desktop/build/artifacts/earth-stories-0.1.0-pilot.2-release-manifest.json \
  apps/desktop/build/artifacts/earth-stories-0.1.0-pilot.2-THIRD_PARTY_NOTICES.md
```

The macOS target builds a `.dmg` and a `.zip` for each architecture, and the
metadata command records all four. Upload all four or the checksum file will
reference artifacts nobody can download. Testers want the `.dmg`; the `.zip`
exists so the manifest stays honest.

The repository is public, so the artifact is publicly downloadable even as a
pre-release. The release notes must therefore say plainly, above the fold, that
the build is unsigned and intended for named testers.

## 6. Withdrawal

Decided before publishing, not after something goes wrong:

```bash
gh release delete v0.1.0-pilot.2 --repo aboydnw/earth-stories --yes
git push --delete origin v0.1.0-pilot.2
```

Tell every tester directly when a build is withdrawn. There is no update
mechanism in the pilot, so a withdrawn build keeps running until each person
deletes it themselves.

## Regenerating the icon

The product mark is generated, not hand-drawn:

```bash
python3 apps/desktop/scripts/make-icon.py apps/desktop/build
```

It needs Python with Pillow. The output is committed, so this is only necessary
when the mark itself changes.

## Automated unsigned candidate builds

The Desktop artifacts workflow accepts an explicit `unsigned_macos_pilot=true`
manual input. It builds Apple Silicon and Intel candidates using the existing
unsigned command, without signing credentials, and uploads installers, checksums,
and notices for 14 days. Signed all-platform packaging remains
the default for ordinary dispatches and version tags. This option requires a
`-pilot.N` package version and does not create a tag or GitHub release.

Workflow artifacts can be downloaded by signed-in users with repository read
access. They are not a personal-only handoff. Review redistribution obligations
before dispatching; install and validate the exact DMG before handing it to testers.
The existing signing, redistribution and installed-app gates remain separate.
