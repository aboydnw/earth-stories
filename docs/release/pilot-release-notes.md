**This is an unsigned pilot build for named testers. It is not a released
product, and Apple has not checked it.**

macOS will refuse to open it until you explicitly allow it. The
[macOS pilot guide](https://github.com/aboydnw/earth-stories/blob/main/docs/pilot-macos.md)
has the two ways past that, what to expect on first launch, and what is worth
trying.

Download the `.dmg` matching your Mac: `arm64` for Apple silicon, `x64` for
Intel. **About This Mac** tells you which.

## Changes in 0.1.0-pilot.2

- Multi-file data imports with automatic preparation, retained originals and
  confirmed cancellation of an entire upload batch.
- Faster tiled raster viewing and support for additional vector, scientific
  raster and point-cloud inputs; connected Zarr remains a connection workflow.
- Editable raster class labels/colors, annual raster playback, swipe comparison
  and author-supplied scientific evidence.
- Guided-tour stops save map positions automatically and transition smoothly
  when changing datasets.
- Clearer story and data row actions, with contextual menus and guarded deletion.
- An editable Great Salt Lake annual raster example and packaged example assets.
- Conversions awaiting tool approval no longer block other queued work.

The app bundles raster, multidimensional and point-cloud tools. Installer and
first-use disk requirements are larger than earlier candidates. Test first-use
extraction, offline imports, cancellation and restart on your own Mac; Linux
development tests do not establish installed macOS behavior.

## Known gaps

- Unsigned and not notarized.
- No automatic updates; a new pilot is a new download.
- Upgrade and uninstall behavior is unverified across machines. Keep your
  stories folder separate from the application.
- The MCP server does not connect to the packaged application.

## Verifying your download

`SHA256SUMS.txt` lists the checksum of each artifact:

```bash
shasum -a 256 -c earth-stories-0.1.0-pilot.2-SHA256SUMS.txt
```

The release manifest records `signed: false` and `releaseReady: false`. That is
accurate and deliberate for a pilot.
