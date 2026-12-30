import { resolveCharsetRamp } from '@/constants/charsets';
import type { RenderSettings } from '@/types';
import { angleToEdgeGlyph, sampleSobel } from '../sobel';

export interface AsciiRenderResult {
  cols: number;
  rows: number;
  text: string;
}

/**
 * Render luminance-mapped (and optionally Sobel edge-aware) ASCII text
 * onto the target 2D canvas and return the exact raw text grid.
 */
export function renderAscii(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  gray: Uint8Array,
  rgba: Uint8ClampedArray,
  cols: number,
  rows: number,
  settings: RenderSettings,
  includeText: boolean,
): AsciiRenderResult {
  const ramp = resolveCharsetRamp(settings.charsetId, settings.customCharset);
  const rampLen = ramp.length;
  const lastIdx = rampLen - 1;

  const cellW = width / cols;
  const cellH = height / rows;
  const fontSize = Math.max(4, Math.min(cellH * 1.06, cellW * 1.85));

  ctx.fillStyle = settings.background;
  ctx.fillRect(0, 0, width, height);

  ctx.font = `600 ${fontSize.toFixed(1)}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const lines: string[] | null = includeText ? new Array<string>(rows) : null;
  const useColor = settings.colorMode;
  const useSobel = settings.sobelEdges;
  const edgeThreshold = settings.sobelThreshold;

  if (!useColor) {
    ctx.fillStyle = settings.foreground;
    for (let y = 0; y < rows; y++) {
      let rowStr = '';
      const cy = (y + 0.5) * cellH;
      const rowOffset = y * cols;

      for (let x = 0; x < cols; x++) {
        const idx = rowOffset + x;
        const luma = gray[idx];
        let ch: string;

        if (useSobel) {
          const edge = sampleSobel(gray, cols, rows, x, y);
          if (edge.magnitude >= edgeThreshold) {
            ch = angleToEdgeGlyph(edge.angle);
          } else {
            ch = ramp[Math.round((luma / 255) * lastIdx)] ?? ' ';
          }
        } else {
          ch = ramp[Math.round((luma / 255) * lastIdx)] ?? ' ';
        }

        rowStr += ch;
      }

      if (lines) lines[y] = rowStr;
      // Fast monospace batching per row when cell width matches metric closely,
      // otherwise per-glyph centered placement keeps columns locked sharp.
      if (cellW > 0) {
        for (let x = 0; x < cols; x++) {
          const ch = rowStr[x];
          if (ch !== ' ') {
            ctx.fillText(ch, (x + 0.5) * cellW, cy);
          }
        }
      }
    }
  } else {
    let lastFill = '';
    for (let y = 0; y < rows; y++) {
      let rowStr = '';
      const cy = (y + 0.5) * cellH;
      const rowOffset = y * cols;

      for (let x = 0; x < cols; x++) {
        const idx = rowOffset + x;
        const luma = gray[idx];
        let ch: string;

        if (useSobel) {
          const edge = sampleSobel(gray, cols, rows, x, y);
          if (edge.magnitude >= edgeThreshold) {
            ch = angleToEdgeGlyph(edge.angle);
          } else {
            ch = ramp[Math.round((luma / 255) * lastIdx)] ?? ' ';
          }
        } else {
          ch = ramp[Math.round((luma / 255) * lastIdx)] ?? ' ';
        }

        if (includeText) rowStr += ch;
        if (ch !== ' ') {
          const p = idx * 4;
          const qr = rgba[p] & 0xf8;
          const qg = rgba[p + 1] & 0xf8;
          const qb = rgba[p + 2] & 0xf8;
          const nextFill = `rgb(${qr},${qg},${qb})`;
          if (nextFill !== lastFill) {
            ctx.fillStyle = nextFill;
            lastFill = nextFill;
          }
          ctx.fillText(ch, (x + 0.5) * cellW, cy);
        }
      }
      if (lines) lines[y] = rowStr;
    }
  }

  return {
    cols,
    rows,
    text: lines ? lines.join('\n') : '',
  };
}
