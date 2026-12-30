import type { EffectsSettings } from '@/types';
import { clamp, parseHex } from './lut';

let fxScratch: HTMLCanvasElement | OffscreenCanvas | null = null;
let grainScratch: HTMLCanvasElement | OffscreenCanvas | null = null;

function createSurface(w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h);
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function getScratch(w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
  if (!fxScratch || fxScratch.width !== w || fxScratch.height !== h) {
    fxScratch = createSurface(w, h);
  }
  return fxScratch;
}

function getGrainTile(): HTMLCanvasElement | OffscreenCanvas {
  if (!grainScratch) {
    const size = 128;
    grainScratch = createSurface(size, size);
    const gctx = grainScratch.getContext('2d') as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (gctx) {
      const img = gctx.createImageData(size, size);
      const data = img.data;
      let seed = 13379;
      for (let i = 0; i < data.length; i += 4) {
        seed = (seed * 16807) % 2147483647;
        const v = (seed & 255);
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 255;
      }
      gctx.putImageData(img, 0, 0);
    }
  }
  return grainScratch;
}

/**
 * Apply all enabled CRT & analog post-processing passes in place.
 * Passes: Glow, Bloom, Halation, Chromatic Aberration, Scanlines,
 * Film Grain, Vignette, and subtle CRT Bezel frame.
 */
export function applyPostEffects(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  effects: EffectsSettings,
  foregroundHex: string,
  timeSec: number,
): void {
  const needsCopy =
    (effects.glow.enabled && effects.glow.amount > 0) ||
    (effects.bloom.enabled && effects.bloom.amount > 0) ||
    (effects.halation.enabled && effects.halation.amount > 0) ||
    (effects.chromatic.enabled && effects.chromatic.amount > 0);

  if (needsCopy && width > 4 && height > 4) {
    const scratch = getScratch(width, height);
    const sctx = scratch.getContext('2d') as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (sctx) {
      sctx.clearRect(0, 0, width, height);
      sctx.drawImage(ctx.canvas as CanvasImageSource, 0, 0, width, height);

      // Phosphor Glow (soft screen pass)
      if (effects.glow.enabled && effects.glow.amount > 0) {
        const amt = clamp(effects.glow.amount / 100, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = amt * 0.42;
        if ('filter' in ctx) {
          ctx.filter = `blur(${(2 + amt * 6).toFixed(1)}px)`;
        }
        ctx.drawImage(scratch as CanvasImageSource, 0, 0);
        ctx.restore();
      }

      // Bloom (wider highlight spread)
      if (effects.bloom.enabled && effects.bloom.amount > 0) {
        const amt = clamp(effects.bloom.amount / 100, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = amt * 0.48;
        if ('filter' in ctx) {
          ctx.filter = `blur(${(8 + amt * 14).toFixed(1)}px) brightness(1.25)`;
        }
        ctx.drawImage(scratch as CanvasImageSource, 0, 0);
        ctx.restore();
      }

      // Halation (warm film-edge scatter)
      if (effects.halation.enabled && effects.halation.amount > 0) {
        const amt = clamp(effects.halation.amount / 100, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = amt * 0.28;
        if ('filter' in ctx) {
          ctx.filter = `blur(${(5 + amt * 10).toFixed(1)}px)`;
        }
        ctx.drawImage(scratch as CanvasImageSource, 0, 0);
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = `rgba(255, 86, 48, ${(amt * 0.14).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // Chromatic Aberration (subtle lateral RGB shift)
      if (effects.chromatic.enabled && effects.chromatic.amount > 0) {
        const shift = Math.max(1, (effects.chromatic.amount / 100) * 6);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.22;
        ctx.drawImage(scratch as CanvasImageSource, -shift, 0);
        ctx.drawImage(scratch as CanvasImageSource, shift, 0);
        ctx.restore();
      }
    }
  }

  // CRT Scanlines
  if (effects.scanlines.enabled && effects.scanlines.amount > 0) {
    const alpha = clamp(effects.scanlines.amount / 100, 0, 1) * 0.48;
    const step = height >= 900 ? 4 : 3;
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${alpha.toFixed(3)})`;
    for (let y = 0; y < height; y += step) {
      ctx.fillRect(0, y, width, 1);
    }
    ctx.restore();
  }

  // Animated Film Grain
  if (effects.grain.enabled && effects.grain.amount > 0) {
    const amt = clamp(effects.grain.amount / 100, 0, 1);
    const tile = getGrainTile();
    const ox = Math.floor((timeSec * 97) % 128);
    const oy = Math.floor((timeSec * 53) % 128);
    ctx.save();
    ctx.globalAlpha = amt * 0.14;
    ctx.globalCompositeOperation = 'overlay';
    for (let y = -oy; y < height; y += 128) {
      for (let x = -ox; x < width; x += 128) {
        ctx.drawImage(tile as CanvasImageSource, x, y);
      }
    }
    ctx.restore();
  }

  // Vignette
  if (effects.vignette.enabled && effects.vignette.amount > 0) {
    const amt = clamp(effects.vignette.amount / 100, 0, 1);
    const rInner = Math.min(width, height) * 0.34;
    const rOuter = Math.hypot(width, height) * 0.56;
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      rInner,
      width * 0.5,
      height * 0.5,
      rOuter,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${(amt * 0.78).toFixed(3)})`);
    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Subtle CRT Frame / Glass Bezel
  if (effects.crtFrame.enabled && effects.crtFrame.amount > 0) {
    const amt = clamp(effects.crtFrame.amount / 100, 0, 1);
    const fg = parseHex(foregroundHex);
    const pad = Math.max(4, Math.min(width, height) * 0.025);
    ctx.save();
    ctx.strokeStyle = `rgba(${fg.r},${fg.g},${fg.b},${(amt * 0.35).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

    ctx.strokeStyle = `rgba(0,0,0,${(amt * 0.65).toFixed(3)})`;
    ctx.lineWidth = pad * 1.4;
    ctx.strokeRect(0, 0, width, height);
    ctx.restore();
  }
}
