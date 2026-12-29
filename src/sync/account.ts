// Login, logout, and when to sync. The state shown to the user is in `state`.
import { liveQuery } from 'dexie'
import { useSyncExternalStore } from 'react'
import { db, type Database } from '../data/db.ts'
import type { Backend, User } from './backend.ts'
import { claimDevice, OwnerChangedError, releaseDevice, sync } from './engine.ts'
import { AUTH_KEY, errorCode } from './errors.ts'
import { findOtherData, UnansweredError } from './otherData.ts'
import { writePending } from './pendingLogin.ts'

export type SyncStatus = 'syncing' | 'synced' | 'offline' | 'unavailable' | 'expired' | 'failed'

export type AccountState = {
  /** `null` without an account. Known offline too, because the device remembers it. */
  email: string | null
  status: SyncStatus
  lastSync: number | null
  /** Changes that are not in the account yet. */
  unsent: number
  /** False until the device has been asked whether there is an account; `email` is `null` meanwhile. */
  isKnown: boolean
}

const EDIT_DELAY_MS = 2_000
const FIRST_RETRY_MS = 5_000
const LAST_RETRY_MS = 5 * 60_000
/** Switching between apps should not cause a sync every time. */
const FOCUS_PAUSE_MS = 15_000

/** One sync at a time across all tabs. Without the lock two would still be correct, only wasteful. */
const withLock = <T>(work: () => Promise<T>): Promise<T> =>
  navigator.locks ? (navigator.locks.request('blind-learner:sync', work) as Promise<T>) : work()

export function createAccount(db: Database, load: () => Promise<Backend>) {
  let state: AccountState = { email: null, status: 'syncing', lastSync: null, unsent: 0, isKnown: false }
  let owner: string | null = null
  let running: Promise<void> | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let failures = 0
  let lastRun = 0
  const listeners = new Set<() => void>()
  let setReady!: () => void
  const ready = new Promise<void>((resolve) => (setReady = resolve))

  const update = (changes: Partial<AccountState>) => {
    state = { ...state, ...changes }
    listeners.forEach((listener) => listener())
  }

  const readOwner = async () =>
    (await db.getMeta('loggedOut')) ? null : ((await db.getMeta<string>('owner')) ?? null)
  const countUnsent = () => db.records.where('dirty').equals(1).count()

  const runIn = (delay: number) => {
    clearTimeout(timer)
    timer = setTimeout(() => void run(), delay)
  }

  async function exchange() {
    clearTimeout(timer)
    lastRun = Date.now()
    const userId = await readOwner()
    if (!userId) return
    // An expired login stays expired until the check below says otherwise: the login page is open for it.
    if (state.status !== 'expired') update({ status: 'syncing' })
    try {
      const backend = await load()
      const user = await backend.session()
      if (user?.id !== userId) {
        update({ status: 'expired' })
        return
      }
      update({ status: 'syncing' })
      await withLock(() => sync(db, backend.remote(userId), userId))
      failures = 0
      // Read here too: the liveQuery may not see the last write of the sync (#73).
      const lastSync = (await db.getMeta<number>('lastSync')) ?? null
      const unsent = await countUnsent()
      update({ status: 'synced', lastSync, unsent })
      // Edited during the upload.
      if (unsent) runIn(EDIT_DELAY_MS)
    } catch (error) {
      if (error instanceof OwnerChangedError) {
        // Someone else logged in, perhaps in another tab: start again for them.
        if (await readOwner()) runIn(0)
        return
      }
      console.error('Sync failed:', error)
      const code = navigator.onLine ? errorCode(error) : 'offline'
      if (state.status !== 'expired') update({ status: code === 'offline' || code === 'unavailable' || code === 'expired' ? code : 'failed' })
      if (code !== 'expired') runIn(Math.min(FIRST_RETRY_MS * 2 ** failures++, LAST_RETRY_MS))
    }
  }

  /** Syncs now, or joins the sync that is running. Never rejects: see `state`. */
  function run(): Promise<void> {
    running ??= exchange()
      .catch((error: unknown) => {
        console.error('Sync failed:', error)
        update({ status: 'failed' })
      })
      .finally(async () => {
        running = null
        // An edit just before the end saw this sync still running, and waits for the next one.
        if (!owner || state.status !== 'synced') return
        const unsent = await countUnsent()
        update({ unsent })
        if (unsent) runIn(EDIT_DELAY_MS)
      })
    return running
  }

  async function enter(user: User, isFirstStart: boolean, answer?: string) {
    // A sync of the previous owner must not continue with the new one.
    await running
    try {
      await claimDevice(db, user.id, user.email, isFirstStart, answer)
    } catch (error) {
      if (error instanceof UnansweredError) await leaveService()
      throw error
    }
    // The code and the answer are used now, also if the first sync does not get through.
    writePending(null)
    owner = user.id
    update({ status: 'syncing' })
    failures = 0
    // One that started just before the change may have stopped early.
    await running
    await run()
  }

  /** `forget` changes the device first, so that nothing syncs any more, whatever the network does. */
  async function leaveOnDevice(forget: () => Promise<unknown>) {
    await forget()
    owner = null
    update({ email: null })
  }
  async function leaveService() {
    try {
      await (await load()).signOut()
    } catch {
      // The client could not be loaded: forget the login without it.
      localStorage.removeItem(AUTH_KEY)
    }
  }

  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    run,
    /** Resolves when `state` knows whether there is an account. */
    ready,

    /** Follows the database, the network and the app being opened. Returns a cleanup function. */
    start() {
      const watch = liveQuery(async () => ({
        owner: await readOwner(),
        email: (await db.getMeta<string>('email')) ?? '',
        lastSync: (await db.getMeta<number>('lastSync')) ?? null,
        unsent: await countUnsent(),
      })).subscribe({
        next(found) {
          const isNew = found.owner !== owner
          owner = found.owner
          update({ email: owner ? found.email : null, lastSync: found.lastSync, unsent: found.unsent, isKnown: true })
          setReady()
          if (!owner) clearTimeout(timer)
          else if (isNew) void run()
          else if (found.unsent && !running && !failures && state.status !== 'expired') runIn(EDIT_DELAY_MS)
        },
        // Without a database there is nothing to sync.
        error: () => {
          update({ isKnown: true })
          setReady()
        },
      })
      const retryNow = () => {
        failures = 0
        if (owner) void run()
      }
      const onVisible = () => {
        if (document.visibilityState === 'visible' && Date.now() - lastRun > FOCUS_PAUSE_MS) retryNow()
      }
      const onOffline = () => owner && state.status !== 'expired' && update({ status: 'offline' })
      window.addEventListener('online', retryNow)
      window.addEventListener('offline', onOffline)
      document.addEventListener('visibilitychange', onVisible)
      return () => {
        watch.unsubscribe()
        clearTimeout(timer)
        window.removeEventListener('online', retryNow)
        window.removeEventListener('offline', onOffline)
        document.removeEventListener('visibilitychange', onVisible)
      }
    },

    /** What a login with this address would remove from the device: ask before sending the email. */
    findOtherData: (email: string) => findOtherData(db, email),

    sendCode: async (email: string) => (await load()).sendCode(email),

    /**
     * Logs in and does the first sync. Its outcome is in `state`. For `isFirstStart` and `answer` see
     * `claimDevice`; after its `UnansweredError` nobody is logged in, and the code is used up.
     */
    async verify(email: string, code: string, isFirstStart = false, answer?: string) {
      await enter(await (await load()).verify(email, code), isFirstStart, answer)
    },

    /** Like `verify`, for the link in the email. Returns whether it logged the user in. */
    async finishLink(isFirstStart = false, answer?: string) {
      const user = await (await load()).session()
      if (user) await enter(user, isFirstStart, answer)
      return user !== null
    },

    async logOut(keepData: boolean) {
      // The login page must not show the address of a login that was still waiting for its code.
      writePending(null)
      await leaveOnDevice(() => (keepData ? db.setMeta('loggedOut', true) : db.wipe()))
      await leaveService()
    },

    /**
     * Logs out before the first sync is complete, and keeps what is on the device. Does not wait for the
     * service, which may be why the user goes on without it.
     */
    async skipFirstSync() {
      await leaveOnDevice(() => releaseDevice(db))
      void leaveService()
    },
  }
}

let backend: Promise<Backend> | undefined

/** The client is a separate download, so people without an account never wait for it. */
function loadBackend() {
  backend ??= import('./backend.ts').then(({ createBackend }) =>
    createBackend(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY),
  )
  // A failed download is tried again next time.
  backend.catch(() => {
    backend = undefined
  })
  return backend
}

export const account = createAccount(db, loadBackend)

export const useAccount = () => useSyncExternalStore(account.subscribe, account.get)
