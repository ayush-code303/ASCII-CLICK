import { describe, expect, it } from 'vitest';
import { bayerThreshold, ditherGrayscaleBuffer } from '@/engine/renderers/dither';

describe('Dithering algorithms', () => {
  it('returns bounded Bayer thresholds centered around zero', () => {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const t4 = bayerThreshold(x, y, 4);
        const t8 = bayerThreshold(x, y, 8);
        expect(t4).toBeGreaterThanOrEqual(-0.5);
        expect(t4).toBeLessThanOrEqual(0.5);
        expect(t8).toBeGreaterThanOrEqual(-0.5);
        expect(t8).toBeLessThanOrEqual(0.5);
      }
    }
  });

  it('preserves pure black and pure white under all algorithms', () => {
    const black = new Uint8Array(64).fill(0);
    const white = new Uint8Array(64).fill(255);
    for (const alg of ['bayer4', 'bayer8', 'floyd-steinberg', 'atkinson'] as const) {
      expect(Array.from(ditherGrayscaleBuffer(black, 8, 8, alg, 2)).every((v) => v === 0)).toBe(true);
      expect(Array.from(ditherGrayscaleBuffer(white, 8, 8, alg, 2)).every((v) => v === 255)).toBe(true);
    }
  });

  it('produces mixed binary pattern for mid-gray input', () => {
    const mid = new Uint8Array(64).fill(128);
    for (const alg of ['bayer4', 'bayer8', 'floyd-steinberg', 'atkinson'] as const) {
      const out = Array.from(ditherGrayscaleBuffer(mid, 8, 8, alg, 2));
      expect(out.every((v) => v === 0 || v === 255)).toBe(true);
      expect(out.includes(0)).toBe(true);
      expect(out.includes(255)).toBe(true);
    }
  });

  it('supports multi-level quantization (4 levels)', () => {
    const grad = new Uint8Array(64);
    for (let i = 0; i < 64; i++) grad[i] = Math.round((i / 63) * 255);
    const out = new Set(ditherGrayscaleBuffer(grad, 8, 8, 'bayer4', 4));
    expect(out.size).toBeGreaterThanOrEqual(3);
  });
});
