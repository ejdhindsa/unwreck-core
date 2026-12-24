import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const resetCss = readFileSync(new URL('../src/reset.css', import.meta.url), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
)

const layerStart = resetCss.indexOf('@layer base {')
const layerEnd = resetCss.indexOf('\n}\n', layerStart)
const layeredCss = resetCss.slice(layerStart, layerEnd)
const unlayeredCss = resetCss.slice(layerEnd)

it('declares the layers that must sit below base', () => {
  expect(resetCss.slice(0, layerStart).trim()).toBe('@layer properties, theme, base;')
})

it('keeps normal rules in the layer and !important rules outside it', () => {
  const unlayeredDeclarations = unlayeredCss.match(/[\w-]+:\s[^;{}]+;/g) ?? []

  expect(layeredCss).not.toContain('!important')
  expect(unlayeredDeclarations).toHaveLength(5)
  for (const declaration of unlayeredDeclarations) {
    expect(declaration).toContain('!important')
  }
})
