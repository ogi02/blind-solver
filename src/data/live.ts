import { liveQuery, type Dexie } from 'dexie'
import { useSyncExternalStore } from 'react'
import { db } from './db.ts'

const RETRY_AFTER = 2000

/** The queries that cannot read the database now, for example because the browser blocks it. */
const failing = new Set<symbol>()
const failureListeners = new Set<() => void>()
function setFailing(query: symbol, isFailing: boolean) {
  if (failing.has(query) === isFailing) return
  if (isFailing) failing.add(query)
  else failing.delete(query)
  failureListeners.forEach((notify) => notify())
}
const subscribeToFailures = (listener: () => void) => {
  failureListeners.add(listener)
  return () => void failureListeners.delete(listener)
}
export const useStorageFailed = () => useSyncExternalStore(subscribeToFailures, () => failing.size > 0)

/** For `useSyncExternalStore`. */
export type LiveStore<T> = { subscribe: (listener: () => void) => () => void; get: () => T | null }

/**
 * Data from the database that follows every change, from any tab or device.
 * The query starts with the first component that needs it and then stays, so that
 * coming back to a screen shows it at once. `null` until the first result.
 * `database` is the one that the query reads.
 */
export function createLiveStore<T>(read: () => Promise<T>, database: Dexie = db): LiveStore<T> {
  const query = Symbol()
  let value: T | null = null
  let isStarted = false
  const listeners = new Set<() => void>()

  const start = () => {
    // Live queries say nothing about a database that does not open, so give that error another name.
    const subscription = liveQuery(() =>
      read().catch((cause) => Promise.reject(new Error('Cannot read the database', { cause }))),
    ).subscribe({
      next(result) {
        value = result
        setFailing(query, false)
        listeners.forEach((notify) => notify())
      },
      error() {
        setFailing(query, true)
        setTimeout(() => {
          // It would go on listening, next to the new one.
          subscription.unsubscribe()
          // Dexie does not open again by itself after a failure.
          void database.open().then(start, start)
        }, RETRY_AFTER)
      },
    })
  }
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    if (!isStarted) {
      isStarted = true
      start()
    }
    return () => void listeners.delete(listener)
  }
  return { subscribe, get: () => value }
}

/** The same as a hook. */
export function createLive<T>(read: () => Promise<T>, database?: Dexie): () => T | null {
  const { subscribe, get } = createLiveStore(read, database)
  return () => useSyncExternalStore(subscribe, get)
}
