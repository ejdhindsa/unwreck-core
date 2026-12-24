export const paletteNames = ['unmown'] as const

export type PaletteName = (typeof paletteNames)[number]

export const DEFAULT_PALETTE: PaletteName = 'unmown'
