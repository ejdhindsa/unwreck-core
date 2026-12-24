import { DEFAULT_PALETTE, type PaletteName } from '../source/palette-names'
import { paletteFonts } from '../source/typography'
import { primitiveColorVars, semanticVars, shadowVars, staticVars, type Theme } from './resolve'

const VALID_CSS_VARIABLE_PATTERN = /^--uw-[a-z0-9-]+$/

const formatDeclarations = (cssVariables: Record<string, string>): string => {
  return Object.entries(cssVariables)
    .map(([variableName, value]) => {
      if (!VALID_CSS_VARIABLE_PATTERN.test(variableName)) {
        throw new Error(`Invalid custom property name: ${variableName}`)
      }
      return `  ${variableName}: ${value};`
    })
    .join('\n')
}

const createSectionHeader = (label: string) => `\n  /* ${label} */`

interface ThemeBlockOptions {
  palette?: PaletteName
  extraVars?: Record<string, string>
}

function generateThemeBlock(
  cssSelector: string,
  theme: Theme,
  { palette = DEFAULT_PALETTE, extraVars = {} }: ThemeBlockOptions = {},
): string {
  const stylesheetParts = [
    `${cssSelector} {`,
    `  color-scheme: ${theme};`,
    createSectionHeader('Primitives'),
    formatDeclarations(primitiveColorVars(theme, palette)),
    formatDeclarations(shadowVars(theme, palette)),
  ]

  if (Object.keys(extraVars).length > 0) {
    stylesheetParts.push(formatDeclarations(extraVars))
  }

  stylesheetParts.push(
    createSectionHeader('Semantic'),
    formatDeclarations(semanticVars(theme, palette)),
    '}',
  )

  return stylesheetParts.join('\n')
}

export function emitCss(): string {
  const reducedMotionOverrides = Object.keys(staticVars())
    .filter((tokenName) => tokenName.startsWith('--uw-duration-'))
    .map((tokenName) => `    ${tokenName}: 0ms;`)
    .join('\n')

  return `/* @unwreck/core */

${generateThemeBlock(':root,\n[data-theme="light"]', 'light', { extraVars: staticVars() })}

${generateThemeBlock('[data-theme="dark"]', 'dark')}

.uw-theme-switching,
.uw-theme-switching * {
  transition: none !important;
}

@media (prefers-reduced-motion: reduce) {
  :root {
${reducedMotionOverrides}
  }
}
`
}

export function emitPaletteCss(palette: PaletteName): string {
  const attribute = `[data-palette="${palette}"]`
  const fontStack = paletteFonts[palette]
  const fontVars: Record<string, string> = fontStack
    ? { '--uw-font-sans': fontStack, '--uw-font-display': fontStack }
    : {}

  // The repeated attribute raises specificity above tokens.css and fonts.css, so import order is free.
  const lightSelector = `${attribute}[data-palette],\n${attribute} [data-theme="light"]`
  const darkSelector = `${attribute}[data-theme="dark"],\n${attribute} [data-theme="dark"]`

  return `/* @unwreck/core palette: ${palette} */

${generateThemeBlock(lightSelector, 'light', { palette, extraVars: fontVars })}

${generateThemeBlock(darkSelector, 'dark', { palette })}
`
}
