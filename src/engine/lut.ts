export interface RGB {
  r: number;
  g: number;
  b: number;
}

/**
 * Clamp a numeric value cleanly into [min, max].
 */
export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/**
 * Parse a #RGB or #RRGGBB hex string into 0..255 RGB channels.
 */
export function parseHex(hex: string): RGB {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16) || 0,
      g: parseInt(clean[1] + clean[1], 16) || 0,
      b: parseInt(clean[2] + clean[2], 16) || 0,
    };
  }
  if (clean.length >= 6) {
    const num = parseInt(clean.slice(0, 6), 16);
    if (!Number.isNaN(num)) {
      return {
        r: (num >> 16) & 255,
        g: (num >> 8) & 255,
        b: num & 255,
      };
    }
  }
  return { r: 61, g: 255, b: 130 };
}

/**
 * Compute perceptual luminance using ITU-R BT.709 coefficients.
 */
export function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Precompute a 256-entry tone lookup table applying brightness,
 * contrast (pivoted around mid-gray 128), gamma curve, and inversion.
 */
export function buildToneLut(
  contrast: number,
  brightness: number,
  gamma = 1.0,
  invert = false,
): Uint8Array {
  const lut = new Uint8Array(256);
  const safeGamma = clamp(gamma, 0.25, 4.0);
  const invGamma = 1 / safeGamma;

  for (let i = 0; i < 256; i++) {
    let v = (i - 128) * contrast + 128 + brightness;
    v = clamp(v, 0, 255) / 255;
    if (safeGamma !== 1.0) {
      v = Math.pow(v, invGamma);
    }
    let out = Math.round(clamp(v, 0, 1) * 255);
    if (invert) {
      out = 255 - out;
    }
    lut[i] = out;
  }
  return lut;
}

/**
 * Quantize a 0..255 value to N discrete output levels (>= 2).
 */
export function quantizeChannel(value: number, levels: number): number {
  const n = Math.max(2, Math.round(levels));
  const step = 255 / (n - 1);
  return clamp(Math.round(Math.round(value / step) * step), 0, 255);
}

/**
 * Linearly blend two RGB colors by ratio t in [0, 1].
 */
export function lerpColor(a: RGB, b: RGB, t: number): RGB {
  const k = clamp(t, 0, 1);
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
  };
}

/**
 * Convert RGB channels to a CSS hex color string.
 */
export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (c: number) => clamp(Math.round(c), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Pick high-contrast ink (#080907 dark or #f6f8f4 light) for text placed on top of a hex background.
 */
export function contrastTextColor(hex: string): string {
  const { r, g, b } = parseHex(hex);
  return luminance(r, g, b) >= 118 ? '#080907' : '#f6f8f4';
}
