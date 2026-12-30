import type { AspectMode, RenderSettings } from '@/types';
import { applyPostEffects } from './effects';
import { buildToneLut, luminance } from './lut';
import { renderAscii } from './renderers/ascii';
import { renderBraille } from './renderers/braille';
import { renderDither } from './renderers/dither';
import { renderHalftone } from './renderers/halftone';
import { renderLines } from './renderers/lines';
import { renderMatrix } from './renderers/matrix';
import { renderVoxel } from './renderers/voxel';

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface PipelineOutput {
  cols: number;
  rows: number;
  width: number;
  height: number;
  renderMs: number;
  text: string;
}

let sampleCanvas: HTMLCanvasElement | OffscreenCanvas | null = null;
let grayBuffer: Uint8Array | null = null;
let cachedLutKey = '';
let cachedLut: Uint8Array | null = null;

function getGrayBuffer(size: number): Uint8Array {
  if (!grayBuffer || grayBuffer.length !== size) {
    grayBuffer = new Uint8Array(size);
  }
  return grayBuffer;
}

function getCachedToneLut(
  contrast: number,
  brightness: number,
  gamma: number,
  invert: boolean,
): Uint8Array {
  const key = `${contrast.toFixed(3)}|${brightness}|${gamma.toFixed(3)}|${invert ? 1 : 0}`;
  if (cachedLut && cachedLutKey === key) {
    return cachedLut;
  }
  cachedLutKey = key;
  cachedLut = buildToneLut(contrast, brightness, gamma, invert);
  return cachedLut;
}

function getSampleSurface(w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
  if (!sampleCanvas || sampleCanvas.width !== w || sampleCanvas.height !== h) {
    if (typeof OffscreenCanvas !== 'undefined') {
      sampleCanvas = new OffscreenCanvas(w, h);
    } else {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      sampleCanvas = c;
    }
  }
  return sampleCanvas;
}

/**
 * Compute centered cover-crop source rect matching requested aspect ratio.
 */
export function computeAspectCrop(
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number,
  aspect: AspectMode,
): CropRect {
  let desiredRatio = targetW / Math.max(1, targetH);
  if (aspect === '1:1') desiredRatio = 1;
  else if (aspect === '4:3') desiredRatio = 4 / 3;
  else if (aspect === '16:9') desiredRatio = 16 / 9;

  const srcRatio = srcW / Math.max(1, srcH);
  if (srcRatio > desiredRatio) {
    const sw = srcH * desiredRatio;
    return { sx: (srcW - sw) * 0.5, sy: 0, sw, sh: srcH };
  }
  const sh = srcW / desiredRatio;
  return { sx: 0, sy: (srcH - sh) * 0.5, sw: srcW, sh };
}

/**
 * Unified rendering pipeline converting any CanvasImageSource frame into
 * stylized ASCII/pixel graphics with optional CRT post-processing passes.
 */
export function renderFrame(
  targetCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  outW: number,
  outH: number,
  settings: RenderSettings,
  options: {
    timeSec?: number;
    includeText?: boolean;
    applyEffects?: boolean;
    mirror?: boolean;
  } = {},
): PipelineOutput {
  const start = performance.now();
  const timeSec = options.timeSec ?? start / 1000;
  const includeText = options.includeText ?? false;
  const shouldApplyFx = options.applyEffects ?? true;
  const shouldMirror = options.mirror ?? false;

  const width = Math.max(64, Math.round(outW));
  const height = Math.max(64, Math.round(outH));

  if (targetCtx.canvas.width !== width || targetCtx.canvas.height !== height) {
    targetCtx.canvas.width = width;
    targetCtx.canvas.height = height;
  }

  // Compute grid geometry tailored to each engine's natural cell aspect ratio.
  const cell = Math.max(4, Math.min(28, settings.cellSize));
  const isTextEngine = settings.engine === 'ascii' || settings.engine === 'braille' || settings.engine === 'matrix';
  const charAspect = isTextEngine ? 0.58 : 1.0;

  const cols = Math.max(16, Math.min(260, Math.round(width / (cell * charAspect))));
  const rows = Math.max(12, Math.min(180, Math.round(height / cell)));

  // Braille samples at 2x4 sub-pixel resolution for ultra-sharp dot silhouettes.
  const sampleW = settings.engine === 'braille' ? Math.min(520, cols * 2) : cols;
  const sampleH = settings.engine === 'braille' ? Math.min(720, rows * 4) : rows;

  const sampler = getSampleSurface(sampleW, sampleH);
  const sctx = sampler.getContext('2d', { willReadFrequently: true }) as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;

  if (!sctx) {
    return { cols, rows, width, height, renderMs: 0, text: '' };
  }

  const crop = computeAspectCrop(srcW, srcH, width, height, settings.aspect);

  sctx.save();
  sctx.clearRect(0, 0, sampleW, sampleH);
  if (shouldMirror) {
    sctx.translate(sampleW, 0);
    sctx.scale(-1, 1);
  }
  sctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, sampleW, sampleH);
  sctx.restore();

  const imgData = sctx.getImageData(0, 0, sampleW, sampleH);
  const rgba = imgData.data;
  const totalPixels = sampleW * sampleH;
  const gray = getGrayBuffer(totalPixels);
  const lut = getCachedToneLut(settings.contrast, settings.brightness, settings.gamma, settings.invert);

  // Transform RGB and compute luminance LUT values in a single linear pass.
  const needColorAdjust = settings.colorMode;
  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    const rawR = rgba[p];
    const rawG = rgba[p + 1];
    const rawB = rgba[p + 2];
    gray[i] = lut[Math.round(luminance(rawR, rawG, rawB))];
    if (needColorAdjust) {
      rgba[p] = lut[rawR];
      rgba[p + 1] = lut[rawG];
      rgba[p + 2] = lut[rawB];
    }
  }

  let text = '';
  switch (settings.engine) {
    case 'ascii': {
      const res = renderAscii(targetCtx, width, height, gray, rgba, cols, rows, settings, includeText);
      text = res.text;
      break;
    }
    case 'braille': {
      const res = renderBraille(
        targetCtx,
        width,
        height,
        gray,
        rgba,
        sampleW,
        sampleH,
        cols,
        rows,
        settings,
        includeText,
      );
      text = res.text;
      break;
    }
    case 'dither':
      renderDither(targetCtx, width, height, gray, rgba, cols, rows, settings);
      break;
    case 'halftone':
      renderHalftone(targetCtx, width, height, gray, rgba, cols, rows, settings);
      break;
    case 'voxel':
      renderVoxel(targetCtx, width, height, gray, rgba, cols, rows, settings);
      break;
    case 'lines':
      renderLines(targetCtx, width, height, gray, rgba, cols, rows, settings);
      break;
    case 'matrix': {
      const res = renderMatrix(
        targetCtx,
        width,
        height,
        gray,
        rgba,
        cols,
        rows,
        settings,
        timeSec,
        includeText,
      );
      text = res.text;
      break;
    }
  }

  if (shouldApplyFx) {
    applyPostEffects(targetCtx, width, height, settings.effects, settings.foreground, timeSec);
  }

  const renderMs = performance.now() - start;
  return { cols, rows, width, height, renderMs, text };
}
