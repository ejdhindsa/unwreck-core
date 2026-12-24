import { type Palette, palettes } from '../source/color'
import { breakpoint, z } from '../source/layout'
import { duration, easing } from '../source/motion'
import { DEFAULT_PALETTE, type PaletteName } from '../source/palette-names'
import { radius } from '../source/radius'
import { shadow } from '../source/shadow'
import { space } from '../source/space'
import { fontRoles, fontSize, fontWeight, letterSpacing, lineHeight } from '../source/typography'
import { accentPattern, semanticDark, semanticLight } from './semantic'

export type Theme = 'light' | 'dark'
export const THEMES = ['light', 'dark'] as const

export type ScaleName = keyof Palette
export const scaleNames = Object.keys(palettes[DEFAULT_PALETTE]) as ScaleName[]

export const patternScales = scaleNames

export const neutralHue = (palette: PaletteName = DEFAULT_PALETTE): number =>
  Math.round(palettes[palette].neutral.hue * 100) / 100

const roundDecimals = (cssValue: string): string => {
  return cssValue.replace(/\d+\.\d+/g, (matched) => {
    return String(Math.round(Number(matched) * 10000) / 10000)
  })
}

function getScale(scaleName: string, palette: PaletteName) {
  const scales: Record<string, Palette[ScaleName] | undefined> = palettes[palette]
  const scale = scales[scaleName]

  if (!scale) {
    throw new Error(`Unknown scale "${scaleName}". Available scales are: ${scaleNames.join(', ')}`)
  }

  return scale
}

export function step(
  scaleName: string,
  stepNumber: number,
  theme: Theme,
  palette: PaletteName = DEFAULT_PALETTE,
): string {
  const scaleRamp = getScale(scaleName, palette)[theme]

  const stepValue = scaleRamp[stepNumber - 1]

  if (!stepValue) {
    throw new Error(`Scale "${scaleName}" does not have step ${stepNumber} (expected 1–12).`)
  }

  return roundDecimals(stepValue)
}

export function ink(
  scaleName: string,
  theme: Theme,
  palette: PaletteName = DEFAULT_PALETTE,
): string {
  const colorScale = getScale(scaleName, palette)
  const solidColor = theme === 'light' ? colorScale.onSolidLight : colorScale.onSolidDark

  return roundDecimals(solidColor)
}

function controlBorder(scaleName: string, theme: Theme, palette: PaletteName): string {
  const colorScale = getScale(scaleName, palette)

  return roundDecimals(
    theme === 'light' ? colorScale.controlBorderLight : colorScale.controlBorderDark,
  )
}

const getSemanticMap = (theme: Theme): Record<string, string> => {
  return theme === 'light' ? semanticLight : semanticDark
}

export const baseSemanticNames: string[] = Object.keys(semanticLight)

export const accentSuffixes = Object.keys(accentPattern) as (keyof typeof accentPattern)[]

export const accentTokenNames: string[] = patternScales.flatMap((scale) => {
  return accentSuffixes.map((suffix) => `${scale}-${suffix}`)
})

export const semanticNames: string[] = [...baseSemanticNames, ...accentTokenNames]

export function resolve(
  tokenName: string,
  theme: Theme = 'light',
  palette: PaletteName = DEFAULT_PALETTE,
): string {
  const mapReference = getSemanticMap(theme)[tokenName]

  if (mapReference) {
    const [scaleName, stepNumber] = mapReference.split('.')
    if (scaleName && stepNumber === 'control') {
      return controlBorder(scaleName, theme, palette)
    }

    const parsedStep = Number(stepNumber)
    if (!scaleName || !stepNumber || Number.isNaN(parsedStep)) {
      throw new Error(
        `Invalid semantic mapping "${mapReference}" for token "${tokenName}" (expected format: "scale.step").`,
      )
    }
    return step(scaleName, parsedStep, theme, palette)
  }

  // Accent patterns resolve as [scale]-[suffix] (e.g. brand-solid).
  // Base semantic tokens (bg-*, fg-*, border-*) are resolved first via getSemanticMap above.
  const firstDashIndex = tokenName.indexOf('-')

  if (firstDashIndex > 0) {
    const parsedScale = tokenName.slice(0, firstDashIndex)
    const parsedSuffix = tokenName.slice(firstDashIndex + 1)

    const isValidScale = scaleNames.includes(parsedScale as ScaleName)
    const isValidSuffix = parsedSuffix in accentPattern

    if (isValidScale && isValidSuffix) {
      const targetStep = accentPattern[parsedSuffix as keyof typeof accentPattern]

      if (targetStep === 'ink') {
        return ink(parsedScale, theme, palette)
      }
      return step(parsedScale, targetStep, theme, palette)
    }
  }

  throw new Error(`Unknown token "${tokenName}".`)
}

export function primitiveColorVars(
  theme: Theme,
  palette: PaletteName = DEFAULT_PALETTE,
): Record<string, string> {
  const variables: Record<string, string> = {}

  for (const scaleName of scaleNames) {
    for (let stepNumber = 1; stepNumber <= 12; stepNumber++) {
      variables[`--uw-${scaleName}-${stepNumber}`] = step(scaleName, stepNumber, theme, palette)
    }
  }

  return variables
}

export function shadowVars(
  theme: Theme,
  palette: PaletteName = DEFAULT_PALETTE,
): Record<string, string> {
  const activeShadows = shadow(neutralHue(palette))[theme]

  return {
    '--uw-shadow-sm': activeShadows.sm,
    '--uw-shadow-md': activeShadows.md,
    '--uw-shadow-lg': activeShadows.lg,
  }
}

const addPrefix = (prefix: string, tokens: Record<string, string>): Record<string, string> => {
  const entries = Object.entries(tokens).map(([key, value]) => {
    return [`--uw-${prefix}-${key}`, value]
  })

  return Object.fromEntries(entries)
}

export function staticVars(): Record<string, string> {
  return {
    ...addPrefix('space', space),
    ...addPrefix('radius', radius),
    ...addPrefix('font-size', fontSize),
    ...addPrefix('font-weight', fontWeight),
    ...addPrefix('line-height', lineHeight),
    ...addPrefix('letter-spacing', letterSpacing),
    ...addPrefix('duration', duration),
    ...addPrefix('easing', easing),
    ...addPrefix('breakpoint', breakpoint),
    ...addPrefix('z', z),
  }
}

export function semanticVars(
  theme: Theme,
  palette: PaletteName = DEFAULT_PALETTE,
): Record<string, string> {
  const variables: Record<string, string> = {}

  // e.g. --uw-fg-muted: var(--uw-neutral-11)
  for (const [tokenName, mapReference] of Object.entries(getSemanticMap(theme))) {
    const [scaleName, stepNumber] = mapReference.split('.')
    variables[`--uw-${tokenName}`] =
      stepNumber === 'control'
        ? resolve(tokenName, theme, palette)
        : `var(--uw-${scaleName}-${stepNumber})`
  }

  for (const scaleName of patternScales) {
    for (const suffix of accentSuffixes) {
      const targetStep = accentPattern[suffix]

      variables[`--uw-${scaleName}-${suffix}`] =
        targetStep === 'ink'
          ? ink(scaleName, theme, palette)
          : `var(--uw-${scaleName}-${targetStep})`
    }
  }

  return variables
}

export function tokenNames(): string[] {
  const variableNames = [
    ...Object.keys(semanticVars('light')),
    ...Object.keys(primitiveColorVars('light')),
    ...Object.keys(shadowVars('light')),
    ...Object.keys(staticVars()),
    ...fontRoles.map((role) => `--uw-font-${role}`),
  ]

  return variableNames.map((variableName) => variableName.slice('--uw-'.length))
}
