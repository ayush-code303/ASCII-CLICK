import type { RenderSettings } from '@/types';

/**
 * Render an angled halftone dot screen with circle, square, or diamond dots.
 */
export function renderHalftone(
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
  const maxRadius = Math.min(cellW, cellH) * 0.56;
  const angleRad = (settings.halftoneAngle * Math.PI) / 180;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);
  const useColor = settings.colorMode;
  const shape = settings.halftoneShape;

  // For rotated newsprint screens, sample in a slightly rotated lattice.
  const useRotation = settings.halftoneAngle !== 0 && settings.halftoneAngle !== 180;
  const centerX = width * 0.5;
  const centerY = height * 0.5;
  const step = Math.max(4, Math.min(cellW, cellH));
  const diag = Math.hypot(width, height) * 0.52;
  const count = Math.ceil(diag / step);

  if (!useColor) {
    ctx.fillStyle = settings.foreground;
    ctx.beginPath();
  }

  const drawDot = (cx: number, cy: number, r: number) => {
    if (r < 0.45) return;
    if (shape === 'circle') {
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    } else if (shape === 'square') {
      ctx.rect(cx - r, cy - r, r * 2, r * 2);
    } else {
      ctx.moveTo(cx, cy - r * 1.15);
      ctx.lineTo(cx + r * 1.15, cy);
      ctx.lineTo(cx, cy + r * 1.15);
      ctx.lineTo(cx - r * 1.15, cy);
      ctx.closePath();
    }
  };

  if (useRotation) {
    for (let gy = -count; gy <= count; gy++) {
      for (let gx = -count; gx <= count; gx++) {
        const lx = gx * step;
        const ly = gy * step;
        const px = centerX + lx * cosA - ly * sinA;
        const py = centerY + lx * sinA + ly * cosA;
        if (px < -step || py < -step || px > width + step || py > height + step) continue;

        const sx = Math.min(cols - 1, Math.max(0, Math.floor((px / width) * cols)));
        const sy = Math.min(rows - 1, Math.max(0, Math.floor((py / height) * rows)));
        const idx = sy * cols + sx;
        const ratio = Math.sqrt(gray[idx] / 255);
        const r = ratio * step * 0.58;
        if (r < 0.45) continue;

        if (useColor) {
          const p = idx * 4;
          ctx.fillStyle = `rgb(${rgba[p]},${rgba[p + 1]},${rgba[p + 2]})`;
          ctx.beginPath();
          drawDot(px, py, r);
          ctx.fill();
        } else {
          drawDot(px, py, r);
        }
      }
    }
  } else {
    for (let y = 0; y < rows; y++) {
      const cy = (y + 0.5) * cellH;
      for (let x = 0; x < cols; x++) {
        const idx = y * cols + x;
        const ratio = Math.sqrt(gray[idx] / 255);
        const r = ratio * maxRadius;
        if (r < 0.45) continue;
        const cx = (x + 0.5) * cellW;

        if (useColor) {
          const p = idx * 4;
          ctx.fillStyle = `rgb(${rgba[p]},${rgba[p + 1]},${rgba[p + 2]})`;
          ctx.beginPath();
          drawDot(cx, cy, r);
          ctx.fill();
        } else {
          drawDot(cx, cy, r);
        }
      }
    }
  }

  if (!useColor) {
    ctx.fill();
  }

  return { cols, rows };
}
