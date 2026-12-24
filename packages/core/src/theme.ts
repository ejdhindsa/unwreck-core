import { DEFAULT_PALETTE, type PaletteName, paletteNames } from './source/palette-names'

export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'
export { type PaletteName, paletteList as palettes } from './source/palette-names'
export { themeInitScript } from './theme-init'

const LOCAL_STORAGE_KEY = 'uw-theme'
const PALETTE_STORAGE_KEY = 'uw-palette'

// Set only when storage rejects a write, so the choice still holds until the page reloads.
let unsavedPreference: ThemePreference | null = null
let unsavedPalette: PaletteName | null = null

type ThemeListener = (theme: ResolvedTheme, palette: PaletteName) => void

const themeListeners = new Set<ThemeListener>()

const isServer = () => typeof window === 'undefined'

const getSystemThemeQuery = () => {
  return window.matchMedia('(prefers-color-scheme: dark)')
}

export function getPreference(): ThemePreference {
  if (isServer()) {
    return 'system'
  }

  if (unsavedPreference) {
    return unsavedPreference
  }

  try {
    const storedValue = localStorage.getItem(LOCAL_STORAGE_KEY)
    return storedValue === 'light' || storedValue === 'dark' ? storedValue : 'system'
  } catch {
    return 'system'
  }
}

export function resolve(preference: ThemePreference = getPreference()): ResolvedTheme {
  if (preference === 'system') {
    if (isServer()) {
      return 'light'
    }

    const isSystemDark = getSystemThemeQuery().matches
    return isSystemDark ? 'dark' : 'light'
  }

  return preference
}

export function setTheme(preference: ThemePreference): void {
  try {
    if (preference === 'system') {
      localStorage.removeItem(LOCAL_STORAGE_KEY)
    } else {
      localStorage.setItem(LOCAL_STORAGE_KEY, preference)
    }
    unsavedPreference = null
  } catch {
    unsavedPreference = preference
  }

  apply(resolve(preference))
  notifyListeners()
}

export function getPalette(): PaletteName {
  if (isServer()) {
    return DEFAULT_PALETTE
  }

  if (unsavedPalette) {
    return unsavedPalette
  }

  let storedPalette: string | null = null
  try {
    storedPalette = localStorage.getItem(PALETTE_STORAGE_KEY)
  } catch {}

  const markupPalette = document.documentElement.dataset.palette
  return (
    paletteNames.find((name) => name === storedPalette) ??
    paletteNames.find((name) => name === markupPalette) ??
    DEFAULT_PALETTE
  )
}

export function setPalette(palette: PaletteName): void {
  try {
    localStorage.setItem(PALETTE_STORAGE_KEY, palette)
    unsavedPalette = null
  } catch {
    unsavedPalette = palette
  }

  applyPalette(palette)
  notifyListeners()
}

function notifyListeners(): void {
  // The storage event only fires in other tabs, so listeners in this tab need a direct call.
  // They may subscribe, unsubscribe or set the theme again, so copy the list and resolve each time.
  for (const notify of [...themeListeners]) {
    if (themeListeners.has(notify)) {
      notify(resolve(), getPalette())
    }
  }
}

function apply(theme: ResolvedTheme): void {
  pauseTransitions()
  document.documentElement.dataset.theme = theme
}

function applyPalette(palette: PaletteName): void {
  pauseTransitions()
  document.documentElement.dataset.palette = palette
}

function pauseTransitions(): void {
  const root = document.documentElement

  root.classList.add('uw-theme-switching')

  // Double rAF ensures the dataset update paints before transition re-enables
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      root.classList.remove('uw-theme-switching')
    })
  })
}

export function subscribe(onThemeChange: ThemeListener): () => void {
  const sync = () => {
    const currentTheme = resolve()
    apply(currentTheme)
    onThemeChange(currentTheme, getPalette())
  }

  const onSystemThemeChange = () => {
    if (getPreference() === 'system') {
      sync()
    }
  }

  const onStorageChange = (event: StorageEvent) => {
    // event.key is null when localStorage.clear() is invoked in another window/tab
    if (event.key === LOCAL_STORAGE_KEY || event.key === null) {
      unsavedPreference = null
      sync()
    }

    if (event.key === PALETTE_STORAGE_KEY) {
      unsavedPalette = null
      applyPalette(getPalette())
      onThemeChange(resolve(), getPalette())
    }
  }

  const systemThemeQuery = getSystemThemeQuery()
  // A fresh function per subscription keeps two subscriptions of the same callback independent.
  const notify: ThemeListener = (theme, palette) => onThemeChange(theme, palette)

  themeListeners.add(notify)
  systemThemeQuery.addEventListener('change', onSystemThemeChange)
  window.addEventListener('storage', onStorageChange)

  return () => {
    themeListeners.delete(notify)
    systemThemeQuery.removeEventListener('change', onSystemThemeChange)
    window.removeEventListener('storage', onStorageChange)
  }
}

export function readToken(tokenName: string, element: Element = document.documentElement): string {
  const styles = getComputedStyle(element)
  return styles.getPropertyValue(`--uw-${tokenName}`).trim()
}
