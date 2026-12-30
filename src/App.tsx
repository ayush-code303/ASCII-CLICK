import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { CameraView } from '@/components/camera/CameraView';
import { ControlDrawer } from '@/components/controls/ControlDrawer';
import { GalleryDrawer } from '@/components/gallery/GalleryDrawer';
import { CaptureReviewModal } from '@/components/review/CaptureReviewModal';
import { StudioView } from '@/components/studio/StudioView';
import { ToastBar } from '@/components/ui/Primitives';
import { ENGINE_META, PALETTES } from '@/constants';
import { parseHex } from '@/engine/lut';
import { initNativeBackButton, registerBackHandler } from '@/platform/nativeBack';
import { useAppStore } from '@/store/useAppStore';

export function App() {
  const route = useAppStore((s) => s.route);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const setRoute = useAppStore((s) => s.setRoute);
  const setDrawerOpen = useAppStore((s) => s.setDrawerOpen);
  const setGalleryOpen = useAppStore((s) => s.setGalleryOpen);
  const setReviewCapture = useAppStore((s) => s.setReviewCapture);
  const showToast = useAppStore((s) => s.showToast);

  // Sync dynamic phosphor accent CSS variables to active palette/foreground
  useEffect(() => {
    const pal = PALETTES.find((p) => p.id === settings.paletteId);
    const accent = pal ? pal.accent : settings.foreground;
    const rgb = parseHex(accent);
    const root = document.documentElement;
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent-dim', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.14)`);
    root.style.setProperty('--accent-glow', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.36)`);
  }, [settings.paletteId, settings.foreground]);

  // Configure native Android status bar & hardware back button stack
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
      void StatusBar.setBackgroundColor({ color: '#080907' }).catch(() => {});
    }
    initNativeBackButton();

    return registerBackHandler(() => {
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
  }, []);

  // Global keyboard shortcuts for fast power-user navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape') {
        setReviewCapture(null);
        setGalleryOpen(false);
        setDrawerOpen(false);
        return;
      }

      const engineByKey = ENGINE_META.find((m) => m.key === e.key);
      if (engineByKey) {
        updateSettings({ engine: engineByKey.id });
        showToast(`ENGINE :: ${engineByKey.label}`);
        return;
      }

      switch (e.key.toLowerCase()) {
        case 'c':
          updateSettings({ colorMode: !useAppStore.getState().settings.colorMode });
          showToast(useAppStore.getState().settings.colorMode ? 'COLOR ON' : 'MONO ON');
          break;
        case 'i':
          updateSettings({ invert: !useAppStore.getState().settings.invert });
          showToast(useAppStore.getState().settings.invert ? 'INVERT ON' : 'INVERT OFF');
          break;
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
      <ToastBar />
    </>
  );
}
