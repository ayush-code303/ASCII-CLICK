import { describe, expect, it } from 'vitest';
import { computeAspectCrop, computeCaptureDimensions } from '@/engine/pipeline';
import { ironbowColor } from '@/engine/renderers/thermal';

describe('Zoom, capture scale & thermal math', () => {
  it('zooms aspect crop cleanly around center', () => {
    const base = computeAspectCrop(1920, 1080, 1000, 1000, '1:1', 1);
    const zoomed = computeAspectCrop(1920, 1080, 1000, 1000, '1:1', 2);
    expect(zoomed.sw).toBeCloseTo(base.sw / 2);
    expect(zoomed.sh).toBeCloseTo(base.sh / 2);
    expect(zoomed.sx + zoomed.sw * 0.5).toBeCloseTo(960);
    expect(zoomed.sy + zoomed.sh * 0.5).toBeCloseTo(540);
  });

  it('caps capture scale honestly at max edge and reports effective scale', () => {
    const uncapped = computeCaptureDimensions(1000, 800, 2, 4096);
    expect(uncapped.capped).toBe(false);
    expect(uncapped.width).toBe(2000);
    expect(uncapped.height).toBe(1600);
    expect(uncapped.effectiveScale).toBe(2);

    const capped = computeCaptureDimensions(1600, 1200, 4, 4096);
    expect(capped.capped).toBe(true);
    expect(Math.max(capped.width, capped.height)).toBe(4096);
    expect(capped.effectiveScale).toBeLessThan(4);
  });

  it('produces ordered dark-cold to bright-hot Ironbow thermal colors', () => {
    const cold = ironbowColor(0);
    const warm = ironbowColor(0.6);
    const hot = ironbowColor(1);
    expect(cold[0] + cold[1] + cold[2]).toBeLessThan(warm[0] + warm[1] + warm[2]);
    expect(warm[0] + warm[1] + warm[2]).toBeLessThan(hot[0] + hot[1] + hot[2]);
    expect(hot[0]).toBe(255);
  });
});
