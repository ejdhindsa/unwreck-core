import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildFonts } from './fonts/build'
import { emitCss, emitPaletteCss } from './generate/emit-css'
import { emitDtcg } from './generate/emit-dtcg'
import { emitTailwind } from './generate/emit-tailwind'
import { emitTs } from './generate/emit-ts'
import { DEFAULT_PALETTE, paletteNames } from './source/palette-names'

const packageRoot = fileURLToPath(new URL('..', import.meta.url))
const distDirectory = join(packageRoot, 'dist')
const generatedDirectory = join(packageRoot, 'src', 'generated')

rmSync(distDirectory, { recursive: true, force: true })
rmSync(generatedDirectory, { recursive: true, force: true })
mkdirSync(join(distDirectory, 'palettes'), { recursive: true })
mkdirSync(generatedDirectory, { recursive: true })

writeFileSync(join(distDirectory, 'tokens.css'), emitCss())
for (const palette of paletteNames) {
  if (palette !== DEFAULT_PALETTE) {
    writeFileSync(join(distDirectory, 'palettes', `${palette}.css`), emitPaletteCss(palette))
  }
}

writeFileSync(join(distDirectory, 'tailwind.css'), emitTailwind())
writeFileSync(join(distDirectory, 'tokens.json'), emitDtcg())
writeFileSync(join(generatedDirectory, 'index.ts'), emitTs())

copyFileSync(join(packageRoot, 'src', 'reset.css'), join(distDirectory, 'reset.css'))

await buildFonts(join(packageRoot, 'fonts'), join(distDirectory, 'fonts'))

console.log('[build] dist/ and src/generated/ written')
