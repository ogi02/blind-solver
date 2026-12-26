import { afterEach, describe, expect, test, vi } from 'vitest'
import { createBackup, parseBackup, restoreBackup } from '../data/backup'
import { Database } from '../data/db'
import { hasRealData } from '../data/protect'
import { claimDevice, sync, type Remote, type RemoteRecord } from '../sync/engine'
import { isNewUser, keepDefaultMethods } from './firstMethods'
import { DEFAULT_USER_SETTINGS, NONE, setActive, setOnlyMethod, toggleLearning, withoutBigCubes } from './schema'
import { createUserStore } from './store'

const NO_BIG_CUBES = { wing: NONE, xcenter: NONE, tcenter: NONE }
const BIG_CUBES = { wing: 'r2', xcenter: 'u2', tcenter: 'u2' }
/** Accepted the defaults long ago, so no methods are stored. */
const USED_BEFORE = [{ id: 'AB', data: 'abbey' }]

let count = 0
const open: Database[] = []
/** `setupDone`: used before this version. */
async function device(setupDone = false) {
  const db = new Database(`first-${++count}`)
  open.push(db)
  const store = createUserStore(db)
  await store.start(setupDone)
  const saved = () => vi.waitFor(() => expect(localStorage.getItem('blind-learner:unsaved-settings')).toBeNull())
  const methods = () => vi.waitFor(async () => {
    const again = createUserStore(db)
    await again.start(false)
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

/** For a new user who already has a pair. */
async function setUpNew({ store, saved }: Device) {
  store.setFirst(withoutBigCubes)
  await saved()
}

/** Keeps the newest version of each record, like the account. */
function createAccount() {
  const records = new Map<string, RemoteRecord>()
  let rev = 0
  const state = { failsAfterPush: false, failsOnPull: false, failsAfterPages: Infinity }
  const remote: Remote = {
    async push(changes) {
      for (const change of changes) {
        const key = `${change.kind}/${change.id}`
        if (change.updatedAt > (records.get(key)?.updatedAt ?? 0)) records.set(key, { ...change, rev: ++rev })
      }
      if (state.failsAfterPush) throw new Error('lost')
    },
    // The first setup asks before the upload, when the account is still empty.
    pull: async (after, limit) => {
      if ((state.failsOnPull && records.size) || state.failsAfterPages-- <= 0) throw new Error('lost')
      return [...records.values()].filter((record) => record.rev > after).sort((a, b) => a.rev - b.rev).slice(0, limit)
    },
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

describe('defaults of someone who used the app before', () => {
  const stored = (db: Database) => db.records.get(['setting', 'active'])

  test('are stored once at the start, also with two tabs, and are no real data', async () => {
    const phone = await device(true)
    expect(await stored(phone.db)).toMatchObject({ data: DEFAULT_USER_SETTINGS.active, updatedAt: 1_000_000, dirty: 1 })
    expect(await hasRealData(phone.db)).toBe(false)
    const other = await device()
    await Promise.all([keepDefaultMethods(other.db), keepDefaultMethods(other.db)])
    expect((await other.db.records.toArray()).length).toBe(1)
  })

  test('never replace stored, deleted or moved methods, nor a setup that was closed before it was saved', async () => {
    const db = new Database(`first-${++count}`)
    open.push(db)
    localStorage.setItem('blind-learner:settings', JSON.stringify({ active: { edge: 'm2' } }))
    const moved = createUserStore(db)
    await moved.start(true)
    expect(moved.get().active).toEqual({ edge: 'm2', corner: 'op', ...BIG_CUBES })
    await db.remove('setting', ['active'])
    await createUserStore(db).start(true)
    expect(await stored(db)).toMatchObject({ deleted: true })

    const phone = await device()
    const save = vi.spyOn(phone.db, 'saveFirst').mockReturnValue(new Promise(() => {}) as never)
    phone.store.setFirst(withoutBigCubes)
    save.mockRestore()
    const again = createUserStore(phone.db)
    await again.start(true)
    expect(again.get().active).toMatchObject(NO_BIG_CUBES)
    // Someone who is in the setup.
    expect(await stored((await device(false)).db)).toBeUndefined()
  })

  test.each([[undefined, 'op'], ['m2', 'm2']] as const)('survive a login after a newly set up device (%s)', async (chosen, edge) => {
    const [phone, laptop, account] = [await device(true), await device(), createAccount()]
    await phone.db.save('pair', USED_BEFORE)
    await setUp(laptop, chosen)
    await account.logIn(laptop)
    await account.logIn(phone)
    await account.logIn(laptop)
    for (const one of [phone, laptop]) expect((await one.methods()).active).toEqual({ edge, corner: 'op', ...BIG_CUBES })
  })

  test('survive when the device had the account before, but had not stored them', async () => {
    const [phone, laptop, account] = [await device(), await device(), createAccount()]
    await account.logIn(phone)
    await setUp(laptop, 'm2')
    await account.logIn(laptop)
    // The phone opens the new version.
    await createUserStore(phone.db).start(true)
    await account.logIn(phone)
    await account.logIn(laptop)
    for (const one of [phone, laptop]) expect((await one.methods()).active).toEqual({ edge: 'm2', corner: 'op', ...BIG_CUBES })
  })

  test.each([[true], [false]])('do not replace methods from before the database (used device first: %s)', async (usedFirst) => {
    const [phone, laptop, account] = [await device(true), await device(), createAccount()]
    await laptop.db.fill('setting', [{ id: 'active', data: { ...DEFAULT_USER_SETTINGS.active, edge: 'm2' } }])
    for (const one of usedFirst ? [phone, laptop, phone] : [laptop, phone, laptop]) await account.logIn(one)
    for (const one of [phone, laptop]) expect((await one.methods()).active).toEqual({ edge: 'm2', corner: 'op', ...BIG_CUBES })
  })

  test('win over the setup in both directions of a merged backup', async () => {
    const file = async ({ db }: Device) => parseBackup(JSON.stringify(await createBackup(db)))
    const [phone, laptop] = [await device(true), await device()]
    await setUp(laptop, 'm2')
    const [ofPhone, ofLaptop] = [await file(phone), await file(laptop)]
    await restoreBackup(phone.db, ofLaptop, 'merge')
    await restoreBackup(laptop.db, ofPhone, 'merge')
    for (const one of [phone, laptop]) expect((await one.methods()).active).toEqual({ edge: 'm2', corner: 'op', ...BIG_CUBES })
  })
})

describe('every order of logins ends the same', () => {
  const M2 = { ...DEFAULT_USER_SETTINGS.active, edge: 'm2' }
  /** The used device; the other two are set up now: one untouched, one with M2. */
  const USED = {
    'M2 from before the database': (db: Database) => db.fill('setting', [{ id: 'active', data: M2 }]),
    'M2 chosen in Settings': (db: Database) => db.save('setting', [{ id: 'active', data: M2 }]),
    'nothing stored': (db: Database) => keepDefaultMethods(db),
  }
  const ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
  const cases = Object.keys(USED).flatMap((used) => ORDERS.map((order) => [used as keyof typeof USED, order] as const))

  test.each(cases)('used device: %s, order %j', async (used, order) => {
    const [phone, laptop, tablet, account] = [await device(), await device(), await device(), createAccount()]
    await USED[used](phone.db)
    await setUp(laptop)
    await setUp(tablet, 'm2')
    const devices = [phone, laptop, tablet]
    for (const index of [...order, ...order]) await account.logIn(devices[index])
    expect(account.records.get('setting/active')?.data).toEqual(M2)
    for (const one of devices) expect((await one.methods()).active).toEqual(M2)
  })

  test.each([['op', 'r2'], ['op', NONE]] as const)('a dated choice of %s and %s wins over M2 without a date', async (edge, wing) => {
    for (const datedFirst of [true, false]) {
      const [phone, tablet, account] = [await device(), await device(), createAccount()]
      const chosen = { ...DEFAULT_USER_SETTINGS.active, edge, wing }
      await phone.db.save('setting', [{ id: 'active', data: chosen }])
      await setUp(tablet, 'm2')
      for (const one of datedFirst ? [phone, tablet, phone] : [tablet, phone, tablet]) await account.logIn(one)
      for (const one of [phone, tablet]) expect((await one.methods()).active).toEqual(chosen)
    }
  })
})

describe('with an account', () => {
  test('a first login that stops between two pages of the download keeps "None"', async () => {
    const [phone, laptop, account] = [await device(), await device(), createAccount()]
    await setUp(phone)
    await account.logIn(phone)
    await phone.db.save('pair', Array.from({ length: 600 }, (_, i) => ({ id: `P${i}`, data: 'word' })))
    await account.logIn(phone)
    // Not set up: it only downloads. The first page brings "None", the second does not arrive.
    account.state.failsAfterPages = 1
    await expect(account.logIn(laptop)).rejects.toThrow('lost')
    expect(await laptop.db.getMeta('cursor')).toBeGreaterThan(0)
    expect((await laptop.methods()).active).toMatchObject(NO_BIG_CUBES)
    expect(await laptop.db.getMeta('lastSync')).toBeUndefined()
    account.state.failsAfterPages = Infinity
    await account.logIn(laptop)
    await account.logIn(phone)
    for (const one of [phone, laptop]) expect((await one.methods()).active).toMatchObject(NO_BIG_CUBES)
  })

  test('a new user who creates an account and later changes a method keeps "None"', async () => {
    const [phone, laptop, account] = [await device(), await device(), createAccount()]
    await setUp(phone)
    await account.logIn(phone)
    // Every later start has a finished setup.
    await createUserStore(phone.db).start(true)
    await account.logIn(laptop)
    phone.store.set((s) => setActive(s, 'edge', 'm2'))
    await phone.saved()
    await account.logIn(phone)
    await createUserStore(laptop.db).start(true)
    await account.logIn(laptop)
    for (const one of [phone, laptop]) expect((await one.methods()).active).toEqual({ edge: 'm2', corner: 'op', ...NO_BIG_CUBES })
  })

  test('a first login that stops after the upload, then an edit: a new user keeps "None"', async () => {
    const [phone, account] = [await device(), createAccount()]
    await phone.db.save('pair', USED_BEFORE)
    await setUpNew(phone)
    account.state.failsOnPull = true
    await expect(account.logIn(phone)).rejects.toThrow('lost')
    account.state.failsOnPull = false
    expect(await phone.db.records.where('dirty').equals(1).count()).toBe(0)
    await phone.db.save('pair', [{ id: 'AB', data: 'able' }])
    await account.logIn(phone)
    expect((await phone.methods()).active).toMatchObject(NO_BIG_CUBES)
  })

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
    // Neither has a date, and a chosen method says more than the default.
    for (const one of [phone, tablet]) expect((await one.methods()).active).toEqual({ edge: 'm2', corner: 'op', ...NO_BIG_CUBES })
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
    // Without a date, only the corners differ: a chosen method beats the default there.
    const expected = age === 'now' ? stored : setOnlyMethod(stored, 'corner', 'orozco')
    for (const one of [phone, laptop]) {
      expect((await one.methods()).active).toEqual(expected.active)
      expect((await one.methods()).learning).toEqual({ ...expected.learning, corner: age === 'now' ? ['op'] : ['op', 'orozco'] })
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
    await setUpNew(phone)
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
