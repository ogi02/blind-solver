import { afterEach, describe, expect, test, vi } from 'vitest'
import { Database } from '../data/db'
import { createAccount } from './account'
import type { Backend, User } from './backend'
import type { RemoteRecord } from './engine'
import { AccountError } from './errors'
import { readOtherData } from './otherData'
import { readPending, writePending } from './pendingLogin'

const USER: User = { id: 'user-1', email: 'me@example.com' }
let count = 0
const cleanups: (() => void)[] = []
afterEach(() => {
  vi.restoreAllMocks()
  for (const cleanup of cleanups.splice(0)) cleanup()
  localStorage.clear()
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
    const other = await account.findOtherData('other@example.com')
    const syncing = account.run()
    server.next = { id: 'user-2', email: 'other@example.com' }
    const login = account.verify('other@example.com', '123456', false, other?.answer)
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

describe('a login with another address (#123)', () => {
  const OTHER: User = { id: 'user-2', email: 'other@example.com' }

  /** Logged out, with the data kept: AB is in the first account, CD in none. */
  async function keptData() {
    const device = setUp()
    const { db, server, account } = device
    await put(db, 'AB')
    await account.verify(USER.email, '123456')
    await account.logOut(true)
    await put(db, 'CD')
    server.next = OTHER
    const content = async () => [await db.records.toArray(), await db.meta.toArray()]
    return { ...device, content, before: await content() }
  }
  const unanswered = { name: 'UnansweredError', email: OTHER.email }

  test('says whose data it is and how much is in no account', async () => {
    const { db, account } = await keptData()
    expect(await account.findOtherData(OTHER.email)).toMatchObject({ owner: USER.email, unsent: 1, hasSaved: true })
    await db.remove('pair', ['AB'])
    expect(await account.findOtherData(OTHER.email)).toMatchObject({ unsent: 2, hasSaved: false })
    await db.setMeta('email', '')
    expect(await account.findOtherData(OTHER.email)).toMatchObject({ owner: '' })
  })

  test('asks nothing for the same address, without an account, or without data', async () => {
    const { db, account } = await keptData()
    expect(await account.findOtherData(' ME@example.com ')).toBeNull()
    await db.records.clear()
    expect(await account.findOtherData(OTHER.email)).toBeNull()
    // A deletion that was not sent would be lost.
    await db.remove('pair', ['AB'])
    expect(await account.findOtherData(OTHER.email)).toMatchObject({ unsent: 1, hasSaved: false })
    await db.records.toCollection().modify({ dirty: 0 })
    expect(await account.findOtherData(OTHER.email)).toBeNull()
    await db.wipe()
    await put(db, 'AB')
    expect(await account.findOtherData(OTHER.email)).toBeNull()
  })

  test.each(['code', 'link'])('without an answer, the %s removes nothing and logs nobody in', async (way) => {
    const { server, account, content, before } = await keptData()
    server.user = way === 'link' ? OTHER : null
    await expect(way === 'link' ? account.finishLink() : account.verify(OTHER.email, '123456')).rejects.toMatchObject(unanswered)
    expect(await content()).toEqual(before)
    expect([server.user, account.get().email]).toEqual([null, null])
    // The first account still gets the unsent change.
    server.next = USER
    await account.verify(USER.email, '123456')
    expect(server.saved.map(({ id }) => id)).toEqual(['AB', 'CD'])
  })

  test.each(['code', 'link'])('with the answer, the %s logs in and removes the data', async (way) => {
    const { db, server, account } = await keptData()
    const { answer } = (await account.findOtherData(OTHER.email))!
    writePending({ email: OTHER.email, sentAt: Date.now(), answer })
    server.saved = []
    server.user = way === 'link' ? OTHER : null
    await (way === 'link' ? account.finishLink(false, answer) : account.verify(OTHER.email, '123456', false, answer))
    expect([await db.records.count(), await db.getMeta('owner'), server.saved]).toEqual([0, OTHER.id, []])
    expect(readPending()).toBeNull()
  })

  test.each<[string, (db: Database) => Promise<unknown>]>([
    ['a new word', (db) => put(db, 'EF')],
    ['a changed word', (db) => db.save('pair', [{ id: 'CD', data: 'new' }])],
    ['a deletion', (db) => db.remove('pair', ['AB'])],
    ['another owner', (db) => db.setMeta('owner', 'user-3')],
  ])('the answer does not count after %s', async (_, change) => {
    const { db, account, content } = await keptData()
    const { answer } = (await account.findOtherData(OTHER.email))!
    await change(db)
    const before = await content()
    await expect(account.verify(OTHER.email, '123456', false, answer)).rejects.toMatchObject(unanswered)
    expect(await content()).toEqual(before)
  })

  test('the answer does not count for a third address', async () => {
    const { account, content, before } = await keptData()
    const { answer } = (await account.findOtherData('third@example.com'))!
    await expect(account.verify(OTHER.email, '123456', false, answer)).rejects.toMatchObject(unanswered)
    expect(await content()).toEqual(before)
  })

  test('a login that fails after the answer removes nothing', async () => {
    const { db, account, content, before } = await keptData()
    const { answer } = (await account.findOtherData(OTHER.email))!
    const backend = { verify: () => Promise.reject(new AccountError('offline')) } as Partial<Backend> as Backend
    const failing = createAccount(db, async () => backend)
    await expect(failing.verify(OTHER.email, '123456', false, answer)).rejects.toMatchObject({ code: 'offline' })
    expect(await content()).toEqual(before)
  })

  test('when the address belongs to a new account, everything here counts as lost', async () => {
    const { db, server, account } = await keptData()
    await put(db, 'EF')
    await db.remove('pair', ['CD'])
    server.next = { id: 'user-new', email: USER.email }
    server.saved = []
    expect(await account.findOtherData(USER.email)).toBeNull()
    await expect(account.verify(USER.email, '123456')).rejects.toMatchObject({ name: 'UnansweredError', email: USER.email })
    const other = (await readOtherData(db, 'Me@example.com'))!
    // AB, which was synced, EF and the deletion of CD.
    expect(other).toMatchObject({ owner: USER.email, unsent: 3, hasSaved: false })
    await account.verify(USER.email, '123456', false, other.answer)
    expect([await db.records.count(), await db.getMeta('owner')]).toEqual([0, 'user-new'])
  })

  test('an expired login stays expired without a connection', async () => {
    const { server, account } = setUp()
    await account.verify(USER.email, '123456')
    await vi.waitFor(() => expect(account.get().isKnown).toBe(true))
    server.user = null
    await account.run()
    const seen = new Set<string>()
    const stop = account.subscribe(() => seen.add(account.get().status))
    window.dispatchEvent(new Event('offline'))
    window.dispatchEvent(new Event('online'))
    await account.run()
    stop()
    expect(account.get().status).toBe('expired')
    expect([...seen].filter((status) => status !== 'expired')).toEqual([])
  })

  test('an expired login stays as it was', async () => {
    const { db, server, account } = setUp()
    await account.verify(USER.email, '123456')
    server.user = null
    await put(db, 'AB')
    await account.run()
    server.next = OTHER
    await expect(account.verify(OTHER.email, '123456')).rejects.toMatchObject(unanswered)
    await account.run()
    expect(account.get()).toMatchObject({ email: USER.email, status: 'expired' })
    server.next = USER
    await account.verify(USER.email, '123456')
    expect(server.saved.map(({ id }) => id)).toEqual(['AB'])
  })

  test('the answer is forgotten with the code', () => {
    const [email, answer] = [OTHER.email, 'x']
    writePending({ email, answer, sentAt: Date.now() - 3_599_000 })
    expect(readPending()).toMatchObject({ email, answer })
    writePending({ email, answer, sentAt: Date.now() - 3_600_000 })
    expect(readPending()).toBeNull()
    expect(localStorage).toHaveLength(0)
  })
})
