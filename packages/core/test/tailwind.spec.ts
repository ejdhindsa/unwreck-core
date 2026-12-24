import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { compile } from 'tailwindcss'
import { describe, expect, it } from 'vitest'
import { emitTailwind } from '../src/generate/emit-tailwind'
import { breakpoint } from '../src/source/layout'

const tailwindEntry = createRequire(import.meta.url).resolve('tailwindcss/index.css')

const buildCss = async (classNames: string[]): Promise<string> => {
  const compiler = await compile(`@import "tailwindcss";\n${emitTailwind()}`, {
    loadStylesheet: async (id, base) => ({
      path: id,
      base,
      content: readFileSync(tailwindEntry, 'utf8'),
    }),
  })

  return compiler.build(classNames)
}

describe('breakpoints', () => {
  it('are emitted as literal values', () => {
    const breakpointLines = emitTailwind()
      .split('\n')
      .filter((line) => line.includes('--breakpoint-'))

    expect(breakpointLines).toHaveLength(Object.keys(breakpoint).length)
    for (const line of breakpointLines) {
      expect(line).not.toContain('var(')
    }
  })

  it.each(Object.entries(breakpoint))('%s compiles to a valid media query', async (name, width) => {
    expect(await buildCss([`${name}:flex`])).toContain(`@media (width >= ${width})`)
  })
})

describe('token utilities', () => {
  it.each([
    ['duration-fast', 'var(--uw-duration-fast)'],
    ['ease-standard', 'var(--uw-easing-standard)'],
    ['z-modal', 'z-index: var(--uw-z-modal)'],
    ['font-medium', 'font-weight: var(--uw-font-weight-medium)'],
    ['leading-tight', 'line-height: var(--uw-line-height-tight)'],
    ['leading-none', 'line-height: var(--uw-line-height-none)'],
    ['tracking-wide', 'letter-spacing: var(--uw-letter-spacing-wide)'],
    ['text-xl', 'font-size: var(--uw-font-size-xl)'],
    ['rounded-md', 'border-radius: var(--uw-radius-md)'],
  ])('%s uses its token', async (className, expected) => {
    const css = await buildCss([className])
    const rule = css.slice(css.indexOf(`.${className} {`))

    expect(rule.slice(0, rule.indexOf('\n  }'))).toContain(expected)
  })
})
