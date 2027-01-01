# Changelog

All notable changes to **ASCII-CLICK** are documented in this file.

## [1.3.0] - 2027-01-01

### Added
- **Auto-adjusting aspect-ratio border frame**: crisp 1px border frame, corner L-brackets, matte crop mask, and interior rule-of-thirds/crosshair grid dynamically resize to `FULL`, `4:3`, `1:1`, or `16:9` — matching saved captures identically.
- **2 new render engines (9 total)**: **Thermal** (Ironbow false-color infrared with hotspot reticle and temperature bar) and **Stipple** (organic deterministic ink dot-density shading).
- **4 new palettes (12 total)** — CGA Retro, Commodore 64, Ironbow IR, and Solar Gold — plus 2 new presets (*Ink Stipple*, *Thermal IR* — 14 total).
- **Live Camera Zoom**: quick pills (`1×`–`5×`/`8×`), configurable max zoom range (`3×` / `5×` / `8×`), hardware lens zoom when supported with seamless digital crop fallback, two-finger **pinch-to-zoom**, double-tap reset, and `Z` shortcut.
- **Freeze Frame (`FRZ`)**: pause a live camera moment to tune engines, palettes, charsets, and effects before snapping.
- **Hardware Torch / Flash toggle** (rear LED torch when supported, screen flash fallback on front cam), **Tap-to-Focus reticle**, and **Retro Film Date Stamp** (`'27 01 01`).
- **Studio zoom controls**: explicit `−` / `100%` / `+` buttons (`0.25×`–`8×`), two-finger touch pinch-to-zoom, and bounded pan clamping.

### Fixed
- **Enlarged buttons & ergonomics**: upgraded top bar buttons (`42px`), engine chips (`38px`), dock buttons (`48px`), drawer tabs (`44px`), slider thumbs (`24px`), and primary shutter (`80px`).
- **Honest capture scale range**: `computeCaptureDimensions()` shows true saved pixel dimensions and effective scale with clear 4096 px capping notices instead of silent clamping.
- **Android 15/16 edge-to-edge WindowInsets fix** in `MainActivity.java` preventing status bar and gesture bar overlap on phones.
- **Safe recording & framing**: stops active recording cleanly on camera flip; stores ratio-cropped & zoomed raw frames for exact Studio handoff; hides keyboard-only `?` button on touch devices.

## [1.2.0] - 2026-12-30

### Added
- **Persistent IndexedDB Gallery**: captures (including raw Studio frames and ASCII text) survive page reloads and Android app restarts with safe storage caps and fallback handling.
- **Clickable `?` Shortcuts Button** in the desktop top HUD opening the `KEYS // SHORTCUTS` cheat sheet.

### Performance
- **Reusable grayscale buffer & memoized tone LUT** in `pipeline.ts`, cutting per-frame heap allocations and GC jitter on mobile WebViews.
- **Quantized color-run `fillStyle` caching** in the ASCII renderer to eliminate redundant Canvas state updates.

### Fixed
- **Studio raw-frame scaling bug**: Studio preview and export now always read intrinsic `naturalWidth`/`naturalHeight` (or `videoWidth`/`videoHeight`), preventing upscaled capture metadata from shrinking raw frames into the top-left corner.
- Improved contrast luminance threshold so Newsprint orange (`#ff5a1f`) active controls render with crisp dark ink.
- Balanced the 7th engine button (`7. MATRIX`) across both columns in the `SYS.CTRL` grid.

## [1.1.0] - 2026-12-30

### Added
- **Raw frame handoff to Studio**: snapshots retain an un-processed source frame (`rawDataUrl`) so opening Studio from Review lets you switch engines and presets cleanly without double ASCII-on-ASCII processing.
- **Independent Studio state**: Studio edits an isolated working copy of settings with a dedicated **`→ CAM`** header button to sync your tuned look back to Camera when desired.
- **Live ASCII / Braille Text Inspector (`VIEW TXT`)** inside Capture Review Modal to inspect and highlight raw text output before copying or exporting.
- **Render Quality selector** (`FAST` / `AUTO` / `HD`) in Output settings for smooth performance across budget and flagship Android phones.
- **`SPACE` shutter shortcut** in Camera view and **`?` Keyboard Shortcuts Cheat Sheet** modal.

### Fixed
- Dynamic ITU-R BT.709 luminance-aware **`--accent-fg`** contrast token ensuring crisp readable text on every active engine chip, button, and shutter control across all 8 palettes.
- Mobile horizontal engine strip left-edge clipping bug on `390px` viewports (`flex-start` scroll alignment with subtle edge fade mask).
- Per-engine canvas `image-rendering` mode (`pixelated` strictly for Dither / flat Voxel; smooth glyph/dot rendering for ASCII, Braille, Halftone, Lines, Matrix).
- Larger compact mobile touch targets (`32–36px`) and tucked Demo Feed pill positioning.
- Proper `rawDataUrl` object URL revocation when removing or clearing Gallery items.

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
