# Contributing to ASCII-CLICK

Thanks for considering contributing to **ASCII-CLICK**! Every bug report, feature idea, shader improvement, and pull request helps keep this camera fast, minimal, and offline-first.

## Local Development

### Prerequisites

- **Node.js** 20+ and **npm**
- (Optional for Android builds) **JDK 21** and **Android SDK** (API 35/36)

### Setup

```bash
git clone https://github.com/ayush-code303/ASCII-CLICK.git
cd ASCII-CLICK
npm install
npm run dev
```

### Verification Commands

Before opening a pull request, make sure all checks pass:

```bash
npm run typecheck
npm test
npm run build
```

## Project Architecture

- `src/engine/` — Pure, framework-agnostic rendering algorithms (LUT, Sobel edge detector, 7 renderers, CRT post-processing passes, TXT/HTML exporters).
- `src/components/` — Minimal pixel-hardware UI for Camera, Controls, Review Modal, Gallery, and Studio.
- `src/store/` — Zustand state stores for persisted settings and Studio undo/redo history.
- `src/platform/` — Web/Capacitor Android abstractions (camera stream, saving media, clipboard, haptics, back button).
- `src/styles/` — Vanilla CSS design system (`tokens.css`, `base.css`, `layout.css`, `controls.css`, `animations.css`).
- `src/__tests__/` — Vitest unit tests covering mathematical and export correctness.

## Pull Request Guidelines

1. Branch from `main` using a descriptive name (e.g. `feat/custom-dither-kernel` or `fix/ios-safari-capture`).
2. Keep changes focused and minimal; avoid introducing heavy runtime dependencies.
3. Add or update unit tests in `src/__tests__/` when modifying `src/engine/` or store logic.
4. Keep the app 100% client-side and offline-first — never add analytics, trackers, or external uploads.
5. Verify both desktop and compact mobile (`390×844`) layouts.

## Android Release Signing Secrets

The GitHub Actions APK workflow builds an installable signed APK automatically on every tagged release. For permanent upgrade-safe production signing, repository maintainers can configure these GitHub Secrets:

| Secret | Description |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded `.jks` or `.keystore` file |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore store password |
| `ANDROID_KEY_ALIAS` | Key alias inside the keystore |
| `ANDROID_KEY_PASSWORD` | Password for the key alias |

If those secrets are not configured, CI automatically generates a temporary signing key so release APKs remain properly signed and installable for testing.
