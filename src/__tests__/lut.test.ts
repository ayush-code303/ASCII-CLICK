import { describe, expect, it } from 'vitest';
import {
  buildToneLut,
  clamp,
  contrastTextColor,
  lerpColor,
  luminance,
  parseHex,
  quantizeChannel,
  rgbToHex,
} from '@/engine/lut';

describe('LUT & color math', () => {
  it('computes ITU-R BT.709 perceptual luminance accurately', () => {
    expect(luminance(0, 0, 0)).toBeCloseTo(0);
    expect(luminance(255, 255, 255)).toBeCloseTo(255);
    expect(luminance(0, 255, 0)).toBeGreaterThan(luminance(255, 0, 0));
    expect(luminance(255, 0, 0)).toBeGreaterThan(luminance(0, 0, 255));
  });

  it('parses 3-digit and 6-digit hex strings safely', () => {
    expect(parseHex('#fff')).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseHex('#3dff82')).toEqual({ r: 61, g: 255, b: 130 });
    expect(parseHex('invalid')).toEqual({ r: 61, g: 255, b: 130 });
  });

  it('builds identity LUT at default parameters', () => {
    const lut = buildToneLut(1, 0, 1, false);
    expect(lut[0]).toBe(0);
    expect(lut[128]).toBe(128);
    expect(lut[255]).toBe(255);
  });

  it('inverts LUT cleanly when invert=true', () => {
    const lut = buildToneLut(1, 0, 1, true);
    expect(lut[0]).toBe(255);
    expect(lut[255]).toBe(0);
  });

  it('increases contrast around midpoint 128', () => {
    const lut = buildToneLut(2, 0, 1, false);
    expect(lut[64]).toBe(0);
    expect(lut[192]).toBe(255);
  });

  it('quantizes channels into discrete tone steps', () => {
    expect(quantizeChannel(40, 2)).toBe(0);
    expect(quantizeChannel(210, 2)).toBe(255);
    expect(quantizeChannel(127, 3)).toBe(128);
  });

  it('clamps, lerps, converts RGB to hex, and chooses high-contrast text color', () => {
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
    expect(lerpColor({ r: 0, g: 0, b: 0 }, { r: 200, g: 100, b: 50 }, 0.5)).toEqual({
      r: 100,
      g: 50,
      b: 25,
    });
    expect(rgbToHex(61, 255, 130)).toBe('#3dff82');
    expect(contrastTextColor('#3dff82')).toBe('#080907');
    expect(contrastTextColor('#ffb020')).toBe('#080907');
    expect(contrastTextColor('#ff5a1f')).toBe('#080907');
    expect(contrastTextColor('#0a2540')).toBe('#f6f8f4');
  });
});
