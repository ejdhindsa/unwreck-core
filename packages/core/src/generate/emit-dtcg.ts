import { converter, formatHex } from 'culori'
import { duration } from '../source/motion'
import { radius } from '../source/radius'
import { space } from '../source/space'
import { primitiveColorVars, resolve, semanticNames, THEMES } from './resolve'

interface DtcgColor {
  colorSpace: 'oklch'
  components: [number, number, number]
  hex: string
}

interface DtcgMeasure {
  value: number
  unit: string
}

type DtcgValue = DtcgColor | DtcgMeasure

interface DtcgToken {
  $value: DtcgValue
  $description?: string
}

type DtcgGroup = {
  $type?: string
  [key: string]: DtcgGroup | DtcgToken | string | undefined
}

const toOklch = converter('oklch')

function toDtcgColor(cssColor: string): DtcgColor {
  const color = toOklch(cssColor)
  const hex = formatHex(cssColor)

  if (!color || !hex) {
    throw new Error(`Unparseable color "${cssColor}"`)
  }

  return { colorSpace: 'oklch', components: [color.l, color.c, color.h ?? 0], hex }
}

const toDtcgMeasure =
  (allowedUnits: string[], zeroUnit: string) =>
  (cssValue: string): DtcgMeasure => {
    const [, value, unit] =
      (cssValue === '0' ? `0${zeroUnit}` : cssValue).match(/^([\d.]+)([a-z]+)$/) ?? []

    if (value === undefined || unit === undefined || !allowedUnits.includes(unit)) {
      throw new Error(`Cannot express "${cssValue}" in ${allowedUnits.join(' or ')}`)
    }

    return { value: Number(value), unit }
  }

const toDtcgDimension = toDtcgMeasure(['px', 'rem'], 'px')
const toDtcgDuration = toDtcgMeasure(['ms', 's'], 'ms')

const createTokenGroup = (
  tokenType: string,
  tokenValues: Record<string, string>,
  toDtcgValue: (cssValue: string) => DtcgValue,
): DtcgGroup => {
  const group: DtcgGroup = { $type: tokenType }

  for (const [tokenName, tokenValue] of Object.entries(tokenValues)) {
    group[tokenName] = { $value: toDtcgValue(tokenValue) }
  }

  return group
}

export function emitDtcg(): string {
  const themeColorTokens = THEMES.map((themeName) => {
    const rawVariables = primitiveColorVars(themeName)

    const primitiveTokens = Object.fromEntries(
      Object.entries(rawVariables).map(([cssVariable, cssColor]) => {
        const tokenName = cssVariable.slice(5)
        return [tokenName, cssColor]
      }),
    )

    const semanticTokens = Object.fromEntries(
      semanticNames.map((tokenName) => {
        return [tokenName, resolve(tokenName, themeName)]
      }),
    )

    const themeData = {
      $type: 'color',
      primitive: createTokenGroup('color', primitiveTokens, toDtcgColor),
      semantic: createTokenGroup('color', semanticTokens, toDtcgColor),
    }

    return [themeName, themeData]
  })

  const tokensDocument = {
    $description: '@unwreck/core design tokens (DTCG). Generated — do not edit.',
    color: Object.fromEntries(themeColorTokens),
    dimension: {
      $type: 'dimension',
      space: createTokenGroup('dimension', space, toDtcgDimension),
      radius: createTokenGroup('dimension', radius, toDtcgDimension),
    },
    duration: createTokenGroup('duration', duration, toDtcgDuration),
  }

  return `${JSON.stringify(tokensDocument, null, 2)}\n`
}
