import type { DitherAlgorithm, RenderSettings } from '@/types';
import { clamp, lerpColor, parseHex, quantizeChannel } from '../lut';

const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const BAYER_8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];

/**
 * Return normalized Bayer threshold in [-0.5, +0.5].
 */
export function bayerThreshold(x: number, y: number, size: 4 | 8): number {
  if (size === 4) {
    return (BAYER_4[y & 3][x & 3] + 0.5) / 16 - 0.5;
  }
  return (BAYER_8[y & 7][x & 7] + 0.5) / 64 - 0.5;
}

/**
 * Pure grayscale dithering routine returning quantized values in [0, 255].
 * Exported directly so algorithms can be unit-tested deterministically.
 */
export function ditherGrayscaleBuffer(
  input: ArrayLike<number>,
  width: number,
  height: number,
  algorithm: DitherAlgorithm,
  levels = 2,
): Uint8Array {
  const n = width * height;
  const out = new Uint8Array(n);
  const safeLevels = Math.max(2, Math.round(levels));
  const spread = 255 / (safeLevels - 1);

  if (algorithm === 'bayer4' || algorithm === 'bayer8') {
    const size = algorithm === 'bayer4' ? 4 : 8;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        const offset = bayerThreshold(x, y, size) * spread * 0.95;
        out[idx] = quantizeChannel(clamp(input[idx] + offset, 0, 255), safeLevels);
      }
    }
    return out;
  }

  // Error diffusion works on a float copy so errors carry cleanly.
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) buf[i] = input[i];

  const isAtkinson = algorithm === 'atkinson';

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const oldVal = clamp(buf[idx], 0, 255);
      const newVal = quantizeChannel(oldVal, safeLevels);
      out[idx] = newVal;
      const err = oldVal - newVal;

      if (isAtkinson) {
        // Bill Atkinson's crisp 1984 kernel diffuses 6/8 of the error
        const share = err / 8;
        if (x + 1 < width) buf[idx + 1] += share;
        if (x + 2 < width) buf[idx + 2] += share;
        if (y + 1 < height) {
          if (x > 0) buf[idx + width - 1] += share;
          buf[idx + width] += share;
          if (x + 1 < width) buf[idx + width + 1] += share;
        }
        if (y + 2 < height) {
          buf[idx + width * 2] += share;
        }
      } else {
        // Classic Floyd-Steinberg 7/3/5/1 over 16
        if (x + 1 < width) buf[idx + 1] += (err * 7) / 16;
        if (y + 1 < height) {
          if (x > 0) buf[idx + width - 1] += (err * 3) / 16;
          buf[idx + width] += (err * 5) / 16;
          if (x + 1 < width) buf[idx + width + 1] += (err * 1) / 16;
        }
      }
    }
  }
  return out;
}

/**
 * Render ordered or error-diffusion dithered bitmap onto target canvas.
 */
export function renderDither(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  gray: Uint8Array,
  rgba: Uint8ClampedArray,
  cols: number,
  rows: number,
  settings: RenderSettings,
): { cols: number; rows: number } {
  const cellW = width / cols;
  const cellH = height / rows;
  const levels = Math.max(2, Math.min(8, settings.ditherLevels));
  const useColor = settings.colorMode;

  if (!useColor) {
    const dithered = ditherGrayscaleBuffer(gray, cols, rows, settings.ditherAlgorithm, levels);
    const fg = parseHex(settings.foreground);
    const bg = parseHex(settings.background);

    ctx.fillStyle = settings.background;
    ctx.fillRect(0, 0, width, height);

    const w = Math.ceil(cellW + 0.35);
    const h = Math.ceil(cellH + 0.35);

    for (let y = 0; y < rows; y++) {
      const py = Math.floor(y * cellH);
      for (let x = 0; x < cols; x++) {
        const val = dithered[y * cols + x];
        if (val === 0) continue;
        if (val === 255) {
          ctx.fillStyle = settings.foreground;
        } else {
          const c = lerpColor(bg, fg, val / 255);
          ctx.fillStyle = `rgb(${c.r},${c.g},${c.b})`;
        }
        ctx.fillRect(Math.floor(x * cellW), py, w, h);
      }
    }
  } else {
    const chCount = cols * rows;
    const rArr = new Uint8Array(chCount);
    const gArr = new Uint8Array(chCount);
    const bArr = new Uint8Array(chCount);
    for (let i = 0; i < chCount; i++) {
      const p = i * 4;
      rArr[i] = rgba[p];
      gArr[i] = rgba[p + 1];
      bArr[i] = rgba[p + 2];
    }
    const rOut = ditherGrayscaleBuffer(rArr, cols, rows, settings.ditherAlgorithm, levels);
    const gOut = ditherGrayscaleBuffer(gArr, cols, rows, settings.ditherAlgorithm, levels);
    const bOut = ditherGrayscaleBuffer(bArr, cols, rows, settings.ditherAlgorithm, levels);

    const w = Math.ceil(cellW + 0.35);
    const h = Math.ceil(cellH + 0.35);
    for (let y = 0; y < rows; y++) {
      const py = Math.floor(y * cellH);
      for (let x = 0; x < cols; x++) {
        const idx = y * cols + x;
        ctx.fillStyle = `rgb(${rOut[idx]},${gOut[idx]},${bOut[idx]})`;
        ctx.fillRect(Math.floor(x * cellW), py, w, h);
      }
    }
  }

  return { cols, rows };
}
