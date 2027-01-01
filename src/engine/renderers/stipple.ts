import type { RenderSettings } from '@/types';
import { clamp } from '../lut';

/**
 * Deterministic spatial hash in [0, 1) for stable shimmer-free stipple points.
 */
function hash2d(x: number, y: number, salt: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Render organic ink-stipple dot-density illustration inspired by vintage
 * scientific pen-and-ink lithographs and blue-noise screening.
 */
export function renderStipple(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  gray: Uint8Array,
  rgba: Uint8ClampedArray,
  cols: number,
  rows: number,
  settings: RenderSettings,
): { cols: number; rows: number } {
  ctx.fillStyle = settings.background;
  ctx.fillRect(0, 0, width, height);

  const cellW = width / cols;
  const cellH = height / rows;
  const densityFactor = clamp(settings.stippleDensity / 100, 0.25, 1.0);
  const maxDots = Math.max(1, Math.round(4 * densityFactor));
  const dotR = Math.max(0.8, Math.min(cellW, cellH) * 0.22);
  const useColor = settings.colorMode;

  if (!useColor) {
    ctx.fillStyle = settings.foreground;
    ctx.beginPath();
  }

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x;
      const luma = gray[idx] / 255;
      if (luma < 0.04) continue;

      const expected = luma * maxDots;
      const count = Math.floor(expected) + (hash2d(x, y, 1) < expected - Math.floor(expected) ? 1 : 0);
      if (count <= 0) continue;

      if (useColor) {
        const p = idx * 4;
        ctx.fillStyle = `rgb(${rgba[p]},${rgba[p + 1]},${rgba[p + 2]})`;
        ctx.beginPath();
      }

      for (let d = 0; d < count; d++) {
        const ox = hash2d(x, y, d * 3 + 2);
        const oy = hash2d(x, y, d * 3 + 3);
        const px = (x + ox) * cellW;
        const py = (y + oy) * cellH;
        const r = dotR * (0.72 + luma * 0.55);
        ctx.moveTo(px + r, py);
        ctx.arc(px, py, r, 0, Math.PI * 2);
      }

      if (useColor) {
        ctx.fill();
      }
    }
  }

  if (!useColor) {
    ctx.fill();
  }

  return { cols, rows };
}
