import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { create, type Font } from 'fontkit'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildFonts, FONT_DEFINITIONS } from '../src/fonts/build'
import { parseUnicodeRange, supportedCharacters } from '../src/fonts/subset'

const sourceDir = fileURLToPath(new URL('../fonts', import.meta.url))
const outputDir = mkdtempSync(join(tmpdir(), 'uw-fonts-'))

// Letter frequencies in English text, in percent, including spaces.
const LETTER_WEIGHTS = {
  ' ': 19,
  a: 8.2,
  b: 1.5,
  c: 2.8,
  d: 4.3,
  e: 12.7,
  f: 2.2,
  g: 2,
  h: 6.1,
  i: 7,
  j: 0.15,
  k: 0.77,
  l: 4,
  m: 2.4,
  n: 6.7,
  o: 7.5,
  p: 1.9,
  q: 0.095,
  r: 6,
  s: 6.3,
  t: 9.1,
  u: 2.8,
  v: 0.98,
  w: 2.4,
  x: 0.15,
  y: 2,
  z: 0.074,
}

// Average width in em of the local fallback fonts, measured with the same weights.
const FALLBACK_WIDTHS: Record<string, number> = { Arial: 0.4456, 'Courier New': 0.6001 }

const averageWidth = (font: Font): number => {
  let width = 0
  let totalWeight = 0

  for (const [letter, weight] of Object.entries(LETTER_WEIGHTS)) {
    width += font.glyphForCodePoint(letter.charCodeAt(0)).advanceWidth * weight
    totalWeight += weight
  }

  return width / totalWeight / font.unitsPerEm
}

const openFont = (path: string) => create(readFileSync(path)) as Font

beforeAll(() => buildFonts(sourceDir, outputDir), 60_000)
afterAll(() => rmSync(outputDir, { recursive: true, force: true }))

describe('font sources', () => {
  it.each([
    ['Inter.woff2', 'Inter Variable'],
    ['Inter-Italic.woff2', 'Inter Variable Italic'],
    ['JetBrainsMono.woff2', 'JetBrains Mono Regular'],
    ['JetBrainsMono-Italic.woff2', 'JetBrains Mono Italic'],
  ])('%s is %s', (file, fullName) => {
    expect(openFont(join(sourceDir, file)).fullName).toBe(fullName)
  })
})

describe('built fonts', () => {
  const readFontFaces = (role: string) => {
    const css = readFileSync(join(outputDir, `${role}.css`), 'utf8')
    const faces = css.matchAll(
      /url\('\.\/(.+?)'\)[^}]*?font-style: (.+?);[^}]*?unicode-range: (.+?);/g,
    )

    return [...faces].map(([, file = '', style = '', unicodeRange = '']) => {
      const data = readFileSync(join(outputDir, file))
      return { file, style, data, range: parseUnicodeRange(unicodeRange) }
    })
  }

  const SHIPPED_STYLES = FONT_DEFINITIONS.flatMap(({ role, file, italicFile }) => [
    { role, style: 'normal', file },
    ...(italicFile ? [{ role, style: 'italic', file: italicFile }] : []),
  ])

  it('ships italics for the sans and mono fonts', () => {
    const italicRoles = SHIPPED_STYLES.filter(({ style }) => style === 'italic')
    expect(italicRoles.map(({ role }) => role)).toEqual(['sans', 'mono'])
  })

  it('pins the optical size of Inter to its text design', () => {
    const inter = openFont(join(outputDir, 'Inter-latin.woff2'))

    expect(Object.keys(inter.variationAxes)).toEqual(['wght'])
    // 1150 units at optical size 14. The Inter Display design at 32 has 1060.
    expect(inter.glyphForCodePoint(0x61).advanceWidth).toBe(1150)
    expect(inter.copyright).toContain('The Inter Project Authors')
  })

  it.each(SHIPPED_STYLES)(
    '$role $style subsets keep every character and repeat only marks',
    ({ role, style, file }) => {
      const isCombiningMark = (codePoint: number) => codePoint >= 0x300 && codePoint <= 0x36f
      const shipped = readFontFaces(role)
        .filter((face) => face.style === style)
        .flatMap(({ data }) => supportedCharacters(data))
      const source = supportedCharacters(readFileSync(join(sourceDir, file)))
      const shippedOnce = shipped.filter((codePoint) => !isCombiningMark(codePoint))

      expect(new Set(shipped)).toEqual(new Set(source))
      expect(shippedOnce).toHaveLength(new Set(shippedOnce).size)
    },
  )

  it.each([
    'Inter-cyrillic.woff2',
    'Inter-greek.woff2',
    'Inter-vietnamese.woff2',
    'JetBrainsMono-cyrillic.woff2',
  ])('%s has its own combining marks', (file) => {
    expect(supportedCharacters(readFileSync(join(outputDir, file)))).toContain(0x301)
  })

  it('keeps the JetBrains Mono ligatures', () => {
    const mono = openFont(join(outputDir, 'JetBrainsMono-latin.woff2'))
    const glyphIds = (text: string) => mono.layout(text).glyphs.map(({ id }) => id)

    expect(glyphIds('->')).not.toEqual([...glyphIds('-'), ...glyphIds('>')])
  })

  it.each(FONT_DEFINITIONS)('$role unicode ranges cover their files', ({ role }) => {
    for (const { file, data, range } of readFontFaces(role)) {
      const uncovered = supportedCharacters(data).filter((codePoint) => !range.has(codePoint))
      expect(uncovered, file).toEqual([])
    }
  })

  it('keeps the files for English text under 200 KB', () => {
    const latinBytes = FONT_DEFINITIONS.flatMap(({ role }) => readFontFaces(role))
      .filter(({ file, style }) => style === 'normal' && file.endsWith('-latin.woff2'))
      .reduce((total, { data }) => total + data.length, 0)

    expect(latinBytes).toBeLessThan(200 * 1024)
  })
})

describe('fallback metrics', () => {
  const MEASURED_AT = {
    sans: { opsz: 14, wght: 400 },
    display: { opsz: 48, wght: 700, wdth: 100 },
    mono: { wght: 400 },
  }

  it.each(FONT_DEFINITIONS)('$role matches the shipped font', ({ role, file, fallback }) => {
    const source = openFont(join(sourceDir, file))
    const measured = source.getVariation(MEASURED_AT[role])
    const sizeAdjust = averageWidth(measured) / (FALLBACK_WIDTHS[fallback.local] ?? Number.NaN)
    const toPercent = (value: number) => (value / source.unitsPerEm / sizeAdjust) * 100

    const differences = [
      Number.parseFloat(fallback.sizeAdjust) - sizeAdjust * 100,
      Number.parseFloat(fallback.ascent) - toPercent(source.ascent),
      Number.parseFloat(fallback.descent) - toPercent(-source.descent),
    ]

    for (const difference of differences) {
      expect(Math.abs(difference)).toBeLessThan(0.5)
    }
  })
})
