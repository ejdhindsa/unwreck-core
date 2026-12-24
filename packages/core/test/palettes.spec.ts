import { readFileSync } from 'node:fs'
import { differenceCiede2000 } from 'culori'
import { describe, expect, it } from 'vitest'
import { emitCss, emitPaletteCss } from '../src/generate/emit-css'
import { resolve, THEMES } from '../src/generate/resolve'
import { DEFAULT_PALETTE, paletteNames } from '../src/source/palette-names'

const extraPalettes = paletteNames.filter((palette) => palette !== DEFAULT_PALETTE)
const packageJson = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as { exports: Record<string, unknown> }

const declaredNames = (css: string) => {
  return [...css.matchAll(/^\s*(--uw-[a-z0-9-]+):/gm)].map((match) => match[1])
}

const darkBlock = (css: string) => {
  const start = css.search(/\[data-theme="dark"\](,\n.*)? \{/)
  return css.slice(start, css.indexOf('\n}', start))
}

describe.each(extraPalettes)('%s', (palette) => {
  const css = emitPaletteCss(palette)

  it('sets every color and shadow that the default dark theme sets', () => {
    const themedNames = new Set(declaredNames(darkBlock(emitCss())))

    expect(themedNames.size).toBeGreaterThan(100)
    expect(new Set(declaredNames(darkBlock(css)))).toEqual(themedNames)
    expect(new Set(declaredNames(css))).toEqual(new Set([...themedNames, '--uw-font-sans']))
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
