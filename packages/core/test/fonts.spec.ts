import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { create, type Font } from 'fontkit'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildFonts } from '../src/fonts/build'

const sourceDir = fileURLToPath(new URL('../fonts', import.meta.url))
const outputDir = mkdtempSync(join(tmpdir(), 'uw-fonts-'))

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
