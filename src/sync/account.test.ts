import { afterEach, describe, expect, test, vi } from 'vitest'
import { Database } from '../data/db'
import { createAccount } from './account'
import type { Backend, User } from './backend'
import type { RemoteRecord } from './engine'
import { AccountError } from './errors'

const USER: User = { id: 'user-1', email: 'me@example.com' }
let count = 0
const cleanups: (() => void)[] = []
afterEach(() => {
  vi.restoreAllMocks()
  for (const cleanup of cleanups.splice(0)) cleanup()
})

function setUp({ watch = true } = {}) {
  const db = new Database(`account-${++count}`)
  const server = { user: null as User | null, saved: [] as RemoteRecord[], failure: null as Error | null, gate: null as Promise<void> | null, signOut: null as Promise<void> | null, next: USER }
  const answer = async (userId: string) => {
    await server.gate
    if (server.failure) throw server.failure
    if (server.user?.id !== userId) throw new AccountError('expired')
  }
  const backend: Backend = {
    session: async () => server.user,
    sendCode: async () => {},
    verify: async () => (server.user = server.next),
    signOut: async () => {
      await server.signOut
      server.user = null
    },
    remote: (userId) => ({
      push: async (changes) => {
        await answer(userId)
        for (const change of changes) server.saved.push({ ...change, rev: server.saved.length + 1 })
      },
      pull: async (after) => {
        await answer(userId)
        return server.saved.filter(({ rev }) => rev > after)
      },
    }),
  }
  const account = createAccount(db, async () => backend)
  const stop = watch ? account.start() : () => {}
  cleanups.push(() => {
    stop()
    db.close()
  })
  return { db, server, account }
}
const put = (db: Database, id: string) => db.save('pair', [{ id, data: 'word' }])
const wait = { timeout: 4000 }

describe('account', () => {
  test('without a login nothing is sent', async () => {
    const { db, server, account } = setUp()
    await put(db, 'AB')
    await account.run()
    expect(server.saved).toEqual([])
    expect(account.get().email).toBeNull()
  })

  test('uploads on login, and later edits by itself', async () => {
    const { db, server, account } = setUp()
    await put(db, 'AB')
    await account.verify(USER.email, '123456')
    expect(account.get().status).toBe('synced')
    expect(server.saved.map(({ id }) => id)).toEqual(['AB'])
    await vi.waitFor(() => expect(account.get().email).toBe(USER.email))
    await put(db, 'CD')
    await vi.waitFor(() => expect(server.saved.map(({ id }) => id)).toEqual(['AB', 'CD']), wait)
    await vi.waitFor(() => expect(account.get().unsent).toBe(0))
  })

  test('knows the time of its own sync without the database watch (#73)', async () => {
    const { db, account } = setUp({ watch: false })
    await put(db, 'AB')
    await account.verify(USER.email, '123456')
    expect(account.get().status).toBe('synced')
    expect(account.get().lastSync).not.toBeNull()
    expect(account.get().unsent).toBe(0)
  })

  test('keeps changes while the service is down, and sends them once the network returns', async () => {
    const { db, server, account } = setUp()
    await account.verify(USER.email, '123456')
    server.failure = new AccountError('unavailable')
    await put(db, 'AB')
    await account.run()
    expect(account.get().status).toBe('unavailable')
    await vi.waitFor(() => expect(account.get().unsent).toBe(1))
    server.failure = null
    window.dispatchEvent(new Event('online'))
    await vi.waitFor(() => expect(account.get().status).toBe('synced'))
    expect(server.saved.map(({ id }) => id)).toEqual(['AB'])
  })

  test('an expired login keeps the data and asks to log in again', async () => {
    const { db, server, account } = setUp()
    await account.verify(USER.email, '123456')
    server.user = null
    await put(db, 'AB')
    await account.run()
    expect(account.get().status).toBe('expired')
    expect(await db.list('pair')).toHaveLength(1)
    await account.verify(USER.email, '123456')
    expect(account.get().status).toBe('synced')
    expect(server.saved.map(({ id }) => id)).toEqual(['AB'])
  })

  test('someone else logging in during a sync gets none of the data', async () => {
    const { db, server, account } = setUp()
    await account.verify(USER.email, '123456')
    let open!: () => void
    server.gate = new Promise((resolve) => (open = resolve))
    await db.save('pair', Array.from({ length: 450 }, (_, i) => ({ id: `P${i}`, data: 'private' })))
    const syncing = account.run()
    server.next = { id: 'user-2', email: 'other@example.com' }
    const login = account.verify('other@example.com', '123456')
    await new Promise((resolve) => setTimeout(resolve, 20))
    open()
    await Promise.all([syncing, login])
    expect(server.saved).toEqual([])
    expect(await db.list('pair')).toEqual([])
    expect(account.get().status).toBe('synced')
    await vi.waitFor(() => expect(account.get().email).toBe('other@example.com'))
  })

  test('going on without an account stops the first sync, and nothing is sent', async () => {
    const { db, server, account } = setUp()
    await put(db, 'AB')
    let open!: () => void
    server.gate = new Promise((resolve) => (open = resolve))
    const login = account.verify(USER.email, '123456', true)
    await vi.waitFor(() => expect(account.get()).toMatchObject({ email: USER.email, status: 'syncing' }))
    // Until it waits for the account's answer.
    await new Promise((resolve) => setTimeout(resolve, 50))
    // Goes on at once, without waiting for the service.
    let signOut!: () => void
    server.signOut = new Promise((resolve) => (signOut = resolve))
    await account.skipFirstSync()
    expect(await db.getMeta('owner')).toBeUndefined()
    // Still logged in at the service, so that only the device can stop it.
    expect(server.user).toEqual(USER)
    open()
    await login
    signOut()
    expect(server.saved).toEqual([])
    expect(await db.getMeta('owner')).toBeUndefined()
    expect(await db.list('pair')).toMatchObject([{ id: 'AB', dirty: 1 }])
    expect(account.get().email).toBeNull()
  })

  test('logging out and keeping the data stops a running sync too', async () => {
    const { db, server, account } = setUp()
    await account.verify(USER.email, '123456')
    let open!: () => void
    server.gate = new Promise((resolve) => (open = resolve))
    await db.save('pair', Array.from({ length: 450 }, (_, i) => ({ id: `P${i}`, data: 'word' })))
    const syncing = account.run()
    await new Promise((resolve) => setTimeout(resolve, 50))
    await account.logOut(true)
    server.user = USER
    open()
    await syncing
    // Only the part that was on its way.
    expect(server.saved.length).toBeLessThanOrEqual(200)
    expect(await db.records.where('dirty').equals(1).count()).toBe(450)
  })

  test('logging out removes the data, or keeps it for the next login', async () => {
    const { db, server, account } = setUp()
    await put(db, 'AB')
    await account.verify(USER.email, '123456')
    await account.logOut(true)
    expect([account.get().email, server.user]).toEqual([null, null])
    expect(await db.list('pair')).toHaveLength(1)
    await put(db, 'CD')
    await account.run()
    expect(server.saved).toHaveLength(1)
    await account.verify(USER.email, '123456')
    expect(server.saved.map(({ id }) => id)).toEqual(['AB', 'CD'])
    await account.logOut(false)
    expect(await db.records.count()).toBe(0)
    expect(await db.meta.count()).toBe(0)
  })
})
