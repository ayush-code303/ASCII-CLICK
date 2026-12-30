import { describe, expect, it } from 'vitest';
import {
  buildAsciiHtmlDocument,
  buildCaptureFilename,
  codecToExt,
  codecToMime,
  escapeHtml,
  formatBytes,
} from '@/engine/exporters';
import { resolveCharsetRamp } from '@/constants/charsets';
import { computeAspectCrop } from '@/engine/pipeline';

describe('Exporters, charsets & crop math', () => {
  it('escapes HTML injection characters safely', () => {
    expect(escapeHtml('<script>alert("x&y")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&amp;y&quot;)&lt;/script&gt;',
    );
  });

  it('builds safe standalone HTML document', () => {
    const doc = buildAsciiHtmlDocument('<@&>', '#3dff82', '#080907', 'Test <1>');
    expect(doc).toContain('&lt;@&amp;&gt;');
    expect(doc).toContain('Test &lt;1&gt;');
    expect(doc).toContain('#3dff82');
    expect(doc).not.toContain('<@&>');
  });

  it('sanitizes invalid custom color values in HTML export', () => {
    const doc = buildAsciiHtmlDocument('abc', 'red;background:url(x)', 'bad');
    expect(doc).toContain('color: #3dff82;');
    expect(doc).toContain('background: #080a08;');
  });

  it('maps codecs, byte sizes, and filenames correctly', () => {
    expect(codecToMime('jpeg')).toBe('image/jpeg');
    expect(codecToExt('jpeg')).toBe('jpg');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.00 MB');
    expect(buildCaptureFilename('braille', 'png', Date.UTC(2026, 0, 5, 10, 20, 30))).toMatch(
      /^ascii-click_braille_\d{8}-\d{6}\.png$/,
    );
  });

  it('resolves custom charset or falls back cleanly', () => {
    expect(resolveCharsetRamp('custom', ' .#\n@')).toBe(' .#@');
    expect(resolveCharsetRamp('custom', 'X')).toBe(' .:-=+*#%@');
    expect(resolveCharsetRamp('blocks', '')).toBe(' ░▒▓█');
  });

  it('computes centered aspect-ratio crop rectangles', () => {
    const crop = computeAspectCrop(1920, 1080, 1000, 1000, '1:1');
    expect(crop.sh).toBe(1080);
    expect(crop.sw).toBe(1080);
    expect(crop.sx).toBe(420);
  });
});
