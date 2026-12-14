# Button style adoption

Status: implementation in PR #60. Scope: all editor and shared reader controls.

1. Inventory each authored button, link, disclosure, and custom selection control.
   Record its role in `docs/design/action-inventory.md`; preserve behavior.
2. Strengthen shared buttons: quiet and strong danger treatment, neutral fallback,
   wrapping labels, stable hit areas, selection indicators, reduced motion.
3. Migrate editor actions with explicit emphasis; remove competing CSS. Preserve
   native tabs, rows, file inputs, and disclosure semantics with neutral styling.
4. Review reader controls independently using reader variables, including links,
   playback, selection, image/chart targets and third-party map controls.
5. Update examples and guide; verify types, tests, UI/independence checks,
   formatting, builds, and browser states at desktop and narrow widths.

No publication schema, filesystem, data, or authoring workflow changes intended.
