export interface CharsetDefinition {
  id: string;
  label: string;
  ramp: string;
}

export const CHARSETS: readonly CharsetDefinition[] = [
  { id: 'standard', label: 'STANDARD', ramp: ' .:-=+*#%@' },
  { id: 'dense', label: 'DENSE', ramp: ' .\'`^",:;Il!i><~+_-?][}{1)(|\\/*#MW&8%B@$' },
  { id: 'minimal', label: 'MINIMAL', ramp: ' .+*#' },
  { id: 'blocks', label: 'BLOCKS', ramp: ' ░▒▓█' },
  { id: 'shade-rev', label: 'REV BLOCK', ramp: '█▓▒░ ' },
  { id: 'binary', label: 'BINARY', ramp: ' 01' },
  { id: 'binary-hd', label: 'BIN+HASH', ramp: ' 01#@' },
  { id: 'dots', label: 'DOTS', ramp: ' .·•●◉' },
  { id: 'circles', label: 'CIRCLES', ramp: ' .oO0◎●' },
  { id: 'matrix', label: 'MATRIX', ramp: ' .:*+=017Z#' },
  { id: 'edges', label: 'EDGES', ramp: '  .,-_~:;=!*#$@' },
  { id: 'box-thin', label: 'BOX THIN', ramp: ' ─│┌┐└┘├┤┬┴┼' },
  { id: 'box-bold', label: 'BOX BOLD', ramp: ' ═║╔╗╚╝╠╣╦╩╬' },
  { id: 'braille', label: 'BRAILLE', ramp: ' ⠁⠃⠇⡇⣇⣧⣷⣿' },
  { id: 'hatch', label: 'HATCH', ramp: ' .-/\\X#%@' },
  { id: 'tech', label: 'TECH', ramp: ' .:+xX$#' },
  { id: 'numeric', label: 'NUMERIC', ramp: ' 1723456980' },
  { id: 'upper', label: 'UPPER', ramp: ' .IJLTYXWM' },
  { id: 'lower', label: 'LOWER', ramp: ' .ciloxmw#' },
  { id: 'arrows', label: 'ARROWS', ramp: ' .<>^v+*' },
  { id: 'stars', label: 'STARS', ramp: ' .`\'*✦✧✶✹' },
  { id: 'geometric', label: 'GEOM', ramp: ' .▪▫◾◼■' },
  { id: 'retro-ibm', label: 'CRT CP437', ramp: ' .,:;░▒▓█' },
  { id: 'runes', label: 'RUNIC', ramp: ' .ᚠᚢᚦᚨᚱᚲᚷᚹ' },
] as const;

export const DEFAULT_CHARSET_ID = 'standard';

export function resolveCharsetRamp(charsetId: string, customCharset: string): string {
  if (charsetId === 'custom') {
    const cleaned = customCharset.replace(/[\r\n]/g, '');
    if (cleaned.length >= 2) {
      return cleaned;
    }
  }
  const found = CHARSETS.find((c) => c.id === charsetId);
  return found ? found.ramp : CHARSETS[0].ramp;
}
