import { create } from 'zustand';
import { DEFAULT_EFFECTS, DEFAULT_SETTINGS, STORAGE_KEYS } from '@/constants';
import {
  clearPersistedGallery,
  deletePersistedCapture,
  loadPersistedGallery,
  persistCapture,
} from '@/platform/galleryDb';
import type {
  AppRoute,
  CaptureItem,
  ControlTab,
  EffectsSettings,
  RenderSettings,
  RenderStats,
} from '@/types';

function loadSavedSettings(): RenderSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<RenderSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      effects: {
        ...DEFAULT_EFFECTS,
        ...(parsed.effects ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function persistSettings(settings: RenderSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export interface ToastNotice {
  id: number;
  message: string;
  tone: 'ok' | 'warn' | 'err';
}

interface AppState {
  route: AppRoute;
  settings: RenderSettings;
  drawerOpen: boolean;
  galleryOpen: boolean;
  helpOpen: boolean;
  activeTab: ControlTab;
  reviewCapture: CaptureItem | null;
  gallery: CaptureItem[];
  stats: RenderStats;
  toast: ToastNotice | null;
  useDemoFeed: boolean;
  setRoute: (route: AppRoute) => void;
  updateSettings: (patch: Partial<RenderSettings>) => void;
  updateEffect: <K extends keyof EffectsSettings>(
    key: K,
    patch: Partial<EffectsSettings[K]>,
  ) => void;
  resetSettings: () => void;
  setDrawerOpen: (open: boolean) => void;
  setGalleryOpen: (open: boolean) => void;
  setHelpOpen: (open: boolean) => void;
  setActiveTab: (tab: ControlTab) => void;
  setReviewCapture: (item: CaptureItem | null) => void;
  hydrateGallery: () => Promise<void>;
  addCaptureToGallery: (item: CaptureItem) => void;
  removeCaptureFromGallery: (id: string) => void;
  clearGallery: () => void;
  setStats: (stats: RenderStats) => void;
  showToast: (message: string, tone?: 'ok' | 'warn' | 'err') => void;
  dismissToast: () => void;
  setUseDemoFeed: (demo: boolean) => void;
}

let toastTimer: number | undefined;
let toastSeq = 1;

export const useAppStore = create<AppState>((set, get) => ({
  route: 'camera',
  settings: loadSavedSettings(),
  drawerOpen: false,
  galleryOpen: false,
  helpOpen: false,
  activeTab: 'engine',
  reviewCapture: null,
  gallery: [],
  stats: {
    fps: 0,
    renderMs: 0,
    cols: 0,
    rows: 0,
    width: 0,
    height: 0,
    backend: 'main',
  },
  toast: null,
  useDemoFeed: false,

  setRoute: (route) => set({ route }),

  updateSettings: (patch) => {
    const next: RenderSettings = {
      ...get().settings,
      ...patch,
      effects: patch.effects
        ? { ...get().settings.effects, ...patch.effects }
        : get().settings.effects,
    };
    persistSettings(next);
    set({ settings: next });
  },

  updateEffect: (key, patch) => {
    const current = get().settings;
    const next: RenderSettings = {
      ...current,
      effects: {
        ...current.effects,
        [key]: {
          ...current.effects[key],
          ...patch,
        },
      },
    };
    persistSettings(next);
    set({ settings: next });
  },

  resetSettings: () => {
    persistSettings(DEFAULT_SETTINGS);
    set({ settings: DEFAULT_SETTINGS });
    get().showToast('SETTINGS RESET');
  },

  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  setGalleryOpen: (galleryOpen) => set({ galleryOpen }),
  setHelpOpen: (helpOpen) => set({ helpOpen }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setReviewCapture: (reviewCapture) => set({ reviewCapture }),

  hydrateGallery: async () => {
    const items = await loadPersistedGallery();
    if (items.length > 0 && get().gallery.length === 0) {
      set({ gallery: items });
    }
  },

  addCaptureToGallery: (item) => {
    set((state) => {
      const next = [item, ...state.gallery.filter((g) => g.id !== item.id)].slice(0, 24);
      return { gallery: next };
    });
    void persistCapture(item);
  },

  removeCaptureFromGallery: (id) => {
    set((state) => {
      const target = state.gallery.find((g) => g.id === id);
      if (target) {
        if (target.dataUrl.startsWith('blob:')) URL.revokeObjectURL(target.dataUrl);
        if (target.rawDataUrl?.startsWith('blob:')) URL.revokeObjectURL(target.rawDataUrl);
      }
      return { gallery: state.gallery.filter((g) => g.id !== id) };
    });
    void deletePersistedCapture(id);
  },

  clearGallery: () => {
    const items = get().gallery;
    for (const item of items) {
      if (item.dataUrl.startsWith('blob:')) URL.revokeObjectURL(item.dataUrl);
      if (item.rawDataUrl?.startsWith('blob:')) URL.revokeObjectURL(item.rawDataUrl);
    }
    set({ gallery: [] });
    void clearPersistedGallery();
  },

  setStats: (stats) => set({ stats }),

  showToast: (message, tone = 'ok') => {
    if (toastTimer) window.clearTimeout(toastTimer);
    const id = ++toastSeq;
    set({ toast: { id, message, tone } });
    toastTimer = window.setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 2100);
  },

  dismissToast: () => set({ toast: null }),
  setUseDemoFeed: (useDemoFeed) => set({ useDemoFeed }),
}));
