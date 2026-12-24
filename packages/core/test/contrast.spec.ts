import { formatHex, wcagContrast } from 'culori'
import { describe, expect, it } from 'vitest'
import { baseSemanticNames, ink, resolve, scaleNames, step, THEMES } from '../src/generate/resolve'
import { paletteNames } from '../src/source/palette-names'

const MODES = paletteNames.flatMap((palette) => {
  return THEMES.map((activeTheme) => ({ palette, activeTheme }))
})

const calculateContrastRatio = (foregroundColor: string, backgroundColor: string): number => {
  const contrastRatio = wcagContrast(foregroundColor, backgroundColor)

  if (contrastRatio === undefined) {
    throw new Error(
      `Failed to calculate contrast for the pair: ${foregroundColor} over ${backgroundColor}`,
    )
  }

  return contrastRatio
}

describe.each(MODES)('scale invariants ($palette, $activeTheme)', ({ palette, activeTheme }) => {
  it.each(scaleNames)('%s', (scaleName) => {
    const getStepValue = (stepNumber: number) => step(scaleName, stepNumber, activeTheme, palette)

    for (const backgroundStep of [1, 2, 3]) {
      expect(
        calculateContrastRatio(getStepValue(11), getStepValue(backgroundStep)),
      ).toBeGreaterThanOrEqual(4.5)
    }

    for (const backgroundStep of [1, 2]) {
      expect(
        calculateContrastRatio(getStepValue(12), getStepValue(backgroundStep)),
      ).toBeGreaterThanOrEqual(7)
    }

    for (const solidStep of [9, 10]) {
      expect(
        calculateContrastRatio(ink(scaleName, activeTheme, palette), getStepValue(solidStep)),
      ).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe.each(MODES)('semantic pairings ($palette, $activeTheme)', ({ palette, activeTheme }) => {
  const BACKGROUND_TOKENS = ['bg-canvas', 'bg-subtle', 'bg-surface'] as const
  const SURFACE_TOKENS = baseSemanticNames.filter((tokenName) => tokenName.startsWith('bg-'))
  const FOREGROUND_TOKENS = [
    'fg-heading',
    'fg-default',
    'fg-muted',
    'fg-subtle',
    'fg-link',
  ] as const

  it.each(FOREGROUND_TOKENS)('%s clears AA on every text background', (foregroundToken) => {
    for (const backgroundToken of BACKGROUND_TOKENS) {
      const resolvedForeground = resolve(foregroundToken, activeTheme, palette)
      const resolvedBackground = resolve(backgroundToken, activeTheme, palette)

      expect(calculateContrastRatio(resolvedForeground, resolvedBackground)).toBeGreaterThanOrEqual(
        4.5,
      )
    }
  })

  it.each(['focus-ring', 'border-control'])(
    '%s clears WCAG 1.4.11 on every surface',
    (indicatorToken) => {
      for (const surfaceToken of SURFACE_TOKENS) {
        expect(
          calculateContrastRatio(
            resolve(indicatorToken, activeTheme, palette),
            resolve(surfaceToken, activeTheme, palette),
          ),
          surfaceToken,
        ).toBeGreaterThanOrEqual(3)
      }
    },
  )

  it.each(scaleNames)('%s accent pattern is self-consistent', (scaleName) => {
    const resolvedAccentForeground = resolve(`${scaleName}-fg`, activeTheme, palette)
    const resolvedAccentBackground = resolve(`${scaleName}-bg`, activeTheme, palette)

    const resolvedSolidText = resolve(`${scaleName}-on-solid`, activeTheme, palette)

    expect(
      calculateContrastRatio(resolvedAccentForeground, resolvedAccentBackground),
    ).toBeGreaterThanOrEqual(4.5)

    for (const solidToken of [`${scaleName}-solid`, `${scaleName}-solid-hover`]) {
      expect(
        calculateContrastRatio(resolvedSolidText, resolve(solidToken, activeTheme, palette)),
      ).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('palette colors', () => {
  it.each([
    ['unburnt', 'light', '#aa2704'],
    ['unburnt', 'dark', '#76b68c'],
    ['unlit', 'light', '#2f63b5'],
    ['unlit', 'dark', '#a5d0f8'],
  ] as const)('%s %s keeps its brand color exact', (palette, activeTheme, expected) => {
    expect(formatHex(resolve('brand-solid', activeTheme, palette))).toBe(expected)
  })
})

describe('resolution error handling', () => {
  it('throws when resolving unknown semantic token', () => {
    expect(() => resolve('nonexistent-token')).toThrow(/Unknown token "nonexistent-token"/)
  })
})
