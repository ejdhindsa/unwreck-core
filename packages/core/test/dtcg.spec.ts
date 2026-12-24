import { describe, expect, it } from 'vitest'
import { emitDtcg } from '../src/generate/emit-dtcg'

type Group = { [key: string]: unknown }

const collectTokens = (group: Group, inheritedType?: string): [string, unknown][] => {
  const type = (group.$type as string | undefined) ?? inheritedType

  if ('$value' in group) {
    return [[type ?? 'missing', group.$value]]
  }

  return Object.entries(group)
    .filter(([key]) => !key.startsWith('$'))
    .flatMap(([, child]) => collectTokens(child as Group, type))
}

const document = JSON.parse(emitDtcg())
const tokens = collectTokens(document)
const valuesOfType = (type: string) => tokens.filter(([t]) => t === type).map(([, value]) => value)

describe('DTCG 2025.10 values', () => {
  it('only uses known types', () => {
    expect(new Set(tokens.map(([type]) => type))).toEqual(
      new Set(['color', 'dimension', 'duration']),
    )
  })

  it('writes colors as OKLCH objects with a hex fallback', () => {
    for (const value of valuesOfType('color')) {
      expect(value).toEqual({
        colorSpace: 'oklch',
        components: [expect.any(Number), expect.any(Number), expect.any(Number)],
        hex: expect.stringMatching(/^#[0-9a-f]{6}$/),
      })
    }
  })

  it('writes dimensions and durations with an allowed unit', () => {
    for (const value of valuesOfType('dimension')) {
      expect(value).toEqual({
        value: expect.any(Number),
        unit: expect.stringMatching(/^(px|rem)$/),
      })
    }
    for (const value of valuesOfType('duration')) {
      expect(value).toEqual({ value: expect.any(Number), unit: 'ms' })
    }
  })

  it('converts known values exactly', () => {
    expect(document.color.light.semantic['danger-on-solid'].$value).toEqual({
      colorSpace: 'oklch',
      components: [1, 0, 0],
      hex: '#ffffff',
    })
    expect(document.color.light.primitive['brand-9'].$value).toEqual({
      colorSpace: 'oklch',
      components: [0.5952, 0.1616, 138.4873],
      hex: '#469428',
    })
    expect(document.color.dark.semantic['bg-canvas'].$value).toEqual({
      colorSpace: 'oklch',
      components: [0.178, 0.0006, 138.4873],
      hex: '#111111',
    })
    expect(document.dimension.space['4'].$value).toEqual({ value: 1, unit: 'rem' })
    expect(document.dimension.space['0'].$value).toEqual({ value: 0, unit: 'px' })
    expect(document.duration.fast.$value).toEqual({ value: 120, unit: 'ms' })
  })
})
