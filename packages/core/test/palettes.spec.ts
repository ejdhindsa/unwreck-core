import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { emitCss, emitPaletteCss } from '../src/generate/emit-css'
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
    expect(new Set(declaredNames(css))).toEqual(
      new Set([
        ...themedNames,
        ...(palette === 'unlit' ? ['--uw-font-sans', '--uw-font-display'] : []),
      ]),
    )
  })

  it('is exported by the package', () => {
    expect(packageJson.exports).toHaveProperty([`./palettes/${palette}`])
  })
})
