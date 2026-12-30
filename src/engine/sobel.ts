export interface SobelCell {
  magnitude: number;
  angle: number;
}

/**
 * Compute 3x3 Sobel gradient magnitude and orientation at (x, y)
 * over a flattened grayscale buffer of dimensions width x height.
 */
export function sampleSobel(
  gray: Uint8Array,
  width: number,
  height: number,
  x: number,
  y: number,
): SobelCell {
  if (x <= 0 || y <= 0 || x >= width - 1 || y >= height - 1) {
    return { magnitude: 0, angle: 0 };
  }

  const rowPrev = (y - 1) * width;
  const rowCurr = y * width;
  const rowNext = (y + 1) * width;

  const tl = gray[rowPrev + x - 1];
  const tc = gray[rowPrev + x];
  const tr = gray[rowPrev + x + 1];
  const ml = gray[rowCurr + x - 1];
  const mr = gray[rowCurr + x + 1];
  const bl = gray[rowNext + x - 1];
  const bc = gray[rowNext + x];
  const br = gray[rowNext + x + 1];

  const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
  const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;

  // Approximate Euclidean magnitude normalized to ~0..255 range.
  const magnitude = Math.min(255, Math.sqrt(gx * gx + gy * gy) * 0.25);
  const angle = Math.atan2(gy, gx);

  return { magnitude, angle };
}

/**
 * Map a gradient orientation angle (radians, direction of steepest change)
 * to an ASCII contour glyph running perpendicular to the gradient.
 */
export function angleToEdgeGlyph(angleRad: number): string {
  // Normalize angle to [0, PI)
  let deg = (angleRad * 180) / Math.PI;
  if (deg < 0) deg += 180;

  // Steepest change vertical (~90 deg) -> horizontal contour '-'
  // Steepest change horizontal (~0 or ~180 deg) -> vertical contour '|'
  if (deg < 22.5 || deg >= 157.5) return '|';
  if (deg < 67.5) return '/';
  if (deg < 112.5) return '-';
  return '\\';
}
