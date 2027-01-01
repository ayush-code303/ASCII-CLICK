import type { AspectMode, RenderSettings } from '@/types';
import { applyPostEffects } from './effects';
import { buildToneLut, clamp, luminance } from './lut';
import { renderAscii } from './renderers/ascii';
import { renderBraille } from './renderers/braille';
import { renderDither } from './renderers/dither';
import { renderHalftone } from './renderers/halftone';
import { renderLines } from './renderers/lines';
import { renderMatrix } from './renderers/matrix';
import { renderStipple } from './renderers/stipple';
import { renderThermal } from './renderers/thermal';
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

export const MAX_CAPTURE_EDGE = 4096;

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
 * Compute exact output dimensions for a given base size and capture scale,
 * clamped safely inside MAX_CAPTURE_EDGE so UI readouts match saved pixels honestly.
 */
export function computeCaptureDimensions(
  baseW: number,
  baseH: number,
  requestedScale: number,
  maxEdge = MAX_CAPTURE_EDGE,
): { width: number; height: number; effectiveScale: number; capped: boolean } {
  const scale = clamp(requestedScale, 1, 8);
  const rawW = Math.max(64, baseW * scale);
  const rawH = Math.max(64, baseH * scale);
  const clampFactor = Math.min(1, maxEdge / Math.max(rawW, rawH));
  return {
    width: Math.round(rawW * clampFactor),
    height: Math.round(rawH * clampFactor),
    effectiveScale: Number((scale * clampFactor).toFixed(2)),
    capped: clampFactor < 0.999,
  };
}

/**
 * Compute centered cover-crop source rect matching requested aspect ratio and digital zoom factor.
 */
export function computeAspectCrop(
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number,
  aspect: AspectMode,
  zoom = 1,
): CropRect {
  let desiredRatio = targetW / Math.max(1, targetH);
  if (aspect === '1:1') desiredRatio = 1;
  else if (aspect === '4:3') desiredRatio = 4 / 3;
  else if (aspect === '16:9') desiredRatio = 16 / 9;

  const srcRatio = srcW / Math.max(1, srcH);
  let baseW = srcW;
  let baseH = srcH;
  if (srcRatio > desiredRatio) {
    baseW = srcH * desiredRatio;
  } else {
    baseH = srcW / desiredRatio;
  }

  const safeZoom = clamp(zoom, 1, 8);
  const sw = baseW / safeZoom;
  const sh = baseH / safeZoom;
  return {
    sx: (srcW - sw) * 0.5,
    sy: (srcH - sh) * 0.5,
    sw,
    sh,
  };
}

/**
 * Burn a retro dot-matrix film timestamp into the bottom-right corner.
 */
function drawDateStamp(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const stamp = `'${yy} ${mm} ${dd}`;
  const fontSize = Math.max(12, Math.round(Math.min(width, height) * 0.036));
  const padX = Math.max(12, Math.round(width * 0.04));
  const padY = Math.max(12, Math.round(height * 0.04));

  ctx.save();
  ctx.font = `700 ${fontSize}px "VT323", "JetBrains Mono", monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.shadowColor = 'rgba(255, 110, 20, 0.85)';
  ctx.shadowBlur = Math.max(4, fontSize * 0.3);
  ctx.fillStyle = '#ff9838';
  ctx.fillText(stamp, width - padX, height - padY);
  ctx.restore();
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
    zoom?: number;
    drawStamp?: boolean;
  } = {},
): PipelineOutput {
  const start = performance.now();
  const timeSec = options.timeSec ?? start / 1000;
  const includeText = options.includeText ?? false;
  const shouldApplyFx = options.applyEffects ?? true;
  const shouldMirror = options.mirror ?? false;
  const zoom = options.zoom ?? 1;
  const drawStamp = options.drawStamp ?? settings.dateStamp;

  const width = Math.max(64, Math.round(outW));
  const height = Math.max(64, Math.round(outH));

  if (targetCtx.canvas.width !== width || targetCtx.canvas.height !== height) {
    targetCtx.canvas.width = width;
    targetCtx.canvas.height = height;
  }

  const cell = Math.max(4, Math.min(28, settings.cellSize));
  const isTextEngine = settings.engine === 'ascii' || settings.engine === 'braille' || settings.engine === 'matrix';
  const charAspect = isTextEngine ? 0.58 : 1.0;

  const cols = Math.max(16, Math.min(260, Math.round(width / (cell * charAspect))));
  const rows = Math.max(12, Math.min(180, Math.round(height / cell)));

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

  const crop = computeAspectCrop(srcW, srcH, width, height, settings.aspect, zoom);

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
    case 'thermal':
      renderThermal(targetCtx, width, height, gray, cols, rows, settings);
      break;
    case 'stipple':
      renderStipple(targetCtx, width, height, gray, rgba, cols, rows, settings);
      break;
  }

  if (shouldApplyFx) {
    applyPostEffects(targetCtx, width, height, settings.effects, settings.foreground, timeSec);
  }

  if (drawStamp) {
    drawDateStamp(targetCtx, width, height);
  }

  const renderMs = performance.now() - start;
  return { cols, rows, width, height, renderMs, text };
}
