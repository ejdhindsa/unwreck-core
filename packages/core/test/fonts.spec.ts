import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { create, type Font } from 'fontkit'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildFonts, FONT_DEFINITIONS } from '../src/fonts/build'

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
  it('pins the optical size of Inter to its text design', () => {
    const inter = openFont(join(outputDir, 'Inter.woff2'))

    expect(Object.keys(inter.variationAxes)).toEqual(['wght'])
    expect(inter.copyright).toContain('The Inter Project Authors')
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
