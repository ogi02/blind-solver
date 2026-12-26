// @vitest-environment node
import { afterEach, beforeAll, expect, test } from 'vitest'
import { createBackup, parseBackup, restoreBackup } from '../data/backup'
import { Database } from '../data/db'
import { claimDevice, sync } from '../sync/engine'
import { createFakeAccounts, type FakeAccounts } from '../test/fakeAccount'
import { finishSolve, progressOf, savePlace } from './progress'

let accounts: FakeAccounts
beforeAll(async () => {
  accounts = await createFakeAccounts()
}, 30_000)

let count = 0
const open: Database[] = []
const device = () => {
  const db = new Database(`solves-${++count}`)
  open.push(db)
  return db
}
afterEach(() => {
  for (const db of open.splice(0)) db.close()
})
const read = async (db: Database, number: number) => progressOf(await db.list('lesson'), number)
const PLACE = { part: 'solveEdges', letter: 4, more: 0 } as const

test('a place saved later on another device does not take the finished mark away', async () => {
  const user = crypto.randomUUID()
  await accounts.addUser(user)
  const [phone, laptop] = [device(), device()]
  const syncAll = async () => {
    for (const db of [phone, laptop, phone]) {
      await claimDevice(db, user)
      await sync(db, accounts.remote(user), user)
    }
  }
  await savePlace(phone, 1, { part: 'cornerMemo', letter: 2, more: 0 })
  await syncAll()
  expect(await read(laptop, 1)).toEqual({ isFinished: false, place: { part: 'cornerMemo', letter: 2, more: 0 } })
  // Both go on without a connection.
  await finishSolve(phone, 1)
  await savePlace(laptop, 1, PLACE)
  await syncAll()
  for (const db of [phone, laptop]) expect(await read(db, 1)).toEqual({ isFinished: true, place: PLACE })
  // Solve 10 has another record than solve 1.
  expect(await read(phone, 10)).toEqual({ isFinished: false, place: undefined })
})

test('the backup has the place and the mark', async () => {
  const [phone, fresh] = [device(), device()]
  await savePlace(phone, 2, PLACE)
  await finishSolve(phone, 3)
  await restoreBackup(fresh, parseBackup(JSON.stringify(await createBackup(phone))), 'merge')
  expect(await read(fresh, 2)).toEqual({ isFinished: false, place: PLACE })
  expect(await read(fresh, 3)).toEqual({ isFinished: true, place: undefined })
})
