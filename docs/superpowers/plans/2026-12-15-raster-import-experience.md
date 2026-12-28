# Raster import experience

Approved scope: include common raster conversion tools in desktop artifacts;
retain optional downloads for other capabilities; avoid repeated development
setup prompts; adapt CNG's import interactions to the independent local service.

Implementation:

1. Add disk-backed readiness checks to standalone configuration, keyed to the
   current manifest/lock and a real Python import probe. Test restarts and stale
   environments. Keep explicit approval for genuinely missing optional tools.
2. Package the locked raster environment with pinned, checksum-verified
   pixi-pack/pixi-unpack. Ship a platform-specific archive plus unpacker and a
   digest manifest. Prepare locally from bundled bytes, with completion markers,
   containment, no network fallback, and a direct Python worker command. Test
   corruption, wrong targets, interrupted setup, repeat use, and real offline
   raster conversion. Update resource manifests and platform packaging hooks.
3. Adapt CNG's file selection, stage progress and completion summary using shared
   Earth Stories controls. Keep currently supported workspace formats explicit;
   preserve existing story-specific variable/column configuration. Show byte
   upload progress and cancellation, preparation stages, retry and original vs
   prepared sizes. Keep dependency versions in an optional details disclosure
   and workspace Settings rather than the main import text.
4. Verify targeted regressions, full root suite, typecheck, builds, independence,
   UI contracts, Storybook, browser import, packaging/resource smoke, and offline
   worker. Preserve unrelated local files and update PR #63. Signing and native
   macOS/Windows execution remain target-machine release evidence, not claims
   inferred from Linux verification.
