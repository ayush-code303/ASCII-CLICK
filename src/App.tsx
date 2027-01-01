import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { CameraView } from '@/components/camera/CameraView';
import { ControlDrawer } from '@/components/controls/ControlDrawer';
import { GalleryDrawer } from '@/components/gallery/GalleryDrawer';
import { CaptureReviewModal } from '@/components/review/CaptureReviewModal';
import { StudioView } from '@/components/studio/StudioView';
import { IconClose } from '@/components/ui/PixelIcons';
import { ToastBar } from '@/components/ui/Primitives';
import { ENGINE_META, PALETTES } from '@/constants';
import { contrastTextColor, parseHex } from '@/engine/lut';
import { initNativeBackButton, registerBackHandler } from '@/platform/nativeBack';
import { useAppStore } from '@/store/useAppStore';

const SHORTCUTS: ReadonlyArray<[string, string]> = [
  ['1–9', 'Switch render engine'],
  ['SPACE', 'Snap shutter / Play video'],
  ['Z', 'Reset camera zoom to 1×'],
  ['C', 'Toggle color / mono'],
  ['I', 'Invert luminance'],
  ['G', 'Cycle grid overlay'],
  ['S', 'Toggle Camera / Studio'],
  ['CTRL+Z', 'Undo (Studio)'],
  ['CTRL+⇧+Z', 'Redo (Studio)'],
  ['?', 'Show shortcuts help'],
  ['ESC', 'Close active drawer/modal'],
];

export function App() {
  const route = useAppStore((s) => s.route);
  const settings = useAppStore((s) => s.settings);
  const helpOpen = useAppStore((s) => s.helpOpen);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const setRoute = useAppStore((s) => s.setRoute);
  const setDrawerOpen = useAppStore((s) => s.setDrawerOpen);
  const setGalleryOpen = useAppStore((s) => s.setGalleryOpen);
  const setHelpOpen = useAppStore((s) => s.setHelpOpen);
  const setReviewCapture = useAppStore((s) => s.setReviewCapture);
  const hydrateGallery = useAppStore((s) => s.hydrateGallery);
  const showToast = useAppStore((s) => s.showToast);

  useEffect(() => {
    void hydrateGallery();
  }, [hydrateGallery]);

  // Sync dynamic phosphor accent + guaranteed high-contrast --accent-fg token
  useEffect(() => {
    const pal = PALETTES.find((p) => p.id === settings.paletteId);
    const accent = pal ? pal.accent : settings.foreground;
    const rgb = parseHex(accent);
    const root = document.documentElement;
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent-fg', contrastTextColor(accent));
    root.style.setProperty('--accent-dim', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.14)`);
    root.style.setProperty('--accent-glow', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.36)`);
  }, [settings.paletteId, settings.foreground]);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
      void StatusBar.setBackgroundColor({ color: '#080907' }).catch(() => {});
    }
    initNativeBackButton();

    return registerBackHandler(() => {
      if (helpOpen) {
        setHelpOpen(false);
        return true;
      }
      const state = useAppStore.getState();
      if (state.reviewCapture) {
        state.setReviewCapture(null);
        return true;
      }
      if (state.galleryOpen) {
        state.setGalleryOpen(false);
        return true;
      }
      if (state.drawerOpen) {
        state.setDrawerOpen(false);
        return true;
      }
      if (state.route === 'studio') {
        state.setRoute('camera');
        return true;
      }
      return false;
    });
  }, [helpOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape') {
        setHelpOpen(false);
        setReviewCapture(null);
        setGalleryOpen(false);
        setDrawerOpen(false);
        return;
      }

      if (e.key === '?') {
        setHelpOpen(!useAppStore.getState().helpOpen);
        return;
      }

      const engineByKey = ENGINE_META.find((m) => m.key === e.key);
      if (engineByKey) {
        updateSettings({ engine: engineByKey.id });
        showToast(`ENGINE :: ${engineByKey.label}`);
        return;
      }

      switch (e.key.toLowerCase()) {
        case 'z':
          updateSettings({ cameraZoom: 1 });
          showToast('ZOOM 1.0×');
          break;
        case 'c': {
          const next = !useAppStore.getState().settings.colorMode;
          updateSettings({ colorMode: next });
          showToast(next ? 'COLOR ON' : 'MONO ON');
          break;
        }
        case 'i': {
          const next = !useAppStore.getState().settings.invert;
          updateSettings({ invert: next });
          showToast(next ? 'INVERT ON' : 'INVERT OFF');
          break;
        }
        case 'g': {
          const cycle: Array<'none' | 'thirds' | 'crosshair'> = ['none', 'thirds', 'crosshair'];
          const cur = useAppStore.getState().settings.gridOverlay;
          const next = cycle[(cycle.indexOf(cur) + 1) % cycle.length];
          updateSettings({ gridOverlay: next });
          showToast(`GRID :: ${next.toUpperCase()}`);
          break;
        }
        case 's':
          setRoute(useAppStore.getState().route === 'camera' ? 'studio' : 'camera');
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setDrawerOpen, setGalleryOpen, setReviewCapture, setRoute, showToast, updateSettings]);

  return (
    <>
      {route === 'camera' ? (
        <>
          <CameraView />
          <ControlDrawer />
        </>
      ) : (
        <StudioView />
      )}
      <GalleryDrawer />
      <CaptureReviewModal />
      {helpOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHelpOpen(false);
          }}
        >
          <div className="modal-card" style={{ maxWidth: 520 }}>
            <div className="modal-card__head">
              <span className="modal-card__title">KEYS // SHORTCUTS</span>
              <button
                type="button"
                className="px-btn px-btn--sm px-btn--icon"
                aria-label="Close shortcuts"
                onClick={() => setHelpOpen(false)}
              >
                <IconClose size={12} />
              </button>
            </div>
            <div className="modal-card__body">
              <div className="shortcuts-grid">
                {SHORTCUTS.map(([key, desc]) => (
                  <div key={key} className="shortcut-row">
                    <kbd>{key}</kbd>
                    <span>{desc}</span>
                  </div>
                ))}
              </div>
              <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Tip: Swipe left or right on the live viewfinder to cycle engines on touch devices.
              </p>
            </div>
          </div>
        </div>
      )}
      <ToastBar />
    </>
  );
}
