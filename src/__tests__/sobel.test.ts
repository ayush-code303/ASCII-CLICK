import { describe, expect, it } from 'vitest';
import { angleToEdgeGlyph, sampleSobel } from '@/engine/sobel';

describe('Sobel edge detection', () => {
  it('returns zero gradient on uniform flat image', () => {
    const flat = new Uint8Array(25).fill(120);
    const res = sampleSobel(flat, 5, 5, 2, 2);
    expect(res.magnitude).toBe(0);
  });

  it('returns zero gradient on image border pixels', () => {
    const buf = new Uint8Array(25).fill(255);
    expect(sampleSobel(buf, 5, 5, 0, 2).magnitude).toBe(0);
    expect(sampleSobel(buf, 5, 5, 2, 4).magnitude).toBe(0);
  });

  it('detects crisp vertical edge with horizontal gradient', () => {
    // Left dark (0), right bright (255)
    const buf = new Uint8Array(5 * 5);
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 5; x++) {
        buf[y * 5 + x] = x >= 2 ? 255 : 0;
      }
    }
    const edge = sampleSobel(buf, 5, 5, 2, 2);
    expect(edge.magnitude).toBeGreaterThan(100);
    expect(angleToEdgeGlyph(edge.angle)).toBe('|');
  });

  it('detects crisp horizontal edge with vertical gradient', () => {
    const buf = new Uint8Array(5 * 5);
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 5; x++) {
        buf[y * 5 + x] = y >= 2 ? 255 : 0;
      }
    }
    const edge = sampleSobel(buf, 5, 5, 2, 2);
    expect(edge.magnitude).toBeGreaterThan(100);
    expect(angleToEdgeGlyph(edge.angle)).toBe('-');
  });
});
