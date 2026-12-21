// Settings kept in localStorage. Components use the hooks only, so #4 can move the user
// settings into the synced database without touching them.
import { useSyncExternalStore } from 'react'
import { parseDeviceSettings, parseUserSettings, type DeviceSettings, type UserSettings } from './schema.ts'

export type Store<T> = {
  get: () => T
  set: (update: (current: T) => T) => void
  subscribe: (listener: () => void) => () => void
}

export function createLocalStore<T>(key: string, parse: (stored: unknown) => T): Store<T> {
  const read = () => {
    try {
      return parse(JSON.parse(localStorage.getItem(key) ?? 'null'))
    } catch {
      // Storage blocked, or not JSON.
      return parse(null)
    }
  }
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
      current = update(current)
      try {
        localStorage.setItem(key, JSON.stringify(current))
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
