import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { type FontSubset, splitFont } from './subset'

interface FontRole {
  role: 'sans' | 'display' | 'mono'
  family: string
  file: string
  italicFile?: string
  weight: string
  pinnedAxes?: Record<string, number>
  fallback: {
    name: string
    local: string
    sizeAdjust: string
    ascent: string
    descent: string
    lineGap: string
  }
  stack: string[]
}

export const FONT_DEFINITIONS: FontRole[] = [
  {
    role: 'sans',
    family: 'Inter Variable',
    file: 'Inter.woff2',
    italicFile: 'Inter-Italic.woff2',
    weight: '100 900',
    // Browsers set opsz from the font size, which turns large text into Inter Display.
    pinnedAxes: { opsz: 14 },
    fallback: {
      name: 'Inter Fallback',
      local: 'Arial',
      sizeAdjust: '107.12%',
      ascent: '90.44%',
      descent: '22.52%',
      lineGap: '0%',
    },
    stack: ['ui-sans-serif', 'system-ui', 'sans-serif'],
  },
  {
    role: 'display',
    family: 'Bricolage Grotesque Variable',
    file: 'BricolageGrotesque.woff2',
    weight: '200 800',
    pinnedAxes: { wdth: 100 },
    // Its width changes with optical size. These values fit bold headings at 48px.
    fallback: {
      name: 'Bricolage Fallback',
      local: 'Arial',
      sizeAdjust: '106.47%',
      ascent: '87.35%',
      descent: '25.36%',
      lineGap: '0%',
    },
    stack: ['ui-sans-serif', 'system-ui', 'sans-serif'],
  },
  {
    role: 'mono',
    family: 'JetBrains Mono Variable',
    file: 'JetBrainsMono.woff2',
    italicFile: 'JetBrainsMono-Italic.woff2',
    weight: '100 800',
    fallback: {
      name: 'JetBrains Mono Fallback',
      local: 'Courier New',
      sizeAdjust: '100%',
      ascent: '102%',
      descent: '30%',
      lineGap: '0%',
    },
    stack: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
  },
]

const quoteFontName = (fontName: string) => `'${fontName}'`

interface FontFace {
  fileName: string
  style: 'normal' | 'italic'
  subset: FontSubset
}

async function createFontFaces(sourceDir: string, font: FontRole): Promise<FontFace[]> {
  const styles = [
    { file: font.file, style: 'normal' as const },
    ...(font.italicFile ? [{ file: font.italicFile, style: 'italic' as const }] : []),
  ]
  const fontFaces: FontFace[] = []

  for (const { file, style } of styles) {
    const subsets = await splitFont(readFileSync(join(sourceDir, file)), font.pinnedAxes)

    for (const subset of subsets) {
      const fileName = file.replace('.woff2', `-${subset.name}.woff2`)
      fontFaces.push({ fileName, style, subset })
    }
  }

  return fontFaces
}

function generateFontCss(font: FontRole, fontFaces: FontFace[]): string {
  const fontFaceRules = fontFaces.map(
    ({ fileName, style, subset }) => `@font-face {
  font-family: ${quoteFontName(font.family)};
  src: url('./${fileName}') format('woff2');
  font-weight: ${font.weight};
  font-style: ${style};
  font-display: swap;
  unicode-range: ${subset.unicodeRange};
}
`,
  )

  const fontStack = [
    quoteFontName(font.family),
    quoteFontName(font.fallback.name),
    ...font.stack,
  ].join(', ')

  return `${fontFaceRules.join('\n')}
@font-face {
  font-family: ${quoteFontName(font.fallback.name)};
  src: local('${font.fallback.local}');
  size-adjust: ${font.fallback.sizeAdjust};
  ascent-override: ${font.fallback.ascent};
  descent-override: ${font.fallback.descent};
  line-gap-override: ${font.fallback.lineGap};
}

:root {
  --uw-font-${font.role}: ${fontStack};
}
`
}

export async function buildFonts(sourceDir: string, outputDir: string): Promise<void> {
  mkdirSync(outputDir, { recursive: true })

  const fontCssBlocks: string[] = []

  for (const font of FONT_DEFINITIONS) {
    const fontFaces = await createFontFaces(sourceDir, font)
    const css = generateFontCss(font, fontFaces)

    for (const { fileName, subset } of fontFaces) {
      writeFileSync(join(outputDir, fileName), subset.data)
    }
    writeFileSync(join(outputDir, `${font.role}.css`), css)
    fontCssBlocks.push(css)
  }

  writeFileSync(join(outputDir, 'all.css'), fontCssBlocks.join('\n'))

  console.log(`[fonts] ${fontCssBlocks.length} roles emitted`)
}
