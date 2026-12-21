// Settings kept in localStorage. Components use the hooks only, so #4 can move the user
// settings into the synced database without touching them.
import { useSyncExternalStore } from 'react'
import { parseDeviceSettings, parseUserSettings, type DeviceSettings, type UserSettings } from './schema.ts'

export type Store<T> = {
  get: () => T
  set: (update: (current: T) => T) => void
  subscribe: (listener: () => void) => () => void
}

export function createLocalStore<T extends object>(key: string, parse: (stored: unknown) => T): Store<T> {
  const readRaw = (): unknown => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? 'null')
    } catch {
      // Storage blocked, or not JSON.
      return null
    }
  }
  const read = () => parse(readRaw())
  let current = read()
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())

  // Another tab changed it.
  window.addEventListener('storage', (event) => {
    if (event.key !== key && event.key !== null) return
    current = read()
    notify()
  })

  return {
    get: () => current,
    set(update) {
      const previous = current
      current = update(previous)
      // Writes only what changed: a newer version of the app, open in another tab or rolled back,
      // may have stored values that this one does not know.
      const changed = Object.entries(current).filter(
        ([name, value]) => JSON.stringify(value) !== JSON.stringify(previous[name as keyof T]),
      )
      const raw = readRaw()
      const kept = typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
      try {
        localStorage.setItem(key, JSON.stringify({ ...kept, ...Object.fromEntries(changed) }))
      } catch {
        // Storage blocked or full: the change still applies until the app closes.
      }
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** The inline script in index.html reads the theme from this key too. */
export const deviceStore = createLocalStore<DeviceSettings>('blind-learner:device', parseDeviceSettings)
export const userStore = createLocalStore<UserSettings>('blind-learner:settings', parseUserSettings)

function useStore<T>(store: Store<T>) {
  return [useSyncExternalStore(store.subscribe, store.get), store.set] as const
}

export const useDeviceSettings = () => useStore(deviceStore)
export const useUserSettings = () => useStore(userStore)
