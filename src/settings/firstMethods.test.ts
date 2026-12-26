import { afterEach, describe, expect, test, vi } from 'vitest'
import { createBackup, parseBackup, restoreBackup } from '../data/backup'
import { Database } from '../data/db'
import { claimDevice, sync, type Remote, type RemoteRecord } from '../sync/engine'
import { isNewUser } from './firstMethods'
import { DEFAULT_USER_SETTINGS, NONE, setActive, setOnlyMethod, toggleLearning, withoutBigCubes } from './schema'
import { createUserStore } from './store'

const NO_BIG_CUBES = { wing: NONE, xcenter: NONE, tcenter: NONE }
const BIG_CUBES = { wing: 'r2', xcenter: 'u2', tcenter: 'u2' }
/** Accepted the defaults long ago, so no methods are stored. */
const USED_BEFORE = [{ id: 'AB', data: 'abbey' }]

let count = 0
const open: Database[] = []
async function device() {
  const db = new Database(`first-${++count}`)
  open.push(db)
  const store = createUserStore(db)
  await store.start()
  const saved = () => vi.waitFor(() => expect(localStorage.getItem('blind-learner:unsaved-settings')).toBeNull())
  const methods = () => vi.waitFor(async () => {
    const again = createUserStore(db)
    await again.start()
    return again.get()
  })
  return { db, store, saved, methods }
}
type Device = Awaited<ReturnType<typeof device>>

/** The first setup, as the page does it. */
async function setUp({ db, store, saved }: Device, edge?: 'm2') {
  const isNew = await isNewUser(db)
  if (edge) store.setFirst((s) => setOnlyMethod(isNew ? withoutBigCubes(s) : s, 'edge', edge))
  else if (isNew) store.setFirst(withoutBigCubes)
  await saved()
}

/** Keeps the newest version of each record, like the account. */
function createAccount() {
  const records = new Map<string, RemoteRecord>()
  let rev = 0
  const state = { failsAfterPush: false }
  const remote: Remote = {
    async push(changes) {
      for (const change of changes) {
        const key = `${change.kind}/${change.id}`
        if (change.updatedAt > (records.get(key)?.updatedAt ?? 0)) records.set(key, { ...change, rev: ++rev })
      }
      if (state.failsAfterPush) throw new Error('lost')
    },
    pull: async (after, limit) => [...records.values()].filter((record) => record.rev > after).sort((a, b) => a.rev - b.rev).slice(0, limit),
  }
  const logIn = async ({ db }: Device) => {
    await claimDevice(db, 'me')
    await sync(db, remote, 'me')
  }
  return { records, state, logIn }
}

afterEach(() => {
  localStorage.clear()
  for (const db of open.splice(0)) db.close()
})

describe('on one device', () => {
  test('a new user gets "none" for big cubes, stored explicitly', async () => {
    const phone = await device()
    await setUp(phone)
    expect((await phone.db.records.get(['setting', 'active']))?.data).toEqual({ edge: 'op', corner: 'op', ...NO_BIG_CUBES })
    expect(await phone.methods()).toEqual(withoutBigCubes(DEFAULT_USER_SETTINGS))
    expect((await phone.methods()).learning).toEqual({ edge: ['op'], corner: ['op'], wing: [], xcenter: [], tcenter: [] })
  })

  test('changed letters alone do not make a user known; a chosen method or data does', async () => {
    const phone = await device()
    phone.store.set((s) => ({ ...s, showPositions: true }))
    await phone.saved()
    expect(await isNewUser(phone.db)).toBe(true)
    await setUp(phone, 'm2')
    expect(await isNewUser(phone.db)).toBe(false)
    expect((await phone.methods()).active).toEqual({ edge: 'm2', corner: 'op', ...NO_BIG_CUBES })
    const other = await device()
    await other.db.save('pair', USED_BEFORE)
    expect(await isNewUser(other.db)).toBe(false)
  })

  test('someone without stored settings keeps r2 and U2, also after other changes', async () => {
    const phone = await device()
    expect((await phone.methods()).active).toMatchObject(BIG_CUBES)
    phone.store.set((s) => ({ ...s, sliceStyle: '2R' }))
    phone.store.set((s) => setActive(s, 'edge', 'm2'))
    await phone.saved()
    expect((await phone.methods()).active).toEqual({ edge: 'm2', corner: 'op', ...BIG_CUBES })
  })

  test('the choice of the setup survives closing the app before it is saved, and still gives way', async () => {
    const phone = await device()
    const save = vi.spyOn(phone.db, 'saveFirst').mockReturnValue(new Promise(() => {}) as never)
    phone.store.setFirst(withoutBigCubes)
    save.mockRestore()
    expect((await phone.methods()).active).toMatchObject(NO_BIG_CUBES)
    expect((await phone.db.records.get(['setting', 'active']))?.updatedAt).toBe(1)
  })
})

describe('with an account', () => {
  test('a new user has the same methods on the second device', async () => {
    const [phone, laptop, account] = [await device(), await device(), createAccount()]
    await setUp(phone)
    await account.logIn(phone)
    await account.logIn(laptop)
    expect((await laptop.methods()).active).toMatchObject(NO_BIG_CUBES)
    // Also when the setup was done there first.
    const tablet = await device()
    await setUp(tablet, 'm2')
    await account.logIn(tablet)
    await account.logIn(phone)
    for (const one of [phone, tablet]) expect((await one.methods()).active).toEqual({ edge: 'op', corner: 'op', ...NO_BIG_CUBES })
  })

  test('someone with nothing stored keeps their methods when a new device logs in, before or after its setup', async () => {
    for (const setupFirst of [false, true]) {
      const [phone, laptop, account] = [await device(), await device(), createAccount()]
      await phone.db.save('pair', USED_BEFORE)
      await account.logIn(phone)
      if (setupFirst) await setUp(laptop)
      await account.logIn(laptop)
      if (!setupFirst) await setUp(laptop)
      await account.logIn(laptop)
      await account.logIn(phone)
      for (const one of [phone, laptop]) expect((await one.methods()).active).toEqual(DEFAULT_USER_SETTINGS.active)
    }
  })

  test('a method chosen in the setup of the new device stays, and big cubes come back', async () => {
    const [phone, laptop, account] = [await device(), await device(), createAccount()]
    await phone.db.save('pair', USED_BEFORE)
    await account.logIn(phone)
    await setUp(laptop, 'm2')
    await account.logIn(laptop)
    await account.logIn(phone)
    for (const one of [phone, laptop]) expect((await one.methods()).active).toEqual({ edge: 'm2', corner: 'op', ...BIG_CUBES })
  })

  test.each([['now'], ['moved from before the database']])('stored methods win over a later setup: %s', async (age) => {
    const [phone, laptop, account] = [await device(), await device(), createAccount()]
    const stored = setActive(DEFAULT_USER_SETTINGS, 'edge', '3style')
    const entries = [{ id: 'active', data: stored.active }, { id: 'learning', data: stored.learning }]
    await (age === 'now' ? phone.db.save('setting', entries) : phone.db.fill('setting', entries))
    await account.logIn(phone)
    await setUp(laptop, 'm2')
    laptop.store.setFirst((s) => setOnlyMethod(s, 'corner', 'orozco'))
    await laptop.saved()
    await account.logIn(laptop)
    await account.logIn(phone)
    for (const one of [phone, laptop]) {
      expect((await one.methods()).active).toEqual(stored.active)
      expect((await one.methods()).learning).toEqual(stored.learning)
    }
  })

  test('only "Learning" was changed before: r2 and U2 stay', async () => {
    const [phone, laptop, account] = [await device(), await device(), createAccount()]
    phone.store.set((s) => toggleLearning(s, 'edge', 'm2'))
    await phone.saved()
    await account.logIn(phone)
    await setUp(laptop)
    await account.logIn(laptop)
    expect((await laptop.methods()).active).toEqual(DEFAULT_USER_SETTINGS.active)
    expect((await laptop.methods()).learning.edge).toEqual(['op', 'm2'])
  })

  test('a first login that is interrupted does not bring back methods for a new user', async () => {
    const [phone, account] = [await device(), createAccount()]
    await phone.db.save('pair', USED_BEFORE.map(({ id }) => ({ id, data: 'own' })))
    phone.store.setFirst(withoutBigCubes)
    await phone.saved()
    account.state.failsAfterPush = true
    await expect(account.logIn(phone)).rejects.toThrow('lost')
    account.state.failsAfterPush = false
    await account.logIn(phone)
    expect((await phone.methods()).active).toMatchObject(NO_BIG_CUBES)
  })

  test('"None" chosen in Settings is a normal change and wins everywhere', async () => {
    const [phone, laptop, account] = [await device(), await device(), createAccount()]
    await phone.db.save('pair', USED_BEFORE)
    await account.logIn(phone)
    await account.logIn(laptop)
    laptop.store.set((s) => setActive(s, 'wing', NONE))
    await laptop.saved()
    await account.logIn(laptop)
    await account.logIn(phone)
    expect((await phone.methods()).active).toEqual({ ...DEFAULT_USER_SETTINGS.active, wing: NONE })
  })

  test('an older version of the app: other changes keep "None", a method change there may lose it', async () => {
    const [phone, account] = [await device(), createAccount()]
    await setUp(phone)
    await account.logIn(phone)
    const old = await device()
    await account.logIn(old)
    // It reads "none" as r2 and U2, and writes a whole setting when that changes.
    await old.db.save('setting', [{ id: 'learning', data: { ...DEFAULT_USER_SETTINGS.learning, edge: ['op', 'm2'] } }])
    await account.logIn(old)
    await account.logIn(phone)
    expect((await phone.methods()).active).toMatchObject(NO_BIG_CUBES)
    expect((await phone.methods()).learning).toMatchObject({ edge: ['op', 'm2'], wing: [], xcenter: [], tcenter: [] })
    await old.db.save('setting', [{ id: 'active', data: { ...DEFAULT_USER_SETTINGS.active, edge: 'm2' } }])
    await account.logIn(old)
    await account.logIn(phone)
    expect((await phone.methods()).active).toEqual({ edge: 'm2', corner: 'op', ...BIG_CUBES })
  })
})

describe('with a backup', () => {
  const backupOf = async ({ db }: Device) => parseBackup(JSON.stringify(await createBackup(db)))

  test.each(['merge', 'replace'] as const)('of someone with nothing stored: r2 and U2 are back (%s)', async (mode) => {
    const [old, phone] = [await device(), await device()]
    await old.db.save('pair', USED_BEFORE)
    await setUp(phone)
    await restoreBackup(phone.db, await backupOf(old), mode)
    expect((await phone.methods()).active).toEqual(DEFAULT_USER_SETTINGS.active)
  })

  test.each(['merge', 'replace'] as const)('with stored methods: those win over the setup (%s)', async (mode) => {
    const [old, phone] = [await device(), await device()]
    old.store.set((s) => setActive(s, 'edge', 'm2'))
    await old.saved()
    await setUp(phone)
    await restoreBackup(phone.db, await backupOf(old), mode)
    expect((await phone.methods()).active).toEqual({ edge: 'm2', corner: 'op', ...BIG_CUBES })
  })

  test('merging keeps "None" that was chosen in Settings, and that of a new user', async () => {
    const [old, phone, fresh] = [await device(), await device(), await device()]
    await old.db.save('pair', USED_BEFORE)
    phone.store.set((s) => setActive(s, 'wing', NONE))
    await phone.saved()
    await restoreBackup(phone.db, await backupOf(old), 'merge')
    expect((await phone.methods()).active.wing).toBe(NONE)
    await setUp(fresh)
    await restoreBackup(fresh.db, await backupOf(fresh), 'merge')
    expect((await fresh.methods()).active).toMatchObject(NO_BIG_CUBES)
  })
})
