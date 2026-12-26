// @vitest-environment node
import { afterEach, beforeAll, describe, expect, test } from 'vitest'
import { createBackup, parseBackup, restoreBackup } from '../data/backup'
import { Database } from '../data/db'
import { hasRealData } from '../data/protect'
import { claimDevice, sync } from '../sync/engine'
import { createFakeAccounts, type FakeAccounts } from '../test/fakeAccount'
import { getLesson } from './lesson'
import { chapterId, finishChapter } from './progress'
import { closeCard, countStages, currentStage, setStageDone, STAGES, START, startCard, STAGES_CHAPTER } from './start'

const chapters = getLesson(START, 'en')!.chapters
const ids = chapters.map(({ id }) => id)
let accounts: FakeAccounts
beforeAll(async () => {
  accounts = await createFakeAccounts()
}, 30_000)

let count = 0
const open: Database[] = []
const device = () => {
  const db = new Database(`start-${++count}`)
  open.push(db)
  return db
}
afterEach(() => {
  for (const db of open.splice(0)) db.close()
})
const finishedOn = async (db: Database) => new Set((await db.list('lesson')).map(({ id }) => id))
const cardOn = async (db: Database) => startCard(await finishedOn(db), ids)

test('the guide has the five chapters, and the stages that the app knows', () => {
  expect(ids).toEqual(['idea', 'memo', STAGES_CHAPTER, 'fails', 'next'])
  const items = chapters[2].blocks.flatMap((block) => (block.kind === 'stages' ? block.items : []))
  expect(items.map(({ id }) => id)).toEqual(STAGES)
})

describe('the card on Home', () => {
  const card = (...names: string[]) => startCard(new Set(names.map((name) => chapterId(START, name))), ids)
  test('goes from the guide to the next chapter to the current stage', () => {
    expect(card()).toEqual({ kind: 'new' })
    expect(startCard(new Set(['edge/op/idea']), ids)).toEqual({ kind: 'new' })
    expect(card('idea')).toEqual({ kind: 'chapter', chapter: 'memo' })
    expect(card('idea', 'memo')).toEqual({ kind: 'stage', stage: 'edges' })
    expect(card(...ids)).toEqual({ kind: 'stage', stage: 'edges' })
    // A tick is enough.
    expect(card('stage-edges')).toEqual({ kind: 'stage', stage: 'edgesBlind' })
    // The first one that is not ticked.
    expect(card('stage-edges', 'stage-corners')).toEqual({ kind: 'stage', stage: 'edgesBlind' })
  })

  test('goes away when it is closed or every stage is done, and undoing a tick brings it back only if it was not closed', async () => {
    const db = device()
    for (const stage of STAGES) await setStageDone(db, stage, true)
    expect(await cardOn(db)).toBeNull()
    await setStageDone(db, 'corners', false)
    expect(await cardOn(db)).toEqual({ kind: 'stage', stage: 'corners' })
    await closeCard(db)
    expect(await cardOn(db)).toBeNull()
    await setStageDone(db, 'edges', false)
    expect(await cardOn(db)).toBeNull()
  })
})

test('ticks, undone ticks, chapters and the closed card reach a second device', async () => {
  const user = crypto.randomUUID()
  await accounts.addUser(user)
  const [phone, laptop] = [device(), device()]
  const syncAll = async () => {
    for (const db of [phone, laptop, phone]) {
      await claimDevice(db, user)
      await sync(db, accounts.remote(user), user)
    }
  }
  await finishChapter(phone, START, 'idea')
  await setStageDone(phone, 'edges', true)
  await setStageDone(phone, 'edgesBlind', true)
  await syncAll()
  expect(countStages(await finishedOn(laptop))).toBe(2)
  expect(await cardOn(laptop)).toEqual({ kind: 'stage', stage: 'corners' })
  await setStageDone(laptop, 'edges', false)
  await syncAll()
  expect(currentStage(await finishedOn(phone))).toBe('edges')
  await closeCard(laptop)
  await syncAll()
  expect(await cardOn(phone)).toBeNull()
  expect(await finishedOn(phone)).toEqual(await finishedOn(laptop))
})

test('the chapters of the multiblind guide reach a second device, and survive a restore', async () => {
  const guide = getLesson('multiblind', 'en')!.chapters.map(({ id }) => id)
  expect(guide).toEqual(['rules', 'palace', 'cubes', 'solving'])
  const user = crypto.randomUUID()
  await accounts.addUser(user)
  const [phone, laptop, fresh] = [device(), device(), device()]
  for (const chapter of guide) await finishChapter(phone, 'multiblind', chapter)
  for (const db of [phone, laptop]) {
    await claimDevice(db, user)
    await sync(db, accounts.remote(user), user)
  }
  const finished = new Set(guide.map((chapter) => chapterId('multiblind', chapter)))
  expect(await finishedOn(laptop)).toEqual(finished)
  await restoreBackup(fresh, parseBackup(JSON.stringify(await createBackup(phone))), 'merge')
  expect(await finishedOn(fresh)).toEqual(finished)
})

test('a restore brings back the ticks, the undone ones and the closed card', async () => {
  const [phone, fresh] = [device(), device()]
  await finishChapter(phone, START, 'idea')
  await setStageDone(phone, 'edges', true)
  await setStageDone(phone, 'corners', true)
  await setStageDone(phone, 'corners', false)
  await closeCard(phone)
  const before = await finishedOn(phone)
  const file = JSON.stringify(await createBackup(phone))
  await restoreBackup(fresh, parseBackup(file), 'merge')
  expect(await finishedOn(fresh)).toEqual(before)
  expect(await cardOn(fresh)).toBeNull()
  await setStageDone(phone, 'corners', true)
  await restoreBackup(phone, parseBackup(file), 'replace')
  expect(await finishedOn(phone)).toEqual(before)
})

test('none of it counts as real data', async () => {
  const db = device()
  await finishChapter(db, START, 'idea')
  await setStageDone(db, 'edges', true)
  await closeCard(db)
  expect(await hasRealData(db)).toBe(false)
})
