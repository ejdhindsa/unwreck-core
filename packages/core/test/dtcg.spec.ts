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

const tokens = collectTokens(JSON.parse(emitDtcg()))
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
})
