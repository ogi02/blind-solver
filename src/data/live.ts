import { liveQuery } from 'dexie'
import { useSyncExternalStore } from 'react'

/**
 * A hook for data from the database that follows every change, from any tab or device.
 * The query starts with the first component that needs it and then stays, so that
 * coming back to a screen shows it at once. `null` until the first result.
 */
export function createLive<T>(read: () => Promise<T>): () => T | null {
  let value: T | null = null
  let isStarted = false
  const listeners = new Set<() => void>()

  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    if (!isStarted) {
      isStarted = true
      liveQuery(read).subscribe({
        next(result) {
          value = result
          listeners.forEach((notify) => notify())
        },
        error() {
          // Tried again when the next component needs it.
          isStarted = false
        },
      })
    }
    return () => void listeners.delete(listener)
  }
  return () => useSyncExternalStore(subscribe, () => value)
}
