import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type ThemeModule = typeof import('../src/theme')

const createStorage = () => {
  const entries = new Map<string, string>()

  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => void entries.set(key, value),
    removeItem: (key: string) => void entries.delete(key),
  }
}

const blockedStorage = () => {
  const deny = () => {
    throw new DOMException('Access is denied', 'SecurityError')
  }

  return { getItem: deny, setItem: deny, removeItem: deny }
}

const stubBrowser = (storage: ReturnType<typeof createStorage>) => {
  const systemThemeQuery = Object.assign(new EventTarget(), { matches: false })
  const root = { classList: { add: vi.fn(), remove: vi.fn() }, dataset: {} as DOMStringMap }
  const browserWindow = Object.assign(new EventTarget(), { matchMedia: () => systemThemeQuery })

  vi.stubGlobal('window', browserWindow)
  vi.stubGlobal('document', { documentElement: root })
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('requestAnimationFrame', vi.fn())

  return { browserWindow, root, systemThemeQuery }
}

let theme: ThemeModule

beforeEach(async () => {
  vi.resetModules()
  theme = await import('../src/theme')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('with working storage', () => {
  it('stores, applies and clears the preference', () => {
    const { root } = stubBrowser(createStorage())

    theme.setTheme('dark')
    expect(theme.getPreference()).toBe('dark')
    expect(root.dataset.theme).toBe('dark')

    theme.setTheme('system')
    expect(theme.getPreference()).toBe('system')
    expect(root.dataset.theme).toBe('light')
  })
})

describe('with blocked storage', () => {
  it('falls back to the system preference', () => {
    stubBrowser(blockedStorage())

    expect(theme.getPreference()).toBe('system')
  })

  it('still applies the theme and remembers it for the page', () => {
    const { root } = stubBrowser(blockedStorage())

    theme.setTheme('dark')

    expect(root.dataset.theme).toBe('dark')
    expect(theme.getPreference()).toBe('dark')
  })

  it('keeps an explicit choice when only writes fail', () => {
    const storage = createStorage()
    storage.setItem('uw-theme', 'light')
    stubBrowser({ ...storage, setItem: blockedStorage().setItem })

    theme.setTheme('dark')

    expect(theme.getPreference()).toBe('dark')
  })
})

describe('when storage starts working again', () => {
  const stubFlakyStorage = () => {
    const storage = createStorage()
    const flakyStorage: typeof storage = { ...storage, setItem: blockedStorage().setItem }
    return { storage, flakyStorage, ...stubBrowser(flakyStorage) }
  }

  it('drops the remembered choice after a successful write', () => {
    const { storage, flakyStorage } = stubFlakyStorage()
    theme.setTheme('dark')

    flakyStorage.setItem = storage.setItem
    theme.setTheme('light')

    expect(theme.getPreference()).toBe('light')
  })

  it.each(['uw-theme', null])('drops it when another tab changes storage (key %s)', (key) => {
    const { storage, browserWindow } = stubFlakyStorage()
    theme.subscribe(vi.fn())
    theme.setTheme('dark')

    storage.setItem('uw-theme', 'light')
    browserWindow.dispatchEvent(Object.assign(new Event('storage'), { key }))

    expect(theme.getPreference()).toBe('light')
  })
})

describe('without a DOM', () => {
  it('reports the default preference and theme', () => {
    expect(theme.getPreference()).toBe('system')
    expect(theme.resolve()).toBe('light')
  })
})

describe('subscribe', () => {
  it('reports changes made in the same tab until unsubscribed', () => {
    stubBrowser(createStorage())
    const onThemeChange = vi.fn()

    const unsubscribe = theme.subscribe(onThemeChange)
    theme.setTheme('dark')
    expect(onThemeChange.mock.calls).toEqual([['dark', 'unmown']])

    unsubscribe()
    theme.setTheme('light')
    expect(onThemeChange).toHaveBeenCalledTimes(1)
  })

  it('keeps two subscriptions of one callback independent', () => {
    stubBrowser(createStorage())
    const onThemeChange = vi.fn()

    const unsubscribeFirst = theme.subscribe(onThemeChange)
    theme.subscribe(onThemeChange)
    unsubscribeFirst()
    theme.setTheme('dark')

    expect(onThemeChange).toHaveBeenCalledTimes(1)
  })

  it('reports changes from other tabs and from the system', () => {
    const storage = createStorage()
    const { browserWindow, systemThemeQuery } = stubBrowser(storage)
    const onThemeChange = vi.fn()
    theme.subscribe(onThemeChange)

    systemThemeQuery.matches = true
    systemThemeQuery.dispatchEvent(new Event('change'))
    storage.setItem('uw-theme', 'light')
    browserWindow.dispatchEvent(Object.assign(new Event('storage'), { key: 'uw-theme' }))

    expect(onThemeChange.mock.calls).toEqual([
      ['dark', 'unmown'],
      ['light', 'unmown'],
    ])
  })

  it('leaves every subscriber on the final theme when one of them changes it', () => {
    stubBrowser(createStorage())
    const onThemeChange = vi.fn()

    theme.subscribe((activeTheme) => {
      if (activeTheme === 'dark') theme.setTheme('light')
    })
    theme.subscribe(onThemeChange)
    theme.setTheme('dark')

    expect(onThemeChange).toHaveBeenLastCalledWith('light', 'unmown')
  })

  it('does not call subscribers added or removed during a change', () => {
    stubBrowser(createStorage())
    const lateSubscriber = vi.fn()
    const removedSubscriber = vi.fn()

    theme.subscribe(() => {
      unsubscribeRemoved()
      theme.subscribe(lateSubscriber)
    })
    const unsubscribeRemoved = theme.subscribe(removedSubscriber)
    theme.setTheme('dark')

    expect(lateSubscriber).not.toHaveBeenCalled()
    expect(removedSubscriber).not.toHaveBeenCalled()
  })
})

describe('palettes', () => {
  it('stores and applies the palette without changing the theme', () => {
    const { root } = stubBrowser(createStorage())
    theme.setTheme('dark')

    theme.setPalette('unlit')

    expect(theme.getPalette()).toBe('unlit')
    expect(root.dataset).toEqual({ theme: 'dark', palette: 'unlit' })
  })

  it('prefers the stored palette over the one in the markup', () => {
    const storage = createStorage()
    const { root } = stubBrowser(storage)

    expect(theme.getPalette()).toBe('unmown')
    root.dataset.palette = 'unburnt'
    expect(theme.getPalette()).toBe('unburnt')
    storage.setItem('uw-palette', 'unlit')
    expect(theme.getPalette()).toBe('unlit')
  })

  it('remembers the palette for the page when storage is blocked', () => {
    const { root } = stubBrowser(blockedStorage())

    theme.setPalette('unburnt')

    expect(theme.getPalette()).toBe('unburnt')
    expect(root.dataset.palette).toBe('unburnt')
  })

  it('leaves a palette attribute that the app manages itself alone', () => {
    const { browserWindow, root } = stubBrowser(createStorage())
    root.dataset.palette = 'custom'
    theme.subscribe(vi.fn())

    theme.setTheme('dark')
    browserWindow.dispatchEvent(Object.assign(new Event('storage'), { key: null }))

    expect(root.dataset.palette).toBe('custom')
  })

  it('reports palette changes from this tab and from other tabs', () => {
    const storage = createStorage()
    const { browserWindow, root } = stubBrowser(storage)
    const onThemeChange = vi.fn()
    theme.subscribe(onThemeChange)

    theme.setPalette('unlit')
    storage.setItem('uw-palette', 'unburnt')
    browserWindow.dispatchEvent(Object.assign(new Event('storage'), { key: 'uw-palette' }))

    expect(onThemeChange.mock.calls).toEqual([
      ['light', 'unlit'],
      ['light', 'unburnt'],
    ])
    expect(root.dataset.palette).toBe('unburnt')
  })

  it('returns the default when storage is blocked and nothing is set', () => {
    stubBrowser(blockedStorage())

    expect(theme.getPalette()).toBe('unmown')
  })

  it('ignores unknown names in storage and markup', () => {
    const storage = createStorage()
    const { root } = stubBrowser(storage)
    storage.setItem('uw-palette', 'custom')
    root.dataset.palette = 'custom'

    expect(theme.getPalette()).toBe('unmown')
  })

  it('drops the remembered palette once storage works again', () => {
    const storage = createStorage()
    const flakyStorage: typeof storage = { ...storage, setItem: blockedStorage().setItem }
    const { browserWindow } = stubBrowser(flakyStorage)
    theme.subscribe(vi.fn())

    theme.setPalette('unlit')
    storage.setItem('uw-palette', 'unburnt')
    browserWindow.dispatchEvent(Object.assign(new Event('storage'), { key: 'uw-palette' }))
    expect(theme.getPalette()).toBe('unburnt')

    theme.setPalette('unlit')
    flakyStorage.setItem = storage.setItem
    theme.setPalette('unburnt')
    expect(theme.getPalette()).toBe('unburnt')
  })

  it('passes the active palette when the system theme changes', () => {
    const { systemThemeQuery } = stubBrowser(createStorage())
    theme.setPalette('unlit')
    const onThemeChange = vi.fn()
    theme.subscribe(onThemeChange)

    systemThemeQuery.matches = true
    systemThemeQuery.dispatchEvent(new Event('change'))

    expect(onThemeChange.mock.calls).toEqual([['dark', 'unlit']])
  })

  it('pauses transitions while the palette changes', () => {
    const { root } = stubBrowser(createStorage())

    theme.setPalette('unlit')

    expect(root.classList.add).toHaveBeenCalledWith('uw-theme-switching')
  })

  it('returns the default without a DOM', () => {
    expect(theme.getPalette()).toBe('unmown')
  })
})
