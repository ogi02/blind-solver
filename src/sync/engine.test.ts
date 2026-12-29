// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { createBackup, parseBackup, restoreBackup, restoreOnFirstStart } from '../data/backup'
import { Database } from '../data/db'
import { createFakeAccounts, type FakeAccounts } from '../test/fakeAccount'
import { keepDefaultMethods } from '../settings/firstMethods'
import { DEFAULT_USER_SETTINGS, withoutBigCubes } from '../settings/schema'
import { claimDevice, OwnerChangedError, releaseDevice, sync, type Change, type Remote } from './engine'
import { readOtherData, UnansweredError } from './otherData'

const DAY = 86_400_000
let accounts: FakeAccounts
let user: string
let stranger: string
let count = 0

beforeAll(async () => {
  accounts = await createFakeAccounts()
}, 30_000)

const open: Database[] = []
const device = () => {
  const db = new Database(`device-${++count}`)
  open.push(db)
  return db
}

beforeEach(async () => {
  user = crypto.randomUUID()
  stranger = crypto.randomUUID()
  await accounts.addUser(user)
  await accounts.addUser(stranger)
})

afterEach(() => {
  vi.useRealTimers()
  for (const db of open.splice(0)) db.close()
})

const syncAs = async (db: Database, userId = user, remote: Remote = accounts.remote(userId)) => {
  await claimDevice(db, userId)
  await sync(db, remote, userId)
}
const pairs = async (db: Database) =>
  Object.fromEntries((await db.list('pair')).map(({ id, data }) => [id, data]))
const put = (db: Database, words: Record<string, string>) =>
  db.save('pair', Object.entries(words).map(([id, data]) => ({ id, data })))
const dirtyCount = (db: Database) => db.records.where('dirty').equals(1).count()
/** Moves the clock without stopping timers, which IndexedDB and Postgres need. */
const setTime = (time: number) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(time)
}

describe('two devices', () => {
  test('exchange additions, edits and deletions', async () => {
    const [phone, laptop] = [device(), device()]
    await put(phone, { AB: 'abbey', CD: 'cd' })
    await put(laptop, { EF: 'effort' })
    await syncAs(phone)
    await syncAs(laptop)
    await syncAs(phone)
    const all = { AB: 'abbey', CD: 'cd', EF: 'effort' }
    expect(await pairs(phone)).toEqual(all)
    expect(await pairs(laptop)).toEqual(all)

    await put(laptop, { AB: 'able' })
    await laptop.remove('pair', ['CD'])
    await syncAs(laptop)
    await syncAs(phone)
    expect(await pairs(phone)).toEqual({ AB: 'able', EF: 'effort' })
    expect([await dirtyCount(phone), await dirtyCount(laptop)]).toEqual([0, 0])
  })

  test('the newest edit wins, whoever syncs first', async () => {
    for (const newestFirst of [true, false]) {
      const [older, newer] = [device(), device()]
      const id = newestFirst ? 'AB' : 'CD'
      setTime(Date.UTC(2026, 0, 1))
      await put(older, { [id]: 'old' })
      setTime(Date.UTC(2026, 0, 2))
      await put(newer, { [id]: 'new' })
      vi.useRealTimers()
      const order = newestFirst ? [newer, older] : [older, newer]
      for (const db of [...order, ...order]) await syncAs(db)
      expect((await pairs(older))[id]).toBe('new')
      expect((await pairs(newer))[id]).toBe('new')
    }
  })

  test('a deletion and an edit follow the same rule', async () => {
    const [phone, laptop] = [device(), device()]
    await put(phone, { AB: 'abbey' })
    await syncAs(phone)
    await syncAs(laptop)
    setTime(Date.now() + 1000)
    await phone.remove('pair', ['AB'])
    setTime(Date.now() + 1000)
    await put(laptop, { AB: 'able' })
    for (const db of [phone, laptop, phone]) await syncAs(db)
    expect(await pairs(phone)).toEqual({ AB: 'able' })
  })

  test('an edit wins over the version it was made on, even with a slow clock', async () => {
    const [phone, laptop] = [device(), device()]
    await put(phone, { AB: 'abbey' })
    await syncAs(phone)
    await syncAs(laptop)
    setTime(Date.now() - 30 * DAY)
    await put(laptop, { AB: 'able' })
    await syncAs(laptop)
    vi.useRealTimers()
    await syncAs(phone)
    expect(await pairs(phone)).toEqual({ AB: 'able' })
  })

  test('a clock that runs ahead does not win forever', async () => {
    const [phone, laptop] = [device(), device()]
    setTime(Date.now() + 3650 * DAY)
    await put(phone, { AB: 'future' })
    await syncAs(phone)
    vi.useRealTimers()
    await syncAs(laptop)
    expect(await pairs(laptop)).toEqual({ AB: 'future' })
    // Edits on both sides after that behave normally again.
    await put(laptop, { AB: 'now' })
    await syncAs(laptop)
    await syncAs(phone)
    expect(await pairs(phone)).toEqual({ AB: 'now' })
  })

  test('more records than fit in one request', async () => {
    const [phone, laptop] = [device(), device()]
    const words = Object.fromEntries(Array.from({ length: 1101 }, (_, i) => [`P${i}`, `word ${i}`]))
    await put(phone, words)
    await syncAs(phone)
    await syncAs(laptop)
    expect(await pairs(laptop)).toEqual(words)
  })
})

describe('methods of the first setup (#96)', () => {
  const active = async (db: Database) => (await db.records.get(['setting', 'active']))?.data
  const defaults = DEFAULT_USER_SETTINGS.active
  const none = withoutBigCubes(DEFAULT_USER_SETTINGS).active

  test('a new user has "none" everywhere, and it can be changed', async () => {
    const [phone, laptop] = [device(), device()]
    await phone.saveFirst('setting', [{ id: 'active', data: none }])
    await syncAs(phone)
    await syncAs(laptop)
    expect(await active(laptop)).toEqual(none)
    await phone.saveFirst('setting', [{ id: 'active', data: { ...none, edge: 'm2' } }])
    await syncAs(phone)
    await syncAs(laptop)
    expect(await active(laptop)).toEqual({ ...none, edge: 'm2' })
  })

  test.each([[true], [false]])('the methods of a used device stay (it logs in first: %s)', async (usedFirst) => {
    const [used, fresh] = [device(), device()]
    await keepDefaultMethods(used)
    await fresh.saveFirst('setting', [{ id: 'active', data: none }])
    for (const db of usedFirst ? [used, fresh, used] : [fresh, used, fresh]) await syncAs(db)
    expect(await active(used)).toEqual(defaults)
    expect(await active(fresh)).toEqual(defaults)
  })
})

describe('interruptions', () => {
  test('a lost connection at any step loses and duplicates nothing', async () => {
    for (let failAt = 1; failAt <= 6; failAt++) {
      const [phone, laptop] = [device(), device()]
      const owner = crypto.randomUUID()
      await accounts.addUser(owner)
      const words = Object.fromEntries(Array.from({ length: 450 }, (_, i) => [`P${i}`, `${i}`]))
      await put(laptop, { X: 'laptop' })
      await syncAs(laptop, owner)
      await put(phone, words)

      let step = 0
      const real = accounts.remote(owner)
      // Fails after the account has saved the request, which is the hardest case.
      const flaky = <A extends unknown[], R>(call: (...args: A) => Promise<R>) => async (...args: A) => {
        const result = await call(...args)
        if (++step === failAt) throw new TypeError('Failed to fetch')
        return result
      }
      await syncAs(phone, owner, { push: flaky(real.push), pull: flaky(real.pull) }).catch(() => {})
      await syncAs(phone, owner)
      await syncAs(laptop, owner)
      expect(await pairs(laptop), `failing at ${failAt}`).toEqual({ ...words, X: 'laptop' })
      expect(await pairs(phone)).toEqual({ ...words, X: 'laptop' })
    }
  })

  test('an edit made during the upload is uploaded next time', async () => {
    const [phone, laptop] = [device(), device()]
    await put(phone, { AB: 'first' })
    const real = accounts.remote(user)
    await syncAs(phone, user, {
      ...real,
      push: async (changes: Change[]) => {
        await real.push(changes)
        if (changes[0].data === 'first') await put(phone, { AB: 'second' })
      },
    })
    await syncAs(phone)
    await syncAs(laptop)
    expect(await pairs(laptop)).toEqual({ AB: 'second' })
  })

  test('logging out during a sync stops it without writing', async () => {
    const [phone, laptop] = [device(), device()]
    await put(laptop, { AB: 'abbey' })
    await syncAs(laptop)
    const real = accounts.remote(user)
    const interrupted = syncAs(phone, user, {
      ...real,
      pull: async (after, limit) => {
        const page = await real.pull(after, limit)
        await phone.wipe()
        return page
      },
    })
    await expect(interrupted).rejects.toThrow(OwnerChangedError)
    expect(await phone.records.count()).toBe(0)
  })
})

describe('accounts', () => {
  test('data made without an account is uploaded, data of another account is removed', async () => {
    const db = device()
    await put(db, { AB: 'mine' })
    await syncAs(db)
    await put(db, { CD: 'not uploaded' })
    await expect(syncAs(db, stranger)).rejects.toThrow(UnansweredError)
    expect(await db.getMeta('owner')).toBe(user)
    const { answer } = (await readOtherData(db, ''))!
    await claimDevice(db, stranger, '', false, answer)
    await sync(db, accounts.remote(stranger), stranger)
    expect(await pairs(db)).toEqual({})
    expect(await accounts.pull(stranger, 0, 10)).toEqual([])
    await syncAs(db)
    expect(await pairs(db)).toEqual({ AB: 'mine' })
  })
})

describe('after a long time', () => {
  test('a device that missed a forgotten deletion still removes the record', async () => {
    const [phone, laptop] = [device(), device()]
    await put(phone, { AB: 'abbey', CD: 'cd' })
    await syncAs(phone)
    await syncAs(laptop)
    await put(laptop, { EF: 'unsent' })
    await phone.remove('pair', ['AB'])
    await syncAs(phone)
    await accounts.pg.query(`update public.records set received_at = received_at - interval '91 days' where deleted`)
    // The newest row is never cleaned up, so another change has to follow.
    await put(phone, { GH: 'ghost' })
    await syncAs(phone)
    expect((await accounts.pull(user, 0, 10)).map(({ id }) => id).sort()).toEqual(['CD', 'GH'])

    setTime(Date.now() + 91 * DAY)
    await syncAs(laptop)
    expect(await pairs(laptop)).toEqual({ CD: 'cd', EF: 'unsent', GH: 'ghost' })
  })

  test('a deletion that arrives late still reaches the other devices', async () => {
    const [phone, laptop] = [device(), device()]
    setTime(Date.now() - 95 * DAY)
    await put(phone, { AB: 'abbey', CD: 'cd' })
    await syncAs(phone)
    await phone.remove('pair', ['AB'])
    vi.useRealTimers()
    await syncAs(laptop)
    await put(phone, { EF: 'effort' })
    await syncAs(phone)
    await put(phone, { GH: 'ghost' })
    await syncAs(phone)
    await syncAs(laptop)
    expect(Object.keys(await pairs(laptop))).toEqual(['CD', 'EF', 'GH'])
  })

  test('old deletions are cleaned up on the device', async () => {
    const phone = device()
    await put(phone, { AB: 'abbey' })
    await phone.remove('pair', ['AB'])
    await syncAs(phone)
    expect(await phone.records.count()).toBe(1)
    setTime(Date.now() + 50 * DAY)
    await syncAs(phone)
    setTime(Date.now() + 50 * DAY)
    await syncAs(phone)
    expect(await phone.records.count()).toBe(0)
  })
})

describe('the account database', () => {
  const change = (fields: Partial<Change> = {}): Change => ({
    kind: 'pair',
    id: 'AB',
    data: 'abbey',
    deleted: false,
    updatedAt: 1000,
    ...fields,
  })

  test('nobody can read or change the records of someone else', async () => {
    await accounts.push(user, [change()])
    expect(await accounts.pull(user, 0, 10)).toHaveLength(1)
    expect(await accounts.pull(stranger, 0, 10)).toEqual([])
    await expect(accounts.pull(null, 0, 10)).rejects.toThrow(/permission denied/)
    await expect(accounts.push(null, [change()])).rejects.toThrow(/permission denied/)
    // A user id in the data is ignored.
    await accounts.push(stranger, [{ ...change({ data: 'stolen' }), user_id: user } as Change])
    expect((await accounts.pull(user, 0, 10))[0].data).toBe('abbey')
  })

  test('records cannot be written directly', async () => {
    await accounts.push(user, [change()])
    for (const query of [
      `insert into public.records values ('${user}', 'pair', 'CD', '1', false, 1, 99)`,
      `update public.records set data = '1'`,
      `delete from public.records`,
      `truncate public.records`,
    ]) {
      await expect(accounts.as(user, query), query).rejects.toThrow(/permission denied/)
    }
  })

  test('refuses malformed and oversized input', async () => {
    for (const changes of [
      [change({ kind: 'not valid' })],
      [change({ id: '' })],
      [change({ data: 'x'.repeat(20_001) })],
      [change({ updatedAt: null as unknown as number })],
      Array.from({ length: 501 }, (_, i) => change({ id: `${i}` })),
      {} as Change[],
    ]) {
      await expect(accounts.push(user, changes)).rejects.toThrow()
    }
    expect(await accounts.pull(user, 0, 10)).toEqual([])
  })

  test('revs only grow, and repeating a push changes nothing', async () => {
    await accounts.push(user, [change(), change({ id: 'CD' }), change({ updatedAt: 2000, data: 'newer' })])
    const first = await accounts.pull(user, 0, 10)
    expect(first.map(({ id, data }) => [id, data]).sort()).toEqual([['AB', 'newer'], ['CD', 'abbey']])
    await accounts.push(user, [change(), change({ id: 'CD' })])
    expect(await accounts.pull(user, 0, 10)).toEqual(first)
    await accounts.push(user, [change({ updatedAt: 3000 })])
    expect((await accounts.pull(user, first.at(-1)!.rev, 10)).map(({ id }) => id)).toEqual(['AB'])
  })

  test('deleting a user deletes their records', async () => {
    await accounts.push(user, [change()])
    await accounts.pg.query('delete from auth.users where id = $1', [user])
    const { rows } = await accounts.pg.query('select 1 from public.records where user_id = $1', [user])
    expect(rows).toEqual([])
  })
})

describe('backup', () => {
  test('replace brings back exactly the backup, also on other devices', async () => {
    const [phone, laptop] = [device(), device()]
    await put(phone, { AB: 'abbey', CD: 'cd' })
    const file = JSON.stringify(await createBackup(phone))
    await put(phone, { AB: 'changed', EF: 'added' })
    await phone.remove('pair', ['CD'])
    await syncAs(phone)
    await syncAs(laptop)
    await restoreBackup(phone, parseBackup(file), 'replace')
    await syncAs(phone)
    await syncAs(laptop)
    expect(await pairs(phone)).toEqual({ AB: 'abbey', CD: 'cd' })
    expect(await pairs(laptop)).toEqual({ AB: 'abbey', CD: 'cd' })
  })

  test('merge keeps newer changes and deletions', async () => {
    const [phone, fresh] = [device(), device()]
    await put(phone, { AB: 'abbey', CD: 'cd' })
    const file = JSON.stringify(await createBackup(phone))
    setTime(Date.now() + 1000)
    await put(phone, { AB: 'changed', EF: 'added' })
    await phone.remove('pair', ['CD'])
    await restoreBackup(phone, parseBackup(file), 'merge')
    expect(await pairs(phone)).toEqual({ AB: 'changed', EF: 'added' })
    await restoreBackup(fresh, parseBackup(file), 'merge')
    expect(await pairs(fresh)).toEqual({ AB: 'abbey', CD: 'cd' })
  })

  const settings = async (db: Database) => Object.fromEntries((await db.list('setting')).map(({ id, data }) => [id, data]))
  const setting = (id: string, data: unknown) => [{ id, data }]
  const backupWith = async (letters?: string) => {
    const old = device()
    await put(old, { AB: 'abbey', CD: 'cd' })
    if (letters) await old.save('setting', setting('letters', letters))
    const backup = parseBackup(JSON.stringify(await createBackup(old)))
    setTime(Date.now() + 1000)
    return backup
  }

  test('on the first start, its settings replace those of an unfinished setup, and nothing else is lost', async () => {
    const [backup, phone] = [await backupWith('mine'), device()]
    await put(phone, { AB: 'newer', EF: 'added' })
    await phone.save('setting', setting('letters', 'unfinished'))
    await phone.saveFirst('setting', setting('active', { edge: 'm2' }))
    expect(await restoreOnFirstStart(phone, backup)).toBe(true)
    expect(await pairs(phone)).toEqual({ AB: 'newer', CD: 'cd', EF: 'added' })
    expect(await settings(phone)).toEqual({ letters: 'mine' })
    // With the date of the backup, so that newer settings in an account win later.
    const [stored] = await phone.list('setting')
    expect(stored.updatedAt).toBe(backup.records.find(({ kind }) => kind === 'setting')!.updatedAt)
  })

  test('on the first start, a backup without settings keeps the choices made so far', async () => {
    const [backup, phone] = [await backupWith(), device()]
    await phone.save('setting', setting('letters', 'unfinished'))
    expect(await restoreOnFirstStart(phone, backup)).toBe(false)
    expect(await pairs(phone)).toEqual({ AB: 'abbey', CD: 'cd' })
    expect(await settings(phone)).toEqual({ letters: 'unfinished' })
  })

  test('on the first start with an account, its settings reach the other devices too', async () => {
    const [backup, phone, laptop] = [await backupWith('mine'), device(), device()]
    await syncAs(phone)
    await put(phone, { EF: 'added' })
    await phone.save('setting', setting('letters', 'unfinished'))
    await phone.save('setting', setting('showPositions', true))
    await syncAs(phone)
    await syncAs(laptop)
    await restoreOnFirstStart(phone, backup)
    await syncAs(phone)
    await syncAs(laptop)
    for (const db of [phone, laptop]) {
      expect(await settings(db)).toEqual({ letters: 'mine' })
      expect(await pairs(db)).toEqual({ AB: 'abbey', CD: 'cd', EF: 'added' })
    }
  })

  test('a login before the setup is finished takes the settings of the account', async () => {
    const [laptop, phone] = [device(), device()]
    await laptop.save('setting', setting('letters', 'mine'))
    await syncAs(laptop)
    setTime(Date.now() + 1000)
    await phone.save('setting', setting('letters', 'unfinished'))
    await put(phone, { AB: 'abbey' })
    await claimDevice(phone, user, '', true)
    await sync(phone, accounts.remote(user), user)
    expect(await settings(phone)).toEqual({ letters: 'mine' })
    expect(await pairs(phone)).toEqual({ AB: 'abbey' })
    // After the first sync, a new login removes nothing.
    await phone.save('setting', setting('letters', 'changed'))
    await claimDevice(phone, user, '', true)
    expect(await settings(phone)).toEqual({ letters: 'changed' })
  })

  test('a login before the setup is finished takes Speffz from an account in use that has no letters stored', async () => {
    const [laptop, phone] = [device(), device()]
    await put(laptop, { AB: 'abbey' })
    await syncAs(laptop)
    await phone.save('setting', setting('letters', 'unfinished'))
    await claimDevice(phone, user, '', true)
    await sync(phone, accounts.remote(user), user)
    await syncAs(laptop)
    for (const db of [phone, laptop]) expect(await settings(db)).toEqual({})
  })

  test('a login before the setup is finished gives an empty account the letters, also after an interruption', async () => {
    const [phone, laptop] = [device(), device()]
    await phone.save('setting', setting('letters', 'mine'))
    await claimDevice(phone, user, '', true)
    const remote = accounts.remote(user)
    // Sent, but the answer got lost.
    const lost = { ...remote, push: (changes: Change[]) => remote.push(changes).then(() => Promise.reject(new Error('lost'))) }
    await expect(sync(phone, lost, user)).rejects.toThrow('lost')
    await claimDevice(phone, user, '', true)
    await sync(phone, remote, user)
    await syncAs(laptop)
    for (const db of [phone, laptop]) expect(await settings(db)).toEqual({ letters: 'mine' })
  })

  test('an empty account is remembered, so that the setup is still finished', async () => {
    const phone = device()
    await phone.save('setting', setting('letters', 'mine'))
    await claimDevice(phone, user, '', true)
    await sync(phone, accounts.remote(user), user)
    expect(await phone.getMeta('firstStart')).toBe('own')
  })

  test('restoring an old backup after an interrupted first sync keeps the newer settings of the account', async () => {
    const old = await backupWith('old')
    const [laptop, phone] = [device(), device()]
    await laptop.save('setting', setting('letters', 'account'))
    await syncAs(laptop)
    await claimDevice(phone, user, '', true)
    const remote = accounts.remote(user)
    let after = 0
    const failing: Remote = {
      ...remote,
      // The first page of the exchange arrives, the second does not.
      pull: async (from, limit) => {
        if (from > 0 && ++after > 1) throw new Error('offline')
        return remote.pull(from, limit)
      },
    }
    await expect(sync(phone, failing, user)).rejects.toThrow('offline')
    expect(await phone.getMeta('cursor')).toBeGreaterThan(0)
    expect(await restoreOnFirstStart(phone, old)).toBe(true)
    await sync(phone, remote, user)
    expect(await settings(phone)).toEqual({ letters: 'account' })
    expect(await pairs(phone)).toEqual({ AB: 'abbey', CD: 'cd' })
  })

  test('going on without the account forgets it, unless something has arrived from it', async () => {
    const phone = device()
    const strangers = accounts.remote(stranger)
    await put(phone, { AB: 'abbey' })
    await claimDevice(phone, stranger)
    // Everything is sent, but nothing arrives.
    await expect(sync(phone, { ...strangers, pull: () => Promise.reject(new Error('offline')) }, stranger)).rejects.toThrow('offline')
    await releaseDevice(phone)
    expect(await phone.meta.count()).toBe(0)
    await syncAs(phone)
    expect((await accounts.pull(user, 0, 10)).map(({ id }) => id)).toEqual(['AB'])

    const tablet = device()
    await claimDevice(tablet, user)
    await tablet.setMeta('cursor', 1)
    await releaseDevice(tablet)
    expect(await tablet.getMeta('owner')).toBe(user)
    expect(await tablet.getMeta('loggedOut')).toBe(true)
  })

  const offline = () => Promise.reject(new Error('offline'))
  /** The exchange stops after the first page; what is asked before it gets through. */
  const onePage = (remote: Remote): Remote => {
    let pages = 0
    return { ...remote, pull: async (after, limit) => (after > 0 && ++pages > 1 ? offline() : remote.pull(after, limit)) }
  }
  /** An account with letters, and a phone that got them just before the connection was lost. */
  const interrupted = async () => {
    const [laptop, phone] = [device(), device()]
    await laptop.save('setting', setting('letters', 'account'))
    await syncAs(laptop)
    await claimDevice(phone, user, '', true)
    await expect(sync(phone, onePage(accounts.remote(user)), user)).rejects.toThrow('offline')
    expect(await settings(phone)).toEqual({ letters: 'account' })
    await releaseDevice(phone)
    setTime(Date.now() + 1000)
    return phone
  }

  test('letters changed after an interrupted login do not hide the ones in the account', async () => {
    const phone = await interrupted()
    await phone.save('setting', setting('letters', 'unfinished'))
    await claimDevice(phone, user, '', true)
    await sync(phone, accounts.remote(user), user)
    expect(await settings(phone)).toEqual({ letters: 'account' })
  })

  test('a backup without letters, restored after such a change, does not hide them either', async () => {
    const old = device()
    await old.save('setting', setting('showPositions', true))
    const backup = parseBackup(JSON.stringify(await createBackup(old)))
    const phone = await interrupted()
    await phone.save('setting', setting('letters', 'unfinished'))
    await restoreOnFirstStart(phone, backup)
    await claimDevice(phone, user)
    await sync(phone, accounts.remote(user), user)
    expect(await settings(phone)).toEqual({ letters: 'account', showPositions: true })
  })

  test('letters of a setup finished after interrupted logins stay', async () => {
    const phone = await interrupted()
    await claimDevice(phone, user, '', true)
    await expect(sync(phone, { ...accounts.remote(user), pull: offline }, user)).rejects.toThrow('offline')
    await releaseDevice(phone)
    await phone.save('setting', setting('letters', 'finished'))
    await claimDevice(phone, user)
    await sync(phone, accounts.remote(user), user)
    expect(await settings(phone)).toEqual({ letters: 'finished' })
  })

  test.each(['nothing more', 'the answer', 'another login'])('a backup wins over letters that an unfinished setup has sent (lost: %s)', async (lost) => {
    const [backup, phone, laptop] = [await backupWith('mine'), device(), device()]
    await phone.save('setting', setting('letters', 'unfinished'))
    await claimDevice(phone, user, '', true)
    const remote = accounts.remote(user)
    let isSent = false
    const failing: Remote = {
      push: async (changes) => {
        await remote.push(changes)
        isSent = true
        if (lost === 'the answer') await offline()
      },
      pull: (after, limit) => (isSent ? offline() : remote.pull(after, limit)),
    }
    await expect(sync(phone, failing, user)).rejects.toThrow('offline')
    if (lost === 'another login') {
      await claimDevice(phone, user, '', true)
      await expect(sync(phone, failing, user)).rejects.toThrow('offline')
    }
    expect(await restoreOnFirstStart(phone, backup)).toBe(true)
    await syncAs(phone)
    await syncAs(laptop)
    for (const db of [phone, laptop]) expect(await settings(db)).toEqual({ letters: 'mine' })
  })

  test('settings of a restored backup are not taken for those of the setup', async () => {
    const [backup, laptop, phone] = [await backupWith('mine'), device(), device()]
    await put(laptop, { EF: 'added' })
    await syncAs(laptop)
    await claimDevice(phone, user, '', true)
    await restoreOnFirstStart(phone, backup)
    await sync(phone, accounts.remote(user), user)
    expect(await settings(phone)).toEqual({ letters: 'mine' })
  })

  test('an account where everything was deleted counts as empty', async () => {
    const [laptop, phone] = [device(), device()]
    await put(laptop, { AB: 'abbey' })
    await laptop.remove('pair', ['AB'])
    await syncAs(laptop)
    await phone.save('setting', setting('letters', 'mine'))
    await claimDevice(phone, user, '', true)
    await sync(phone, accounts.remote(user), user)
    expect(await settings(phone)).toEqual({ letters: 'mine' })
    expect(await phone.getMeta('firstStart')).toBe('own')
  })

  test('methods merged with those of the account tie the device to it', async () => {
    const [laptop, phone] = [device(), device()]
    await laptop.saveFirst('setting', setting('active', { edge: 'm2' }))
    await syncAs(laptop)
    await phone.saveFirst('setting', setting('active', { corner: 'orozco' }))
    await claimDevice(phone, user)
    await expect(sync(phone, { ...accounts.remote(user), push: offline }, user)).rejects.toThrow('offline')
    expect(await settings(phone)).toMatchObject({ active: { edge: 'm2', corner: 'orozco' } })
    await releaseDevice(phone)
    expect(await phone.getMeta('owner')).toBe(user)
  })

  test('refuses files that are not valid backups', () => {
    const backup = { app: 'blind-learner', schemaVersion: 1, exportedAt: '', records: [] as unknown[] }
    const code = (value: unknown) => {
      try {
        parseBackup(typeof value === 'string' ? value : JSON.stringify(value))
      } catch (error) {
        return (error as { code?: string }).code
      }
      return 'accepted'
    }
    expect(code(backup)).toBe('accepted')
    expect(code('{broken')).toBe('not-a-backup')
    expect(code(null)).toBe('not-a-backup')
    expect(code({ ...backup, app: 'other' })).toBe('not-a-backup')
    expect(code({ ...backup, schemaVersion: 2 })).toBe('newer-version')
    const record = { kind: 'pair', id: 'AB', data: 'x', updatedAt: 1 }
    expect(code({ ...backup, records: [record] })).toBe('accepted')
    for (const broken of [{ kind: 'a b' }, { id: '' }, { data: null }, { updatedAt: 'now' }]) {
      expect(code({ ...backup, records: [record, { ...record, ...broken }] })).toBe('not-a-backup')
    }
  })
})
