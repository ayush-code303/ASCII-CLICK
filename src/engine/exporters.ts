import type { OutputCodec } from '@/types';

/**
 * Escape HTML special characters safely before embedding ASCII art in HTML export.
 */
export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Build a standalone self-contained HTML page showing captured ASCII/Braille art.
 */
export function buildAsciiHtmlDocument(
  asciiText: string,
  foreground: string,
  background: string,
  title = 'ASCII-CLICK Export',
): string {
  const safeTitle = escapeHtml(title);
  const safeBody = escapeHtml(asciiText);
  const safeFg = /^#[0-9a-fA-F]{3,8}$/.test(foreground) ? foreground : '#3dff82';
  const safeBg = /^#[0-9a-fA-F]{3,8}$/.test(background) ? background : '#080a08';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    min-height: 100vh;
    background: ${safeBg};
    color: ${safeFg};
    display: grid;
    place-items: center;
    padding: 20px;
    font-family: ui-monospace, "JetBrains Mono", SFMono-Regular, Menlo, Consolas, monospace;
  }
  pre {
    white-space: pre;
    font-size: clamp(6px, 1.35vw, 13px);
    line-height: 1.05;
    letter-spacing: 0.04em;
    overflow: auto;
    max-width: 100%;
    padding: 16px;
    border: 1px solid ${safeFg}33;
  }
</style>
</head>
<body>
<pre>${safeBody}</pre>
</body>
</html>`;
}

export function codecToMime(codec: OutputCodec): string {
  switch (codec) {
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    default:
      return 'image/png';
  }
}

export function codecToExt(codec: OutputCodec): string {
  return codec === 'jpeg' ? 'jpg' : codec;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildCaptureFilename(engine: string, ext: string, timestamp = Date.now()): string {
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  return `ascii-click_${engine}_${stamp}.${ext}`;
}
