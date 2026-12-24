import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { themeInitScript } from '../src/theme-init'

const runInitScript = (
  readStorage: (key: string) => string | null,
  isSystemDark: boolean,
  dataset: { theme?: string; palette?: string } = {},
) => {
  runInNewContext(themeInitScript, {
    get localStorage() {
      return { getItem: readStorage }
    },
    matchMedia: () => ({ matches: isSystemDark }),
    document: { documentElement: { dataset } },
  })

  return dataset.theme
}

describe('theme init script', () => {
  it.each([
    ['dark', false, 'dark'],
    ['light', true, 'light'],
    [null, true, 'dark'],
    [null, false, 'light'],
    ['unknown', true, 'dark'],
  ])('stored %s with system dark %s gives %s', (storedTheme, isSystemDark, expected) => {
    expect(runInitScript(() => storedTheme, isSystemDark)).toBe(expected)
  })

  it.each([
    [true, 'dark'],
    [false, 'light'],
  ])('follows the system when storage is blocked (system dark %s)', (isSystemDark, expected) => {
    const denyAccess = () => {
      throw new Error('SecurityError')
    }

    expect(runInitScript(denyAccess, isSystemDark)).toBe(expected)
  })

  it.each([
    ['unlit', undefined, 'unlit'],
    ['unlit', 'unburnt', 'unlit'],
    [null, 'unburnt', 'unburnt'],
    ['unknown', undefined, undefined],
  ])('stored palette %s with markup palette %s gives %s', (stored, markup, expected) => {
    const dataset = { palette: markup }
    runInitScript((key) => (key === 'uw-palette' ? stored : null), false, dataset)

    expect(dataset.palette).toBe(expected)
  })
})
