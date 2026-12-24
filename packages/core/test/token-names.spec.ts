import { expect, it } from 'vitest'
import { emitCss } from '../src/generate/emit-css'
import { emitTs } from '../src/generate/emit-ts'
import { tokenNames } from '../src/generate/resolve'

it('covers every custom property in tokens.css and the font stacks', () => {
  const declaredNames = [...emitCss().matchAll(/^\s*--uw-([a-z0-9-]+):/gm)].map((match) => match[1])
  const fontNames = ['font-sans', 'font-display', 'font-mono']

  expect(new Set(tokenNames())).toEqual(new Set([...declaredNames, ...fontNames]))
})

it.each([
  'font-sans',
  'font-weight-bold',
  'line-height-tight',
  'letter-spacing-wide',
  'z-modal',
  'breakpoint-md',
  'brand-9',
])('TokenName accepts %s', (tokenName) => {
  expect(emitTs()).toContain(`  | "${tokenName}"\n`)
})
