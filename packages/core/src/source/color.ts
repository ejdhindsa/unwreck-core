import {
  buildScale,
  DEFAULT_LIGHTNESS,
  type LightnessRamps,
  type ScaleInput,
} from '../generate/scale'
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
  unburnt: buildPalette({
    brand: { anchor: '#AA2704', darkAnchor: '#76B68C' },
    neutral: {
      anchor: '#645D5B',
      darkAnchor: '#51787F',
      darkChroma: [0.45, 0.49, 0.53, 0.57, 0.6, 0.64, 0.68, 0.72, 1, 1, 0.72, 0.28],
    },
    lightness: {
      light: DEFAULT_LIGHTNESS.light,
      dark: [0.205, 0.238, 0.278, 0.31, 0.342, 0.382, 0.445, 0.55, null, null, 0.77, 0.94],
    },
  }),
  unlit: buildPalette({
    brand: { anchor: '#2F63B5', darkAnchor: '#A5D0F8' },
    neutral: { anchor: '#64748F' },
    lightness: {
      light: [0.978, 0.962, 0.94, 0.918, 0.893, 0.865, 0.825, 0.76, null, null, 0.46, 0.3],
      dark: [0.239, 0.267, 0.296, 0.327, 0.357, 0.395, 0.455, 0.55, null, null, 0.76, 0.87],
    },
  }),
}
