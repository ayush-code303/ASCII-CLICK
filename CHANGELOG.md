# Changelog

All notable changes to **ASCII-CLICK** are documented in this file.

## [1.0.0] - 2026-12-30

### Added
- 7 real-time render engines: **ASCII**, **Braille (2×4)**, **Dither** (Bayer 4×4, Bayer 8×8, Floyd–Steinberg, Atkinson), **Halftone** (circle, square, diamond, rotatable angle), **Voxel** (flat & 3D extruded blocks), **Lines** (horizontal & vertical ribbons), and **Matrix** (luminance-gated digital rain).
- 24 curated ASCII character ramps plus sanitized custom ramp support.
- 3×3 Sobel gradient edge detection with directional ASCII contour glyphs (`|`, `/`, `-`, `\`).
- 8 CRT & analog post-processing effects (Glow, Bloom, Halation, Chromatic Aberration, Scanlines, Vignette, Film Grain, CRT Bezel).
- 8 hardware phosphor palettes with dynamic UI accent tinting, hex pickers, FG/BG swap, and randomizer.
- Minimal pixel-hardware UI with bundled offline fonts (`Silkscreen`, `JetBrains Mono`, `VT323`) and snappy micro-animations.
- Live Camera viewfinder with calibrated procedural Demo Feed fallback, swipe-to-cycle engines, shutter timer (`0s`/`3s`/`5s`/`10s`), composition grid overlays, aspect crops, screen flash, and video recording.
- **Capture Review Modal** with preview, Save, Copy ASCII, `.TXT`/`.HTML` export, Share, Studio handoff, and Discard (plus optional Auto-Save toggle).
- Session **Captures Gallery** drawer.
- **Studio** photo & video editor with drag-drop, clipboard paste, 12 categorized presets, zoom/pan, hold-to-compare, split-wipe slider, undo/redo history, video transport, and high-res photo/text/video export.
- Capacitor 8 Android native project with offline manifest (no `INTERNET` permission), adaptive icons, dark obsidian splash screen, and hardware back-button stack.
- GitHub Actions workflows for CI verification, signed Android APK releases with SHA-256 checksums, and optional GitHub Pages deployment.
- 28 Vitest unit tests across LUT, Sobel, Braille, dithering, exporters, and undo/redo history.
