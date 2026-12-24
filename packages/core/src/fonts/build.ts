import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { create, type Font } from 'fontkit'
import subsetFont from 'subset-font'

interface FontRole {
  role: 'sans' | 'display' | 'mono'
  family: string
  file: string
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

// Copyright, license and license URL: the OFL requires them to stay with the font.
const LICENSE_NAME_IDS = [0, 13, 14]

const quoteFontName = (fontName: string) => `'${fontName}'`

function generateFontFaceCss(fontConfig: FontRole): string {
  const fontStack = [
    quoteFontName(fontConfig.family),
    quoteFontName(fontConfig.fallback.name),
    ...fontConfig.stack,
  ].join(', ')

  return `@font-face {
  font-family: ${quoteFontName(fontConfig.family)};
  src: url('./${fontConfig.file}') format('woff2');
  font-weight: ${fontConfig.weight};
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: ${quoteFontName(fontConfig.fallback.name)};
  src: local('${fontConfig.fallback.local}');
  size-adjust: ${fontConfig.fallback.sizeAdjust};
  ascent-override: ${fontConfig.fallback.ascent};
  descent-override: ${fontConfig.fallback.descent};
  line-gap-override: ${fontConfig.fallback.lineGap};
}

:root {
  --uw-font-${fontConfig.role}: ${fontStack};
}
`
}

function pinAxes(font: Buffer, pinnedAxes: Record<string, number>): Promise<Buffer> {
  const everyCharacter = String.fromCodePoint(...(create(font) as Font).characterSet)

  return subsetFont(font, everyCharacter, {
    targetFormat: 'woff2',
    variationAxes: pinnedAxes,
    preserveNameIds: LICENSE_NAME_IDS,
  })
}

export async function buildFonts(sourceDir: string, outputDir: string): Promise<void> {
  mkdirSync(outputDir, { recursive: true })

  const fontCssBlocks: string[] = []

  for (const font of FONT_DEFINITIONS) {
    const source = readFileSync(join(sourceDir, font.file))
    const output = font.pinnedAxes ? await pinAxes(source, font.pinnedAxes) : source
    const css = generateFontFaceCss(font)

    writeFileSync(join(outputDir, font.file), output)
    writeFileSync(join(outputDir, `${font.role}.css`), css)
    fontCssBlocks.push(css)
  }

  writeFileSync(join(outputDir, 'all.css'), fontCssBlocks.join('\n'))

  console.log(`[fonts] ${fontCssBlocks.length} roles emitted`)
}
