import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { themeInitScript } from '../src/theme-init'

const runInitScript = (readStorage: () => string | null, isSystemDark: boolean) => {
  const dataset: { theme?: string } = {}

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
})
