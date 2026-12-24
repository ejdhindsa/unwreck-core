import { buildScale, type LightnessRamps, type ScaleInput } from '../generate/scale'
import type { PaletteName } from './palette-names'

interface PaletteInput {
  brand: ScaleInput
  neutral?: ScaleInput
  lightness?: LightnessRamps
}

const buildPalette = ({
  brand,
  neutral = { ...brand, chromaScale: 0.055 },
  lightness,
}: PaletteInput) => ({
  neutral: buildScale('neutral', neutral, lightness),
  brand: buildScale('brand', brand, lightness),
  success: buildScale('success', { anchor: '#12A150', onSolid: 'dark' }, lightness),
  warning: buildScale('warning', { anchor: '#D9A000', onSolid: 'dark' }, lightness),
  danger: buildScale('danger', { anchor: '#D62C2C', onSolid: 'light' }, lightness),
  info: buildScale('info', { anchor: '#2E7FD4', onSolid: 'light' }, lightness),
})

export type Palette = ReturnType<typeof buildPalette>

export const palettes: Record<PaletteName, Palette> = {
  unmown: buildPalette({ brand: { anchor: '#439124' } }),
}
