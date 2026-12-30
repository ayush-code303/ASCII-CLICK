import type { PalettePreset } from '@/types';

export const PALETTES: readonly PalettePreset[] = [
  {
    id: 'p31',
    label: 'P31 PHOSPHOR',
    code: 'GRN',
    fg: '#3dff82',
    bg: '#080a08',
    accent: '#3dff82',
  },
  {
    id: 'p1',
    label: 'AMBER CRT',
    code: 'AMB',
    fg: '#ffb020',
    bg: '#0d0904',
    accent: '#ffb020',
  },
  {
    id: 'bone',
    label: 'PAPER MONO',
    code: 'BNW',
    fg: '#ecebe1',
    bg: '#090908',
    accent: '#ecebe1',
  },
  {
    id: 'ice',
    label: 'ICE TERMINAL',
    code: 'CYN',
    fg: '#56e6ea',
    bg: '#060c0e',
    accent: '#56e6ea',
  },
  {
    id: 'crimson',
    label: 'NIGHT RED',
    code: 'RED',
    fg: '#ff5252',
    bg: '#0e0505',
    accent: '#ff5252',
  },
  {
    id: 'gb',
    label: 'POCKET 89',
    code: 'DMG',
    fg: '#9bbc0f',
    bg: '#0f380f',
    accent: '#9bbc0f',
  },
  {
    id: 'blueprint',
    label: 'BLUEPRINT',
    code: 'BLU',
    fg: '#e6f4ff',
    bg: '#0a2540',
    accent: '#63b3ff',
  },
  {
    id: 'invert-ink',
    label: 'NEWSPRINT',
    code: 'INK',
    fg: '#141512',
    bg: '#e9e6d8',
    accent: '#ff5a1f',
  },
] as const;

export const DEFAULT_PALETTE_ID = 'p31';
