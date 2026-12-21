// Device settings are kept in localStorage, user settings in the synced database.
import { liveQuery } from 'dexie'
import { useSyncExternalStore } from 'react'
import { db, type Database } from '../data/db.ts'
import { parseDeviceSettings, parseUserSettings, type DeviceSettings, type UserSettings } from './schema.ts'

export type Store<T> = {
  get: () => T
  set: (update: (current: T) => T) => void
  subscribe: (listener: () => void) => () => void
}

const changedEntries = <T extends object>(before: T, after: T) =>
  Object.entries(after).filter(([name, value]) => JSON.stringify(value) !== JSON.stringify(before[name as keyof T]))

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
      const changed = changedEntries(previous, current)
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

/** Where user settings were kept before they had a database. */
const OLD_SETTINGS_KEY = 'blind-learner:settings'

/** One record per setting, so that two devices can change different settings. */
export function createUserStore(db: Database): Store<UserSettings> & { start: () => Promise<void> } {
  let current = parseUserSettings(null)
  let pendingWrites = 0
  const listeners = new Set<() => void>()

  const read = async () =>
    parseUserSettings(Object.fromEntries((await db.list('setting')).map(({ id, data }) => [id, data])))
  const show = (settings: UserSettings) => {
    // While something is being written, what is stored is older than what is shown.
    if (pendingWrites || !changedEntries(current, settings).length) return
    current = settings
    listeners.forEach((listener) => listener())
  }

  async function moveOldSettings() {
    const old: unknown = JSON.parse(localStorage.getItem(OLD_SETTINGS_KEY) ?? 'null')
    if (typeof old !== 'object' || old === null) return
    const stored = new Set((await db.list('setting')).map(({ id }) => id))
    const missing = Object.entries(old).filter(([id]) => !stored.has(id))
    await db.save('setting', missing.map(([id, data]) => ({ id, data })))
    localStorage.removeItem(OLD_SETTINGS_KEY)
  }

  return {
    get: () => current,
    set(update) {
      const previous = current
      current = update(previous)
      const changed = changedEntries(previous, current)
      listeners.forEach((listener) => listener())
      if (!changed.length) return
      pendingWrites++
      void db
        .save('setting', changed.map(([id, data]) => ({ id, data })))
        // Storage blocked or full: the change still applies until the app closes.
        .catch(() => {})
        .then(async () => {
          pendingWrites--
          if (!pendingWrites) show(await read())
        })
        .catch(() => {})
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    /** Loads the settings, then follows changes from other tabs and devices. */
    async start() {
      await moveOldSettings().catch(() => {})
      show(await read())
      liveQuery(read).subscribe({ next: show, error: () => {} })
    },
  }
}

export const userStore = createUserStore(db)

function useStore<T>(store: Store<T>) {
  return [useSyncExternalStore(store.subscribe, store.get), store.set] as const
}

export const useDeviceSettings = () => useStore(deviceStore)
export const useUserSettings = () => useStore(userStore)
