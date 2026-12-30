import type { RenderSettings } from '@/types';

/**
 * Render continuous horizontal or vertical scanline waveform ribbons
 * whose thickness/displacement responds to image luminance.
 */
export function renderLines(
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
  const useColor = settings.colorMode;
  const isHorizontal = settings.lineOrientation === 'horizontal';

  if (isHorizontal) {
    const maxAmp = cellH * 0.44;
    if (!useColor) {
      ctx.fillStyle = settings.foreground;
    }

    for (let y = 0; y < rows; y++) {
      const cy = (y + 0.5) * cellH;
      if (!useColor) {
        ctx.beginPath();
        for (let x = 0; x < cols; x++) {
          const v = gray[y * cols + x] / 255;
          const half = Math.max(0.35, v * maxAmp);
          const px = x * cellW;
          if (x === 0) ctx.moveTo(px, cy - half);
          else ctx.lineTo(px, cy - half);
        }
        ctx.lineTo(width, cy);
        for (let x = cols - 1; x >= 0; x--) {
          const v = gray[y * cols + x] / 255;
          const half = Math.max(0.35, v * maxAmp);
          const px = x * cellW;
          ctx.lineTo(px, cy + half);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        for (let x = 0; x < cols; x++) {
          const idx = y * cols + x;
          const v = gray[idx] / 255;
          const half = Math.max(0.5, v * maxAmp);
          const p = idx * 4;
          ctx.fillStyle = `rgb(${rgba[p]},${rgba[p + 1]},${rgba[p + 2]})`;
          ctx.fillRect(x * cellW, cy - half, Math.ceil(cellW + 0.5), half * 2);
        }
      }
    }
  } else {
    const maxAmp = cellW * 0.44;
    if (!useColor) {
      ctx.fillStyle = settings.foreground;
    }

    for (let x = 0; x < cols; x++) {
      const cx = (x + 0.5) * cellW;
      if (!useColor) {
        ctx.beginPath();
        for (let y = 0; y < rows; y++) {
          const v = gray[y * cols + x] / 255;
          const half = Math.max(0.35, v * maxAmp);
          const py = y * cellH;
          if (y === 0) ctx.moveTo(cx - half, py);
          else ctx.lineTo(cx - half, py);
        }
        ctx.lineTo(cx, height);
        for (let y = rows - 1; y >= 0; y--) {
          const v = gray[y * cols + x] / 255;
          const half = Math.max(0.35, v * maxAmp);
          const py = y * cellH;
          ctx.lineTo(cx + half, py);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        for (let y = 0; y < rows; y++) {
          const idx = y * cols + x;
          const v = gray[idx] / 255;
          const half = Math.max(0.5, v * maxAmp);
          const p = idx * 4;
          ctx.fillStyle = `rgb(${rgba[p]},${rgba[p + 1]},${rgba[p + 2]})`;
          ctx.fillRect(cx - half, y * cellH, half * 2, Math.ceil(cellH + 0.5));
        }
      }
    }
  }

  return { cols, rows };
}
