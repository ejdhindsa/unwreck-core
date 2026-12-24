import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const resetCss = readFileSync(new URL('../src/reset.css', import.meta.url), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
)

it('keeps every reset rule inside @layer base', () => {
  let depth = 0
  const topLevelCss = [...resetCss]
    .filter((character) => {
      if (character === '{') depth++
      const isTopLevel = depth === 0
      if (character === '}') depth--
      return isTopLevel
    })
    .join('')
    .trim()

  expect(topLevelCss).toBe('@layer base')
})
