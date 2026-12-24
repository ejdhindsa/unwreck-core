import { create, type Font } from 'fontkit'
import subsetFont from 'subset-font'

export interface FontSubset {
  name: string
  unicodeRange: string
  data: Buffer
}

// Combining marks (U+300-36F) repeat, because browsers need a letter and its mark in one file.
const SCRIPT_RANGES: Record<string, string> = {
  latin:
    'U+0-FF, U+131, U+152-153, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+2000-206F, U+20AC, U+2122, U+2190-2193, U+2212, U+2215, U+FEFF, U+FFFD',
  'latin-ext':
    'U+100-130, U+132-151, U+154-2BA, U+2BD-2C5, U+2C7-2D9, U+2DB, U+2DD-36F, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF',
  vietnamese: 'U+300-36F, U+1EA0-1EF1',
  cyrillic: 'U+300-36F, U+400-52F, U+1C80-1C8A, U+2116, U+2DE0-2DFF, U+A640-A69F',
  greek: 'U+300-36F, U+370-3FF, U+1F00-1FFF',
}

// A font with a few stray characters of a script gets no separate file for that script.
const MIN_SCRIPT_CHARACTERS = 10

// Copyright, license and license URL: the OFL requires them to stay with the font.
const LICENSE_NAME_IDS = [0, 13, 14]

export function parseUnicodeRange(unicodeRange: string): Set<number> {
  const codePoints = new Set<number>()

  for (const range of unicodeRange.split(',')) {
    const [start, end = start] = range
      .trim()
      .slice('U+'.length)
      .split('-')
      .map((hex) => Number.parseInt(hex, 16))

    if (start === undefined || end === undefined || Number.isNaN(start + end)) {
      throw new Error(`Invalid unicode-range "${range}"`)
    }

    for (let codePoint = start; codePoint <= end; codePoint++) {
      codePoints.add(codePoint)
    }
  }

  return codePoints
}

function formatUnicodeRange(codePoints: number[]): string {
  const ranges: [number, number][] = []

  for (const codePoint of codePoints.toSorted((a, b) => a - b)) {
    const lastRange = ranges.at(-1)

    if (lastRange && codePoint === lastRange[1] + 1) {
      lastRange[1] = codePoint
    } else {
      ranges.push([codePoint, codePoint])
    }
  }

  const toHex = (codePoint: number) => codePoint.toString(16).toUpperCase()

  return ranges
    .map(([start, end]) => `U+${toHex(start)}${end > start ? `-${toHex(end)}` : ''}`)
    .join(', ')
}

export const supportedCharacters = (font: Buffer): number[] => (create(font) as Font).characterSet

export async function splitFont(
  source: Buffer,
  pinnedAxes: Record<string, number> = {},
): Promise<FontSubset[]> {
  const allCharacters = supportedCharacters(source)
  const pinnedFont = await subsetFont(source, String.fromCodePoint(...allCharacters), {
    targetFormat: 'sfnt',
    variationAxes: pinnedAxes,
    preserveNameIds: LICENSE_NAME_IDS,
  })

  const createSubset = async (name: string, unicodeRange: string, characters: number[]) => ({
    name,
    unicodeRange,
    data: await subsetFont(pinnedFont, String.fromCodePoint(...characters), {
      targetFormat: 'woff2',
      preserveNameIds: LICENSE_NAME_IDS,
    }),
  })

  const remaining = new Set(allCharacters)
  const subsets: FontSubset[] = []

  for (const [script, unicodeRange] of Object.entries(SCRIPT_RANGES)) {
    const scriptRange = parseUnicodeRange(unicodeRange)
    const characters = [...remaining].filter((codePoint) => scriptRange.has(codePoint))

    if (characters.length >= MIN_SCRIPT_CHARACTERS) {
      const sharedMarks = allCharacters.filter(
        (codePoint) => scriptRange.has(codePoint) && !remaining.has(codePoint),
      )
      subsets.push(await createSubset(script, unicodeRange, [...characters, ...sharedMarks]))
      for (const codePoint of characters) {
        remaining.delete(codePoint)
      }
    }
  }

  if (remaining.size > 0) {
    const characters = [...remaining]
    subsets.push(await createSubset('symbols', formatUnicodeRange(characters), characters))
  }

  return subsets
}
