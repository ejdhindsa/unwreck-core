export const paletteList = [
  { name: 'unmown', light: 'Unmown', dark: 'Untamed' },
  { name: 'unburnt', light: 'Unburnt', dark: 'Unmoored' },
  { name: 'unlit', light: 'Unclouded', dark: 'Unlit' },
] as const

export type PaletteName = (typeof paletteList)[number]['name']

export const paletteNames: PaletteName[] = paletteList.map(({ name }) => name)

export const DEFAULT_PALETTE: PaletteName = 'unmown'
