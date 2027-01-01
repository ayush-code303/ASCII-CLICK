<div align="center">
  <img src="public/assets/banner.png" alt="ASCII-CLICK banner" width="100%" />

# ASCII-CLICK

  <p>
    <em>Minimal, offline-first real-time ASCII &amp; pixel camera with 7 rendering engines, CRT effects, and a photo/video Studio.</em>
  </p>

  <p>
    <a href="https://github.com/ayush-code303/ASCII-CLICK/actions/workflows/ci.yml">
      <img src="https://github.com/ayush-code303/ASCII-CLICK/actions/workflows/ci.yml/badge.svg" alt="CI" />
    </a>
    <a href="https://github.com/ayush-code303/ASCII-CLICK/releases/latest">
      <img src="https://img.shields.io/github/v/release/ayush-code303/ASCII-CLICK?label=Android%20APK&color=3dff82&logo=android&logoColor=080907" alt="Latest Android Release" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/license-MIT-3dff82" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/network-0%20requests%20%2F%20offline-ecefe8" alt="100% Offline" />
  </p>

  <p>
    <a href="https://github.com/ayush-code303/ASCII-CLICK/releases/latest"><strong>Download APK</strong></a>
    ·
    <a href="#features">Features</a>
    ·
    <a href="#render-engines">Engines</a>
    ·
    <a href="#studio">Studio</a>
    ·
    <a href="#development">Development</a>
    ·
    <a href="#contributing">Contributing</a>
  </p>
</div>

---

## Overview

**ASCII-CLICK** turns your live camera feed — or any local photo or video — into crisp ASCII text, 2×4 sub-pixel Unicode Braille, classic dithered bitmaps, halftone dot screens, extruded 3D voxels, waveform scanlines, or animated digital rain.

Designed with a minimal retro-hardware terminal aesthetic: **1px pixel-crisp controls**, **bundled offline fonts** (`Silkscreen`, `JetBrains Mono`, `VT323`), **zero trackers**, **zero uploads**, and an Android APK with **no `INTERNET` permission required**.

---

## Features

- **9 real-time render engines** — switch instantly via bottom strip, horizontal swipe, or keys `1`–`9`.
- **24 ASCII character ramps + custom ramp** — from classic density ramps to box drawing, blocks, runes, binary, and geometric shades.
- **Sobel edge-aware contours** — 3×3 gradient convolution automatically overlays directional edge glyphs (`|`, `/`, `-`, `\`).
- **True 2×4 Braille dot matrix** — encodes 8 sub-pixel luminance samples per character cell (`U+2800`–`U+28FF`).
- **Auto-adjusting ratio border frame** — crisp matte crop mask, 1px border, corner L-brackets, and interior grid dynamically hug `FULL`, `4:3`, `1:1`, or `16:9` matching exported captures.
- **Live Camera Zoom & Freeze Frame** — quick zoom pills (`1×`–`5×`/`8×`), two-finger pinch-to-zoom, hardware lens zoom with digital fallback, double-tap reset, and **`FRZ`** freeze-frame editing.
- **8 CRT & analog post-processing passes** — Phosphor Glow, Bloom, Halation, RGB Chromatic Aberration, Scanlines, Vignette, Film Grain, and CRT Bezel.
- **12 hardware & retro palettes** — P31 Green, Amber CRT, Paper Mono, Ice Terminal, Night Red, Pocket 89, Blueprint, Newsprint, CGA, Commodore 64, Ironbow IR, and Solar Gold.
- **Capture Review modal** — inspect every snapshot or recorded video before deciding to **Save**, **Copy ASCII**, **View Raw Text (`VIEW TXT`)**, **Export `.TXT`/`.HTML`**, **Share**, **Edit in Studio** (uses exact cropped/zoomed **RAW READY** source frame), or **Discard** (optional Auto-Save toggle in settings).
- **Camera tools** — front/rear switch, hardware torch/screen flash, tap-to-focus reticle, retro film date stamp, mirror toggle, rule-of-thirds & crosshair grid, render quality (`FAST` / `AUTO` / `HD`), shutter countdown (`0s`, `3s`, `5s`, `10s`), haptic feedback, and calibrated **Demo Feed**.
- **Persistent Gallery** — captures (up to 16 recent items) persist locally via **IndexedDB** across reloads and app restarts, with instant review, export, or delete.
- **Offline-first Android APK** — native edge-to-edge WindowInsets support, built via GitHub Actions on every tagged release with SHA-256 checksums.

---

## Render Engines

| Key | Engine | Description | Controls |
| --- | --- | --- | --- |
| `1` | **ASCII** | BT.709 luminance mapping + optional Sobel directional edge detection | 24 ramps, custom ramp, edge threshold |
| `2` | **BRAILLE** | High-resolution 2×4 Unicode dot-matrix encoding | Dot threshold, copyable Braille text |
| `3` | **DITHER** | Ordered **Bayer 4×4 / 8×8**, **Floyd–Steinberg**, and **Atkinson** kernels | Algorithm picker, 2–8 tone levels |
| `4` | **HALFTONE** | Print-style dot screen with optional lattice rotation | Circle / square / diamond, 0°–90° angle |
| `5` | **VOXEL** | Pixel mosaic or extruded pseudo-3D luminance-height blocks | 3D extrusion toggle, color/mono |
| `6` | **LINES** | Continuous oscilloscope-style luminance waveform ribbons | Horizontal / vertical orientation |
| `7` | **MATRIX** | Animated luminance-gated digital rain with bright leading heads | Rain density slider |
| `8` | **THERMAL** | Ironbow false-color infrared imaging with hotspot reticle | Temperature bar & reticle toggle |
| `9` | **STIPPLE** | Deterministic organic ink dot-density illustration | Ink dot density slider |

---

## Studio

Switch to **Studio** from the top bar (or press `S`, or send a capture straight from Review):

- Load photos or videos via **file picker**, **drag-and-drop**, **clipboard paste** (`Ctrl`/`Cmd` + `V`), or the **Demo Scene** button.
- Apply **12 one-click presets** across **CRT**, **PRINT**, and **DIGITAL** categories.
- **Zoom, pan, and double-click reset** with **Hold-to-Compare** and interactive **Split Wipe** before/after slider.
- **Undo / Redo** history (`Ctrl`/`Cmd` + `Z`, `Ctrl`/`Cmd` + `Shift` + `Z`, `Ctrl` + `Y`).
- Video transport with Play/Pause (`Space`), Loop, Mute, timeline scrubber, and live timecode.
- **Export options**:
  - Images: `PNG`, `JPEG`, `WEBP` up to `16×` (safely capped at 4096 px max edge).
  - Text art: Copy to clipboard, `.TXT`, or standalone XSS-safe `.HTML`.
  - Video: WebM / MP4 capture (`source`, `720p`, or `1080p` at `24` or `30` FPS) with progress bar & cancel.

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `1` – `7` | Switch render engine |
| `C` | Toggle source color / monochrome |
| `I` | Toggle luminance invert |
| `G` | Cycle viewfinder grid (`NONE` → `THIRDS` → `CROSSHAIR`) |
| `S` | Toggle Camera ↔ Studio |
| `Esc` | Close active modal or drawer |
| `Space` | Play / pause video (Studio) |
| `Ctrl`/`Cmd` + `Z` | Undo (Studio) |
| `Ctrl`/`Cmd` + `Shift` + `Z` | Redo (Studio) |

---

## Android APK

Download the latest signed APK from the [GitHub Releases](https://github.com/ayush-code303/ASCII-CLICK/releases/latest) page and install it directly on Android 7.0+ (API 24+).

Every release includes:
- `ASCII-CLICK-<version>-universal.apk`
- `SHA256SUMS.txt` for verifying download integrity

### Building Locally

```bash
npm install
npm run android:sync
cd android && ./gradlew assembleDebug
```

For production release signing in CI, see [CONTRIBUTING.md](CONTRIBUTING.md#android-release-signing-secrets).

---

## Development

### Prerequisites

- Node.js `>= 20`
- npm

### Commands

```bash
npm install        # Install dependencies
npm run dev        # Start local dev server
npm run typecheck  # Strict TypeScript check
npm test           # Run Vitest unit tests
npm run build      # Typecheck + production bundle
npm run preview    # Preview dist/ locally
```

---

## Architecture

```text
src/
├── constants/    # 24 charsets, 8 phosphor palettes, 12 presets, engine metadata
├── engine/       # Pure rendering core (BT.709 LUT, Sobel, 7 renderers, 8 FX passes, exporters)
├── platform/     # Camera stream, Android/Web save, clipboard, haptics, back-button stack
├── store/        # Zustand persisted app state & Studio undo/redo history
├── components/   # Camera, ControlDrawer, Review Modal, Gallery, Studio & Export Modal
├── styles/       # Vanilla CSS pixel-hardware design system
└── __tests__/    # Vitest unit tests
```

---

## Privacy & Permissions

- **Zero network requests**: No analytics, no crash beacons, no cloud processing.
- **No `INTERNET` permission** in the Android manifest.
- `CAMERA` & `RECORD_AUDIO` are used strictly on-device when capturing photos/videos.
- Scoped storage permissions save exports locally to `Pictures/ASCII-CLICK`, `Movies/ASCII-CLICK`, or `Documents/ASCII-CLICK`.

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before opening a PR. Security reports follow [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE).
