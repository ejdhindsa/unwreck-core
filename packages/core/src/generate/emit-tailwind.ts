import { breakpoint, z } from '../source/layout'
import { duration, easing } from '../source/motion'
import { radius } from '../source/radius'
import { fontSize, fontWeight, letterSpacing, lineHeight } from '../source/typography'
import { accentSuffixes, baseSemanticNames, patternScales } from './resolve'

const TOKEN_ALIASES: Record<string, string> = {
  'fg-default': 'fg',
  'fg-link': 'link',
  'fg-link-hover': 'link-hover',
  'border-default': 'border',
  'focus-ring': 'ring',
  'bg-canvas': 'canvas',
}

function toTailwindColor(tokenName: string): string {
  const mappedAlias = TOKEN_ALIASES[tokenName]

  if (mappedAlias) {
    return mappedAlias
  }

  if (tokenName.startsWith('bg-')) {
    return tokenName.slice(3)
  }

  return tokenName
}

function toTailwindAccent(scaleName: string, suffix: string): string {
  if (suffix === 'solid') {
    return scaleName
  }

  if (suffix === 'solid-hover') {
    return `${scaleName}-hover`
  }

  if (suffix === 'on-solid') {
    return `on-${scaleName}`
  }

  return `${scaleName}-${suffix}`
}

const createCssVariableLine = (propertyName: string, propertyValue: string) => {
  return `  ${propertyName}: ${propertyValue};`
}

const mapTokens = (
  tailwindNamespace: string,
  tokenPrefix: string,
  tokens: Record<string, string>,
) => {
  return Object.keys(tokens).map((key) => {
    return createCssVariableLine(`--${tailwindNamespace}-${key}`, `var(--uw-${tokenPrefix}-${key})`)
  })
}

export function emitTailwind(): string {
  const semanticColors = baseSemanticNames.map((tokenName) => {
    const tailwindName = toTailwindColor(tokenName)
    return createCssVariableLine(`--color-${tailwindName}`, `var(--uw-${tokenName})`)
  })

  const accentColors = patternScales.flatMap((scaleName) => {
    return accentSuffixes.map((suffix) => {
      const tailwindName = toTailwindAccent(scaleName, suffix)
      return createCssVariableLine(`--color-${tailwindName}`, `var(--uw-${scaleName}-${suffix})`)
    })
  })

  const colorTokens = [...semanticColors, ...accentColors].join('\n')

  const staticTokens = [
    createCssVariableLine('--spacing', '0.25rem'),
    '',
    ...mapTokens('radius', 'radius', radius),
    '',
    ...['sm', 'md', 'lg'].map((shadowSize) => {
      return createCssVariableLine(`--shadow-${shadowSize}`, `var(--uw-shadow-${shadowSize})`)
    }),
    '',
    ...mapTokens('ease', 'easing', easing),
    '',
    ...mapTokens('transition-duration', 'duration', duration),
    '',
    ...mapTokens('z-index', 'z', z),
    '',
    // Media queries cannot read custom properties, so breakpoints must be literal values.
    ...Object.entries(breakpoint).map(([breakpointKey, breakpointValue]) => {
      return createCssVariableLine(`--breakpoint-${breakpointKey}`, breakpointValue)
    }),
    '',
    ...mapTokens('text', 'font-size', fontSize),
    '',
    ...mapTokens('font-weight', 'font-weight', fontWeight),
    '',
    ...mapTokens('leading', 'line-height', lineHeight),
    '',
    ...mapTokens('tracking', 'letter-spacing', letterSpacing),
    '',
    createCssVariableLine(
      '--font-sans',
      'var(--uw-font-sans, ui-sans-serif, system-ui, sans-serif)',
    ),
    createCssVariableLine(
      '--font-display',
      'var(--uw-font-display, var(--uw-font-sans, ui-sans-serif, system-ui, sans-serif))',
    ),
    createCssVariableLine(
      '--font-mono',
      'var(--uw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)',
    ),
  ].join('\n')

  return `@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

@theme inline {
${colorTokens}

${staticTokens}
}
`
}
