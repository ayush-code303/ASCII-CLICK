import { describe, expect, it } from 'vitest';
import { encodeBrailleCell } from '@/engine/renderers/braille';

describe('Braille 2x4 dot matrix encoding', () => {
  it('encodes all-dark block as empty Braille U+2800', () => {
    expect(encodeBrailleCell([0, 0, 0, 0, 0, 0, 0, 0], 128)).toBe('\u2800');
  });

  it('encodes all-lit block as full Braille U+28FF', () => {
    expect(encodeBrailleCell([255, 255, 255, 255, 255, 255, 255, 255], 128)).toBe('\u28ff');
  });

  it('encodes single top-left dot accurately', () => {
    expect(encodeBrailleCell([200, 0, 0, 0, 0, 0, 0, 0], 128)).toBe('\u2801');
  });

  it('encodes bottom-right dot (bit 0x80) accurately', () => {
    expect(encodeBrailleCell([0, 0, 0, 0, 0, 0, 0, 200], 128)).toBe('\u2880');
  });

  it('encodes left column 4 dots accurately', () => {
    // Row 0,1,2,3 col 0 -> indices 0,2,4,6 -> bits 0x01 + 0x02 + 0x04 + 0x40 = 0x47
    expect(encodeBrailleCell([255, 0, 255, 0, 255, 0, 255, 0], 128)).toBe('\u2847');
  });
});
