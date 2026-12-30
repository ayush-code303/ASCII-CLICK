import type { RenderSettings } from '@/types';
import { clamp, parseHex } from '../lut';

const RAIN_GLYPHS = '0123456789ABCDEFZﾊﾐﾋｰｳｼﾅﾓﾆｻﾜﾂｵﾘｱﾎﾃﾏｹﾒｴｶｷﾑﾕﾗｾﾈｽﾀﾇﾍ$+*#';

interface RainColumn {
  head: number;
  speed: number;
  trail: number;
  seed: number;
}

const columnsState: RainColumn[] = [];

function ensureColumns(cols: number, rows: number) {
  while (columnsState.length < cols) {
    const i = columnsState.length;
    const pseudo = Math.abs(Math.sin(i * 12.9898 + 78.233) * 43758.5453) % 1;
    const pseudo2 = Math.abs(Math.sin(i * 93.9898 + 12.345) * 12345.6789) % 1;
    columnsState.push({
      head: pseudo * rows,
      speed: 0.25 + pseudo2 * 0.65,
      trail: Math.max(5, Math.floor(rows * (0.25 + pseudo * 0.45))),
      seed: Math.floor(pseudo * 997),
    });
  }
}

/**
 * Render luminance-gated digital rain animation layered over live silhouettes.
 */
export function renderMatrix(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  gray: Uint8Array,
  rgba: Uint8ClampedArray,
  cols: number,
  rows: number,
  settings: RenderSettings,
  timeSec: number,
  includeText: boolean,
): { cols: number; rows: number; text: string } {
  ensureColumns(cols, rows);

  ctx.fillStyle = settings.background;
  ctx.fillRect(0, 0, width, height);

  const cellW = width / cols;
  const cellH = height / rows;
  const fontSize = Math.max(5, Math.min(cellH * 1.05, cellW * 1.8));
  ctx.font = `700 ${fontSize.toFixed(1)}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const fg = parseHex(settings.foreground);
  const density = clamp(settings.matrixDensity / 100, 0.15, 1.0);
  const useColor = settings.colorMode;
  const frameTick = Math.floor(timeSec * 12);

  const lines: string[] | null = includeText ? new Array<string>(rows) : null;

  for (let y = 0; y < rows; y++) {
    let rowStr = '';
    const cy = (y + 0.5) * cellH;
    for (let x = 0; x < cols; x++) {
      const col = columnsState[x];
      const activeHead = (col.head + timeSec * col.speed * 18) % (rows + col.trail);
      const dist = activeHead - y;
      const idx = y * cols + x;
      const luma = gray[idx] / 255;

      const isActiveCol = ((x * 37 + col.seed) % 100) / 100 <= density;
      const inRain = isActiveCol && dist >= 0 && dist <= col.trail;
      const isHead = inRain && dist < 1.2;

      const glyphIdx = (x * 13 + y * 29 + frameTick + (isHead ? 7 : 0)) % RAIN_GLYPHS.length;
      const showGlyph = luma > 0.12 || inRain;

      if (!showGlyph) {
        if (includeText) rowStr += ' ';
        continue;
      }

      const ch = RAIN_GLYPHS[glyphIdx];
      if (includeText) rowStr += ch;

      let alpha = 0;
      if (isHead) {
        alpha = clamp(0.6 + luma * 0.4, 0, 1);
      } else if (inRain) {
        const trailFade = 1 - dist / col.trail;
        alpha = clamp(trailFade * 0.45 + luma * 0.72, 0.08, 1);
      } else {
        alpha = clamp(luma * 0.65, 0, 0.75);
      }

      if (isHead && !useColor) {
        ctx.fillStyle = `rgba(235, 255, 240, ${alpha.toFixed(2)})`;
      } else if (useColor) {
        const p = idx * 4;
        const boost = isHead ? 1.35 : 1.0;
        ctx.fillStyle = `rgba(${clamp(Math.round(rgba[p] * boost), 0, 255)},${clamp(Math.round(rgba[p + 1] * boost), 0, 255)},${clamp(Math.round(rgba[p + 2] * boost), 0, 255)},${alpha.toFixed(2)})`;
      } else {
        ctx.fillStyle = `rgba(${fg.r},${fg.g},${fg.b},${alpha.toFixed(2)})`;
      }
      ctx.fillText(ch, (x + 0.5) * cellW, cy);
    }
    if (lines) lines[y] = rowStr;
  }

  return {
    cols,
    rows,
    text: lines ? lines.join('\n') : '',
  };
}
