import type { RenderSettings } from '@/types';
import { clamp } from '../lut';

/**
 * Map normalized luminance [0..1] to classic Ironbow false-color infrared RGB.
 */
export function ironbowColor(t: number): [number, number, number] {
  const x = clamp(t, 0, 1);
  if (x < 0.25) {
    const k = x / 0.25;
    return [Math.round(8 + k * 76), Math.round(4 + k * 6), Math.round(28 + k * 102)];
  }
  if (x < 0.5) {
    const k = (x - 0.25) / 0.25;
    return [Math.round(84 + k * 126), Math.round(10 + k * 28), Math.round(130 - k * 42)];
  }
  if (x < 0.78) {
    const k = (x - 0.5) / 0.28;
    return [Math.round(210 + k * 45), Math.round(38 + k * 145), Math.round(88 - k * 76)];
  }
  const k = (x - 0.78) / 0.22;
  return [255, Math.round(183 + k * 72), Math.round(12 + k * 238)];
}

/**
 * Render stylized infrared thermal imaging mosaic with optional hotspot reticle and temp scale.
 */
export function renderThermal(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  gray: Uint8Array,
  cols: number,
  rows: number,
  settings: RenderSettings,
): { cols: number; rows: number } {
  const cellW = width / cols;
  const cellH = height / rows;
  const padW = Math.ceil(cellW + 0.5);
  const padH = Math.ceil(cellH + 0.5);

  let maxVal = -1;
  let maxX = Math.floor(cols * 0.5);
  let maxY = Math.floor(rows * 0.5);
  let minVal = 256;

  for (let y = 0; y < rows; y++) {
    const py = Math.floor(y * cellH);
    for (let x = 0; x < cols; x++) {
      const v = gray[y * cols + x];
      if (v > maxVal) {
        maxVal = v;
        maxX = x;
        maxY = y;
      }
      if (v < minVal) minVal = v;
      const [r, g, b] = ironbowColor(v / 255);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(Math.floor(x * cellW), py, padW, padH);
    }
  }

  if (settings.thermalHud) {
    // Hotspot targeting reticle
    const hx = (maxX + 0.5) * cellW;
    const hy = (maxY + 0.5) * cellH;
    const r = Math.max(10, Math.min(width, height) * 0.032);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 240, 0.9)';
    ctx.lineWidth = Math.max(1.5, width * 0.0022);
    ctx.beginPath();
    ctx.moveTo(hx - r, hy);
    ctx.lineTo(hx - r * 0.35, hy);
    ctx.moveTo(hx + r * 0.35, hy);
    ctx.lineTo(hx + r, hy);
    ctx.moveTo(hx, hy - r);
    ctx.lineTo(hx, hy - r * 0.35);
    ctx.moveTo(hx, hy + r * 0.35);
    ctx.lineTo(hx, hy + r);
    ctx.stroke();

    // Fake-calibrated relative readout
    const maxC = (18 + (maxVal / 255) * 24).toFixed(1);
    const minC = (18 + (minVal / 255) * 24).toFixed(1);
    const fs = Math.max(10, Math.round(Math.min(width, height) * 0.022));
    ctx.font = `700 ${fs}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#fffce8';
    ctx.fillText(`+${maxC}°C`, Math.min(width - fs * 5, hx + r + 5), Math.max(fs + 6, hy + fs * 0.3));

    // Right-edge thermal gradient scale bar
    const barW = Math.max(6, Math.round(width * 0.012));
    const barH = Math.round(height * 0.34);
    const barX = width - barW - Math.round(width * 0.025);
    const barY = Math.round((height - barH) * 0.5);
    for (let i = 0; i < barH; i++) {
      const t = 1 - i / Math.max(1, barH - 1);
      const [cr, cg, cb] = ironbowColor(t);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(barX, barY + i, barW, 1.5);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barW, barH);
    ctx.textAlign = 'right';
    ctx.fillText(`${maxC}°`, barX + barW, barY - 6);
    ctx.fillText(`${minC}°`, barX + barW, barY + barH + fs + 2);
    ctx.restore();
  }

  return { cols, rows };
}
