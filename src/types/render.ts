export type EngineId =
  | 'ascii'
  | 'braille'
  | 'dither'
  | 'halftone'
  | 'voxel'
  | 'lines'
  | 'matrix'
  | 'thermal'
  | 'stipple';

export type DitherAlgorithm = 'bayer4' | 'bayer8' | 'floyd-steinberg' | 'atkinson';
export type HalftoneShape = 'circle' | 'square' | 'diamond';
export type LineOrientation = 'horizontal' | 'vertical';
export type AspectMode = 'full' | '1:1' | '4:3' | '16:9';
export type GridOverlay = 'none' | 'thirds' | 'crosshair';
export type OutputCodec = 'png' | 'jpeg' | 'webp';
export type RenderQuality = 'fast' | 'balanced' | 'hd';
export type AppRoute = 'camera' | 'studio';
export type ControlTab = 'engine' | 'tone' | 'fx' | 'output';
export type TimerSeconds = 0 | 3 | 5 | 10;

export interface EffectParam {
  enabled: boolean;
  /** Intensity from 0 to 100. */
  amount: number;
}

export interface EffectsSettings {
  glow: EffectParam;
  bloom: EffectParam;
  halation: EffectParam;
  chromatic: EffectParam;
  scanlines: EffectParam;
  vignette: EffectParam;
  grain: EffectParam;
  crtFrame: EffectParam;
}

export interface RenderSettings {
  engine: EngineId;
  /** Output cell size in CSS/canvas pixels (4 to 28). */
  cellSize: number;
  /** Contrast multiplier (0.5 to 3.0). */
  contrast: number;
  /** Brightness offset (-100 to +100). */
  brightness: number;
  /** Gamma curve exponent (0.5 to 2.2). */
  gamma: number;
  invert: boolean;
  colorMode: boolean;
  foreground: string;
  background: string;
  paletteId: string;
  charsetId: string;
  customCharset: string;
  sobelEdges: boolean;
  sobelThreshold: number;
  /** Braille dot threshold (0 to 255). */
  brailleThreshold: number;
  ditherAlgorithm: DitherAlgorithm;
  ditherLevels: number;
  halftoneShape: HalftoneShape;
  halftoneAngle: number;
  voxel3D: boolean;
  lineOrientation: LineOrientation;
  matrixDensity: number;
  /** Stipple organic dot density (20 to 100). */
  stippleDensity: number;
  /** Thermal camera HUD crosshair / heat bar overlay. */
  thermalHud: boolean;
  /** Live camera zoom multiplier (1.0 to maxZoom). */
  cameraZoom: number;
  /** Configurable max camera zoom ceiling (3, 5, or 8). */
  maxZoom: 3 | 5 | 8;
  /** Burn-in retro dot-matrix date stamp onto preview and captures. */
  dateStamp: boolean;
  effects: EffectsSettings;
  captureScale: number;
  codec: OutputCodec;
  renderQuality: RenderQuality;
  aspect: AspectMode;
  mirror: boolean;
  gridOverlay: GridOverlay;
  timerSeconds: TimerSeconds;
  autoSave: boolean;
  haptics: boolean;
  screenFlash: boolean;
}

export interface RenderStats {
  fps: number;
  renderMs: number;
  cols: number;
  rows: number;
  width: number;
  height: number;
  backend: 'worker' | 'main';
}

export interface PalettePreset {
  id: string;
  label: string;
  fg: string;
  bg: string;
  accent: string;
  code: string;
}

export interface StudioPreset {
  id: string;
  name: string;
  category: 'CRT' | 'PRINT' | 'DIGITAL';
  description: string;
  patch: Partial<RenderSettings>;
}
