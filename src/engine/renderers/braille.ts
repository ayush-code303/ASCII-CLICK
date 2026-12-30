import type { RenderSettings } from '@/types';

/**
 * Unicode Braille dot bit positions for a 2x4 sub-pixel block:
 *   col 0    col 1
 *   bit 0x01 bit 0x08  (row 0)
 *   bit 0x02 bit 0x10  (row 1)
 *   bit 0x04 bit 0x20  (row 2)
 *   bit 0x40 bit 0x80  (row 3)
 */
const BRAILLE_BITS: readonly number[] = [
  0x01, 0x08,
  0x02, 0x10,
  0x04, 0x20,
  0x40, 0x80,
];

/**
 * Encode a 2x4 block of grayscale values against a threshold into one
 * Unicode Braille character (U+2800..U+28FF).
 */
export function encodeBrailleCell(samples: ArrayLike<number>, threshold: number): string {
  let mask = 0;
  for (let i = 0; i < 8; i++) {
    if ((samples[i] ?? 0) >= threshold) {
      mask |= BRAILLE_BITS[i];
    }
  }
  return String.fromCharCode(0x2800 + mask);
}

/**
 * Render high-resolution 2x4 sub-pixel Braille dot matrix onto a canvas.
 * The incoming grayscale buffer has resolution (cols * 2) x (rows * 4) or
 * any higher sample grid mapped proportionally into each cell.
 */
export function renderBraille(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  gray: Uint8Array,
  rgba: Uint8ClampedArray,
  sampleW: number,
  sampleH: number,
  cols: number,
  rows: number,
  settings: RenderSettings,
  includeText: boolean,
): { cols: number; rows: number; text: string } {
  ctx.fillStyle = settings.background;
  ctx.fillRect(0, 0, width, height);

  const cellW = width / cols;
  const cellH = height / rows;
  const dotRadius = Math.max(0.75, Math.min(cellW / 4.8, cellH / 9.2));
  const threshold = settings.brailleThreshold;
  const useColor = settings.colorMode;

  const lines: string[] | null = includeText ? new Array<string>(rows) : null;
  const block = new Uint8Array(8);

  if (!useColor) {
    ctx.fillStyle = settings.foreground;
    ctx.beginPath();
  }

  for (let cy = 0; cy < rows; cy++) {
    let rowStr = '';
    for (let cx = 0; cx < cols; cx++) {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let litCount = 0;

      for (let sy = 0; sy < 4; sy++) {
        const py = Math.min(sampleH - 1, Math.floor(((cy * 4 + sy + 0.5) / (rows * 4)) * sampleH));
        for (let sx = 0; sx < 2; sx++) {
          const px = Math.min(sampleW - 1, Math.floor(((cx * 2 + sx + 0.5) / (cols * 2)) * sampleW));
          const idx = py * sampleW + px;
          const v = gray[idx];
          block[sy * 2 + sx] = v;
          if (v >= threshold) {
            litCount++;
            if (useColor) {
              const p = idx * 4;
              rSum += rgba[p];
              gSum += rgba[p + 1];
              bSum += rgba[p + 2];
            }
          }
        }
      }

      if (includeText) {
        rowStr += encodeBrailleCell(block, threshold);
      }

      if (litCount === 0) continue;

      if (useColor) {
        ctx.fillStyle = `rgb(${Math.round(rSum / litCount)},${Math.round(gSum / litCount)},${Math.round(bSum / litCount)})`;
        ctx.beginPath();
      }

      const baseX = cx * cellW;
      const baseY = cy * cellH;
      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 2; sx++) {
          if (block[sy * 2 + sx] >= threshold) {
            const dx = baseX + (sx + 0.5) * (cellW * 0.5);
            const dy = baseY + (sy + 0.5) * (cellH * 0.25);
            ctx.moveTo(dx + dotRadius, dy);
            ctx.arc(dx, dy, dotRadius, 0, Math.PI * 2);
          }
        }
      }

      if (useColor) {
        ctx.fill();
      }
    }
    if (lines) lines[cy] = rowStr;
  }

  if (!useColor) {
    ctx.fill();
  }

  return {
    cols,
    rows,
    text: lines ? lines.join('\n') : '',
  };
}
