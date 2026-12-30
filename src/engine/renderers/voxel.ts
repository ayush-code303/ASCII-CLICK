import type { RenderSettings } from '@/types';
import { clamp, lerpColor, parseHex } from '../lut';

/**
 * Render pixel mosaic blocks or extruded pseudo-3D shaded voxel cubes
 * whose elevation responds to local scene luminance.
 */
export function renderVoxel(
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
  const gap = Math.max(0.5, Math.min(cellW, cellH) * 0.1);
  const fg = parseHex(settings.foreground);
  const bg = parseHex(settings.background);
  const useColor = settings.colorMode;
  const is3D = settings.voxel3D;
  const maxLift = Math.min(cellW, cellH) * 0.85;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x;
      const lumaNorm = gray[idx] / 255;
      if (lumaNorm < 0.03) continue;

      let baseR: number;
      let baseG: number;
      let baseB: number;
      if (useColor) {
        const p = idx * 4;
        baseR = rgba[p];
        baseG = rgba[p + 1];
        baseB = rgba[p + 2];
      } else {
        const mixed = lerpColor(bg, fg, clamp(lumaNorm * 1.05, 0, 1));
        baseR = mixed.r;
        baseG = mixed.g;
        baseB = mixed.b;
      }

      const bx = x * cellW + gap * 0.5;
      const by = y * cellH + gap * 0.5;
      const bw = Math.max(1, cellW - gap);
      const bh = Math.max(1, cellH - gap);

      if (!is3D) {
        ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
        ctx.fillRect(bx, by, bw, bh);
        continue;
      }

      const lift = lumaNorm * maxLift;
      const topX = bx - lift * 0.25;
      const topY = by - lift;

      // Left/side extruded face (darker)
      const sideR = Math.round(baseR * 0.45);
      const sideG = Math.round(baseG * 0.45);
      const sideB = Math.round(baseB * 0.45);
      ctx.fillStyle = `rgb(${sideR},${sideG},${sideB})`;
      ctx.beginPath();
      ctx.moveTo(bx + bw, by);
      ctx.lineTo(topX + bw, topY);
      ctx.lineTo(topX + bw, topY + bh);
      ctx.lineTo(bx + bw, by + bh);
      ctx.closePath();
      ctx.fill();

      // Front vertical face (medium shade)
      const frontR = Math.round(baseR * 0.68);
      const frontG = Math.round(baseG * 0.68);
      const frontB = Math.round(baseB * 0.68);
      ctx.fillStyle = `rgb(${frontR},${frontG},${frontB})`;
      ctx.beginPath();
      ctx.moveTo(bx, by + bh);
      ctx.lineTo(topX, topY + bh);
      ctx.lineTo(topX + bw, topY + bh);
      ctx.lineTo(bx + bw, by + bh);
      ctx.closePath();
      ctx.fill();

      // Top illuminated face
      const topR = clamp(Math.round(baseR * 1.12), 0, 255);
      const topG = clamp(Math.round(baseG * 1.12), 0, 255);
      const topB = clamp(Math.round(baseB * 1.12), 0, 255);
      ctx.fillStyle = `rgb(${topR},${topG},${topB})`;
      ctx.fillRect(topX, topY, bw, bh);
    }
  }

  return { cols, rows };
}
