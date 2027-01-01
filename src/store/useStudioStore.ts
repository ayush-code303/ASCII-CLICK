import { create } from 'zustand';
import type { RenderSettings, StudioSource } from '@/types';

const MAX_HISTORY = 40;

export interface HistoryStack<T> {
  past: T[];
  present: T;
  future: T[];
}

export function pushHistory<T>(stack: HistoryStack<T>, next: T): HistoryStack<T> {
  const past = [...stack.past, stack.present];
  if (past.length > MAX_HISTORY) {
    past.splice(0, past.length - MAX_HISTORY);
  }
  return { past, present: next, future: [] };
}

export function undoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.past.length === 0) return stack;
  const previous = stack.past[stack.past.length - 1];
  return {
    past: stack.past.slice(0, -1),
    present: previous,
    future: [stack.present, ...stack.future],
  };
}

export function redoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.future.length === 0) return stack;
  const next = stack.future[0];
  return {
    past: [...stack.past, stack.present],
    present: next,
    future: stack.future.slice(1),
  };
}

interface StudioState {
  source: StudioSource | null;
  zoom: number;
  panX: number;
  panY: number;
  comparing: boolean;
  splitWipe: boolean;
  splitRatio: number;
  exportOpen: boolean;
  historyPast: RenderSettings[];
  historyFuture: RenderSettings[];
  setSource: (source: StudioSource | null) => void;
  setZoom: (zoom: number) => void;
  setPan: (x: number, y: number) => void;
  resetView: () => void;
  setComparing: (comparing: boolean) => void;
  setSplitWipe: (splitWipe: boolean) => void;
  setSplitRatio: (ratio: number) => void;
  setExportOpen: (open: boolean) => void;
  recordSnapshot: (prev: RenderSettings) => void;
  popUndo: (current: RenderSettings) => RenderSettings | null;
  popRedo: (current: RenderSettings) => RenderSettings | null;
  clearHistory: () => void;
}

export const useStudioStore = create<StudioState>((set, get) => ({
  source: null,
  zoom: 1,
  panX: 0,
  panY: 0,
  comparing: false,
  splitWipe: false,
  splitRatio: 0.5,
  exportOpen: false,
  historyPast: [],
  historyFuture: [],

  setSource: (source) => {
    const prev = get().source;
    if (prev && prev.url.startsWith('blob:') && prev.url !== source?.url) {
      URL.revokeObjectURL(prev.url);
    }
    set({ source, zoom: 1, panX: 0, panY: 0 });
  },

  setZoom: (zoom) => set({ zoom: Math.max(0.25, Math.min(8, Number(zoom.toFixed(2)))) }),
  setPan: (panX, panY) => set({ panX, panY }),
  resetView: () => set({ zoom: 1, panX: 0, panY: 0 }),
  setComparing: (comparing) => set({ comparing }),
  setSplitWipe: (splitWipe) => set({ splitWipe }),
  setSplitRatio: (ratio) => set({ splitRatio: Math.max(0.05, Math.min(0.95, ratio)) }),
  setExportOpen: (exportOpen) => set({ exportOpen }),

  recordSnapshot: (prev) => {
    set((state) => {
      const nextPast = [...state.historyPast, prev];
      if (nextPast.length > MAX_HISTORY) {
        nextPast.splice(0, nextPast.length - MAX_HISTORY);
      }
      return { historyPast: nextPast, historyFuture: [] };
    });
  },

  popUndo: (current) => {
    const { historyPast, historyFuture } = get();
    if (historyPast.length === 0) return null;
    const prev = historyPast[historyPast.length - 1];
    set({
      historyPast: historyPast.slice(0, -1),
      historyFuture: [current, ...historyFuture],
    });
    return prev;
  },

  popRedo: (current) => {
    const { historyPast, historyFuture } = get();
    if (historyFuture.length === 0) return null;
    const next = historyFuture[0];
    set({
      historyPast: [...historyPast, current],
      historyFuture: historyFuture.slice(1),
    });
    return next;
  },

  clearHistory: () => set({ historyPast: [], historyFuture: [] }),
}));
