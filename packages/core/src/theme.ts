export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'
export { themeInitScript } from './theme-init'

const LOCAL_STORAGE_KEY = 'uw-theme'

// Set only when storage rejects a write, so the choice still holds until the page reloads.
let unsavedPreference: ThemePreference | null = null

const themeListeners = new Set<(theme: ResolvedTheme) => void>()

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

  // The storage event only fires in other tabs, so listeners in this tab need a direct call.
  // They may subscribe, unsubscribe or set the theme again, so copy the list and resolve each time.
  for (const notify of [...themeListeners]) {
    if (themeListeners.has(notify)) {
      notify(resolve())
    }
  }
}

function apply(theme: ResolvedTheme): void {
  const root = document.documentElement

  root.classList.add('uw-theme-switching')
  root.dataset.theme = theme

  // Double rAF ensures the theme dataset update paints before transition re-enables
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      root.classList.remove('uw-theme-switching')
    })
  })
}

export function subscribe(onThemeChange: (theme: ResolvedTheme) => void): () => void {
  const sync = () => {
    const currentTheme = resolve()
    apply(currentTheme)
    onThemeChange(currentTheme)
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
  }

  const systemThemeQuery = getSystemThemeQuery()
  // A fresh function per subscription keeps two subscriptions of the same callback independent.
  const notify = (theme: ResolvedTheme) => onThemeChange(theme)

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
