export type ColorPaletteId = 'cobalt' | 'teal' | 'indigo' | 'mulberry' | 'graphite';

export interface ColorPaletteOption {
  id: ColorPaletteId;
  label: string;
  description: string;
  lightSwatch: string;
  darkSwatch: string;
}

export const PALETTE_STORAGE_KEY = 'ledgerline-palette';

export const COLOR_PALETTES: ColorPaletteOption[] = [
  {
    id: 'cobalt',
    label: 'Cobalt',
    description: 'Cool slate & blue',
    lightSwatch: '#1D4ED8',
    darkSwatch: '#3B82F6',
  },
  {
    id: 'teal',
    label: 'Teal',
    description: 'Mineral mist & teal',
    lightSwatch: '#0F766E',
    darkSwatch: '#2DD4BF',
  },
  {
    id: 'indigo',
    label: 'Indigo',
    description: 'Crisp dusk & indigo',
    lightSwatch: '#4338CA',
    darkSwatch: '#818CF8',
  },
  {
    id: 'mulberry',
    label: 'Mulberry',
    description: 'Soft rose-gray & berry',
    lightSwatch: '#9D174D',
    darkSwatch: '#F472B6',
  },
  {
    id: 'graphite',
    label: 'Graphite',
    description: 'Minimal monochrome',
    lightSwatch: '#1E293B',
    darkSwatch: '#E2E8F0',
  },
];

export const VALID_PALETTE_IDS = new Set<ColorPaletteId>(
  COLOR_PALETTES.map((p) => p.id)
);

export function resolvePaletteId(raw: string | null | undefined): ColorPaletteId {
  if (raw && VALID_PALETTE_IDS.has(raw as ColorPaletteId)) {
    return raw as ColorPaletteId;
  }
  return 'cobalt';
}
