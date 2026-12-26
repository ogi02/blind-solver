// Device settings are kept in localStorage, user settings in the synced database.
import { liveQuery } from 'dexie'
import { useSyncExternalStore } from 'react'
import { db, type Database } from '../data/db.ts'
import { keepDefaultMethods } from './firstMethods.ts'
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

/**
 * Changes on their way into the database. That takes a moment, and closing the app right after a tap
 * would lose them, so they are noted here first, which is instant.
 */
const UNSAVED_KEY = 'blind-learner:unsaved-settings'
type Unsaved = Record<string, { data: unknown; at: number; isFirst?: boolean }>

function changeUnsaved(update: (unsaved: Unsaved) => Unsaved) {
  try {
    const next = update(readUnsaved())
    if (Object.keys(next).length) localStorage.setItem(UNSAVED_KEY, JSON.stringify(next))
    else localStorage.removeItem(UNSAVED_KEY)
  } catch {
    // Storage blocked or full: the database write alone has to do.
  }
}
function readUnsaved(): Unsaved {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(UNSAVED_KEY) ?? 'null')
    return typeof stored === 'object' && stored !== null ? (stored as Unsaved) : {}
  } catch {
    return {}
  }
}
/** Removes the changes that are saved now, but not newer ones of the same settings. */
const forgetSaved = (saved: Unsaved) =>
  changeUnsaved((unsaved) => Object.fromEntries(Object.entries(unsaved).filter(([id, { at }]) => at !== saved[id]?.at)))
/** For logging out. */
export const forgetUnsavedSettings = () => changeUnsaved(() => ({}))

type UserStore = Store<UserSettings> & {
  /** For the methods chosen in the first setup, which lose against earlier choices in an account or a backup. */
  setFirst: Store<UserSettings>['set']
  /** `setupDone`: the first setup was finished on this device. */
  start: (setupDone: boolean) => Promise<void>
}

/** One record per setting, so that two devices can change different settings. */
export function createUserStore(db: Database): UserStore {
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
    await db.fill('setting', Object.entries(old).map(([id, data]) => ({ id, data })))
    localStorage.removeItem(OLD_SETTINGS_KEY)
  }

  /** Changes that the app was closed on. */
  async function saveUnsaved() {
    const unsaved = readUnsaved()
    for (const [id, { data, at, isFirst }] of Object.entries(unsaved)) {
      const stored = await db.records.get(['setting', id])
      if (!stored || stored.updatedAt < at) await (isFirst ? db.saveFirst('setting', [{ id, data }]) : db.save('setting', [{ id, data }]))
    }
    forgetSaved(unsaved)
  }

  function write(update: (current: UserSettings) => UserSettings, isFirst: boolean) {
    const previous = current
    current = update(previous)
    const changed = changedEntries(previous, current)
    listeners.forEach((listener) => listener())
    if (!changed.length) return
    const at = Date.now()
    const unsaved: Unsaved = Object.fromEntries(changed.map(([id, data]) => [id, { data, at, ...(isFirst && { isFirst }) }]))
    changeUnsaved((others) => ({ ...others, ...unsaved }))
    pendingWrites++
    const entries = changed.map(([id, data]) => ({ id, data }))
    void (isFirst ? db.saveFirst('setting', entries) : db.save('setting', entries))
      .then(() => forgetSaved(unsaved))
      // Storage blocked or full: the change still applies until the app closes.
      .catch(() => {})
      .then(async () => {
        pendingWrites--
        if (!pendingWrites) show(await read())
      })
      .catch(() => {})
  }

  return {
    get: () => current,
    set: (update) => write(update, false),
    setFirst: (update) => write(update, true),
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    /** Loads the settings, then follows changes from other tabs and devices. */
    async start(setupDone) {
      const done = () => true
      const failed = () => false
      const isMoved = await moveOldSettings().then(done, failed)
      const isSaved = await saveUnsaved().then(done, failed)
      // Only after both: they may bring the methods, also those of a setup that was finished just now.
      if (setupDone && isMoved && isSaved) await keepDefaultMethods(db).catch(() => {})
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
