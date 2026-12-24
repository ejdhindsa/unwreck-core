import { readFileSync } from 'node:fs'
import { differenceCiede2000 } from 'culori'
import { describe, expect, it } from 'vitest'
import { emitCss, emitPaletteCss } from '../src/generate/emit-css'
import {
  primitiveColorVars,
  resolve,
  semanticVars,
  shadowVars,
  THEMES,
} from '../src/generate/resolve'
import { DEFAULT_PALETTE, paletteNames } from '../src/source/palette-names'
import { paletteFonts } from '../src/source/typography'

const extraPalettes = paletteNames.filter((palette) => palette !== DEFAULT_PALETTE)
const packageJson = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as { exports: Record<string, unknown> }

const readBlock = (css: string, selector: string) => {
  const start = css.indexOf(`${selector} {`)
  expect(start, selector).toBeGreaterThan(-1)

  const block = css.slice(start, css.indexOf('\n}', start))
  return Object.fromEntries(
    [...block.matchAll(/^\s*(--uw-[a-z0-9-]+): (.+);$/gm)].map(([, name, value]) => [name, value]),
  )
}

describe.each(extraPalettes)('%s', (palette) => {
  const css = emitPaletteCss(palette)
  const attribute = `[data-palette="${palette}"]`
  const selectors = {
    light: `${attribute}[data-palette],\n${attribute} [data-theme="light"]`,
    dark: `${attribute}[data-theme="dark"],\n${attribute} [data-theme="dark"]`,
  }

  it.each(THEMES)('emits its own %s values', (theme) => {
    const { '--uw-font-sans': bodyFont, ...themedValues } = readBlock(css, selectors[theme])

    expect(themedValues).toEqual({
      ...primitiveColorVars(theme, palette),
      ...shadowVars(theme, palette),
      ...semanticVars(theme, palette),
    })
    expect(bodyFont).toBe(theme === 'light' ? paletteFonts[palette] : undefined)
  })

  it('puts the dark block last, because both blocks have the same specificity', () => {
    expect(css.indexOf(selectors.dark)).toBeGreaterThan(css.indexOf(selectors.light))
  })

  it('is exported by the package', () => {
    expect(packageJson.exports).toHaveProperty([`./palettes/${palette}`])
  })
})

describe.each(THEMES)('%s modes', (activeTheme) => {
  const colorDistance = differenceCiede2000()
  const pairs = paletteNames.flatMap((first, index) => {
    return paletteNames.slice(index + 1).map((second) => [first, second] as const)
  })

  it.each(pairs)('%s and %s are easy to tell apart', (first, second) => {
    const distances = ['brand-solid', 'bg-canvas'].map((tokenName) => {
      return colorDistance(
        resolve(tokenName, activeTheme, first),
        resolve(tokenName, activeTheme, second),
      )
    })

    expect(distances.reduce((total, distance) => total + distance, 0)).toBeGreaterThan(22)
  })
})

it('zeroes durations for reduced motion on nested themes too', () => {
  const css = emitCss()
  const reducedMotion = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))

  expect(reducedMotion).toContain(':root,\n  [data-theme] {')
  expect(reducedMotion).toContain('--uw-duration-fast: 0ms;')
})
