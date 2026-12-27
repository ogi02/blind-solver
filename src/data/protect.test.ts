import { afterEach, describe, expect, test, vi } from 'vitest'
import { DEFAULT_DEVICE_SETTINGS, parseDeviceSettings } from '../settings/schema'
import { createLocalStore } from '../settings/store'
import { createBackup, parseBackup, restoreBackup } from './backup'
import { Database } from './db'
import { backupDueAt, hasRealData, needsBackupReminder, persistStorage, REMIND_MS, watchRealData } from './protect'

let count = 0
const open: Database[] = []
const cleanups: (() => void)[] = []
const database = () => {
  const db = new Database(`protect-${++count}`)
  open.push(db)
  return db
}
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
  for (const db of open.splice(0)) db.close()
  localStorage.clear()
})

const fakeStorage = (persisted: () => Promise<boolean>, persist: () => Promise<boolean> = async () => true) =>
  ({ persisted: vi.fn(persisted), persist: vi.fn(persist) }) as unknown as StorageManager & {
    persisted: ReturnType<typeof vi.fn>
    persist: ReturnType<typeof vi.fn>
  }

describe('persistent storage', () => {
  test('does nothing without the API', async () => {
    await expect(persistStorage(undefined)).resolves.toBeUndefined()
    await expect(persistStorage({} as StorageManager)).resolves.toBeUndefined()
  })

  test('asks only when the storage is not persistent yet', async () => {
    const already = fakeStorage(async () => true)
    await persistStorage(already)
    expect(already.persist).not.toHaveBeenCalled()
    const notYet = fakeStorage(async () => false)
    await persistStorage(notYet)
    expect(notYet.persist).toHaveBeenCalledOnce()
  })

  test('accepts a refusal', async () => {
    const refused = fakeStorage(async () => false, async () => false)
    await expect(persistStorage(refused)).resolves.toBeUndefined()
    expect(refused.persist).toHaveBeenCalledOnce()
  })

  test('never throws', async () => {
    const broken = fakeStorage(
      async () => false,
      async () => {
        throw new Error('not allowed')
      },
    )
    await expect(persistStorage(broken)).resolves.toBeUndefined()
    const brokenCheck = fakeStorage(async () => {
      throw new Error('not allowed')
    })
    await expect(persistStorage(brokenCheck)).resolves.toBeUndefined()
  })
})

describe('real data', () => {
  test('settings and lesson progress do not count; the first pair does, once per device', async () => {
    const db = database()
    const device = createLocalStore('protect-device', parseDeviceSettings)
    const storage = fakeStorage(async () => false)
    cleanups.push(watchRealData(db, device, storage))
    await db.save('setting', [{ id: 'sliceStyle', data: '2R' }])
    await db.save('lesson', [{ id: 'edge/m2', data: 2 }])
    // A deletion that came from another device.
    await db.remove('pair', ['AB'])
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(device.get().dataSince).toBeNull()
    expect(storage.persist).not.toHaveBeenCalled()

    const before = Date.now()
    await db.save('pair', [{ id: 'AC', data: { word: 'acid' } }])
    await vi.waitFor(() => expect(device.get().dataSince).toBeGreaterThanOrEqual(before))
    await vi.waitFor(() => expect(storage.persist).toHaveBeenCalledOnce())
    const { dataSince } = device.get()
    await db.save('reviewLog', [{ id: 'x', data: {} }])
    await new Promise((resolve) => setTimeout(resolve, 50))

    // Opened again, with the attempt remembered.
    cleanups.push(watchRealData(db, createLocalStore('protect-device', parseDeviceSettings), storage))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(storage.persist).toHaveBeenCalledOnce()
    expect(device.get().dataSince).toBe(dataSince)
  })

  test.each(['alg', 'reviewLog'] as const)('%s counts', async (kind) => {
    const db = database()
    const device = createLocalStore('protect-device', parseDeviceSettings)
    cleanups.push(watchRealData(db, device, undefined))
    await db.save(kind, [{ id: 'x', data: {} }])
    await vi.waitFor(() => expect(device.get()).toMatchObject({ persistAsked: true, dataSince: expect.any(Number) }))
  })
})

describe('data of the old alg trainer (#99)', () => {
  const review = (card: string) => ({ id: `${card}/1000/abc`, data: { card, answer: "R U R'", grade: 1, at: 1000 } })

  test('its lists and grades are not real data, the reviews of letter pairs are', async () => {
    const db = database()
    await db.save('algList', [{ id: 'x', data: { deck: 'edge/op', name: 'Mix-ups', cases: ['L'] } }])
    await db.save('reviewLog', [review('alg/op:edge:L'), review('drill/alg/op:edge:L')])
    expect(await hasRealData(db)).toBe(false)
    await db.save('reviewLog', [review('pair/AB')])
    expect(await hasRealData(db)).toBe(true)
  })

  test('it stays in backups and comes back from them as it was', async () => {
    const db = database()
    await db.save('algList', [{ id: 'x', data: { deck: 'edge/op', name: 'Mix-ups', cases: ['L'] } }])
    await db.save('reviewLog', [review('alg/op:edge:L')])
    const backup = parseBackup(JSON.stringify(await createBackup(db)))
    const other = database()
    await restoreBackup(other, backup, 'merge')
    for (const kind of ['algList', 'reviewLog'] as const) {
      const [before] = await db.list(kind)
      expect(await other.list(kind)).toMatchObject([{ id: before.id, data: before.data, updatedAt: before.updatedAt }])
    }
  })
})

test('no real data any more: no date, so no reminder; persistent storage is not asked again', async () => {
  const db = database()
  const device = createLocalStore('protect-device', parseDeviceSettings)
  const storage = fakeStorage(async () => false)
  cleanups.push(watchRealData(db, device, storage))
  await db.save('pair', [{ id: 'AB', data: { word: 'abbey' } }])
  await vi.waitFor(() => expect(device.get().dataSince).not.toBeNull())
  device.set((s) => ({ ...s, dataSince: Date.now() - 40 * 86_400_000 }))
  await db.remove('pair', ['AB'])
  await vi.waitFor(() => expect(device.get().dataSince).toBeNull())
  expect(device.get().persistAsked).toBe(true)
  expect(needsBackupReminder(device.get(), null, Date.now())).toBe(false)
  await db.save('alg', [{ id: 'x', data: {} }])
  await vi.waitFor(() => expect(device.get().dataSince).not.toBeNull())
  expect(storage.persist).toHaveBeenCalledOnce()
})

test('a device with an old date but no data, such as after a wipe, forgets the date', async () => {
  const db = database()
  const device = createLocalStore('protect-device', parseDeviceSettings)
  device.set((s) => ({ ...s, dataSince: 1000, persistAsked: true }))
  cleanups.push(watchRealData(db, device, undefined))
  await vi.waitFor(() => expect(device.get().dataSince).toBeNull())
})

describe('backup reminder', () => {
  const day = 86_400_000
  const settings = (changes: Partial<typeof DEFAULT_DEVICE_SETTINGS>) => ({ ...DEFAULT_DEVICE_SETTINGS, ...changes })

  test('30 days after the later of the first data, the last backup and the last dismissal', () => {
    expect(REMIND_MS).toBe(30 * day)
    expect(backupDueAt(settings({}))).toBeNull()
    expect(backupDueAt(settings({ dataSince: 1000 }))).toBe(1000 + 30 * day)
    expect(backupDueAt(settings({ dataSince: 1000, lastExportAt: 5000 }))).toBe(5000 + 30 * day)
    expect(backupDueAt(settings({ dataSince: 9000, lastExportAt: 5000 }))).toBe(9000 + 30 * day)
    expect(backupDueAt(settings({ dataSince: 1000, lastExportAt: 5000, backupDismissedAt: 7000 }))).toBe(7000 + 30 * day)
  })

  test('only without an account, an expired one included', () => {
    const due = settings({ dataSince: 1000 })
    const now = 1000 + 30 * day
    expect(needsBackupReminder(due, null, now)).toBe(true)
    expect(needsBackupReminder(due, null, now - 1)).toBe(false)
    expect(needsBackupReminder(due, 'cuber@example.com', now)).toBe(false)
    expect(needsBackupReminder(settings({}), null, now)).toBe(false)
  })
})
