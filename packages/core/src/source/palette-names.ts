export const paletteList = [
  {
    name: 'unmown',
    light: 'Unmown',
    dark: 'Untamed',
    brand: { light: '#469428', dark: '#469428' },
  },
  {
    name: 'unburnt',
    light: 'Unburnt',
    dark: 'Unmoored',
    brand: { light: '#aa2704', dark: '#76b68c' },
  },
  {
    name: 'unlit',
    light: 'Unclouded',
    dark: 'Unlit',
    brand: { light: '#2f63b5', dark: '#a5d0f8' },
  },
] as const

export type PaletteName = (typeof paletteList)[number]['name']

export const paletteNames: PaletteName[] = paletteList.map(({ name }) => name)

export const DEFAULT_PALETTE: PaletteName = 'unmown'
