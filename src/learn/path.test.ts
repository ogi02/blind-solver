// @vitest-environment node
import { afterEach, beforeAll, describe, expect, test } from 'vitest'
import { createBackup, parseBackup, restoreBackup } from '../data/backup'
import { Database } from '../data/db'
import { hasRealData } from '../data/protect'
import { finishSolve } from '../solves/progress'
import { SOLVES } from '../solves/solves'
import { claimDevice, sync } from '../sync/engine'
import { createFakeAccounts, type FakeAccounts } from '../test/fakeAccount'
import { getLesson } from './lesson'
import {
  closeCard, continueCard, currentStep, isStageDone, oldGuideAddress, passStep, PRACTICE, resumeAddress, setStageDone, STAGE_EVENTS, stepProgress, STEPS, TEXTS,
  type Stage, type Step, type TextStep,
} from './path'
import { chapterId, finishChapter } from './progress'

let accounts: FakeAccounts
beforeAll(async () => {
  accounts = await createFakeAccounts()
}, 30_000)

let count = 0
const open: Database[] = []
const device = () => {
  const db = new Database(`path-${++count}`)
  open.push(db)
  return db
}
afterEach(() => {
  for (const db of open.splice(0)) db.close()
})
const finishedOn = async (db: Database) => new Set((await db.list('lesson')).map(({ id }) => id))
const stepOn = async (db: Database) => continueCard(await finishedOn(db))?.step ?? null

const lessonChapters = (name: string) => getLesson(name, 'en')!.chapters.map(({ id }) => chapterId(name, id))
const EDGES = lessonChapters('edge/op')
const CORNERS = lessonChapters('corner/op')
/** What the guide "Start here" stored before there was a path. */
const GUIDE = ['idea', 'memo', 'first', 'fails', 'next'].map((id) => `start/${id}`)
const ticks = (...stages: string[]) => stages.map((stage) => `start/stage-${stage}`)
const passed = (...steps: Step[]) => steps.map((step) => `path/${step}`)
const set = (...ids: (string | string[])[]) => new Set(ids.flat())
const until = (step: Step) => passed(...STEPS.slice(0, STEPS.indexOf(step)))

describe('the texts', () => {
  test('every step has its practice, in a lesson only when it is part of the path', () => {
    for (const step of Object.keys(TEXTS) as TextStep[]) {
      for (const language of ['en', 'bg']) {
        const { all, chapters } = getLesson(TEXTS[step].content, language)!
        const stagesIn = (list: typeof all) => list.flatMap(({ blocks }) => blocks.flatMap((block) => (block.kind === 'stages' ? block.items.map(({ id }) => id) : [])))
        expect(stagesIn(all)).toEqual(PRACTICE[step] ?? [])
        expect(stagesIn(chapters)).toEqual([])
      }
    }
    expect(Object.values(PRACTICE).flat()).toEqual(Object.keys(STAGE_EVENTS))
    expect(getLesson('first', 'en')!.all.map(({ id }) => id)).toEqual(['practice', 'fails'])
    expect(getLesson('corner/op', 'en')!.all.at(-1)!.id).toBe('practice')
    expect(getLesson('edge/op', 'en')!.all.at(-1)!.id).toBe('practice')
  })

  test('the three texts that share the progress of "Start here" have no chapter twice', () => {
    const ids = (Object.keys(TEXTS) as TextStep[]).flatMap((step) => getLesson(TEXTS[step].content, 'en')!.all.map(({ id }) => chapterId(TEXTS[step].name, id)))
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('the current step', () => {
  test('of someone who goes from step to step with "Next", also with open practice', () => {
    expect(continueCard(set())).toEqual({ step: 'start', isNew: true })
    expect(continueCard(set('start/idea'))).toEqual({ step: 'start', isNew: false })
    for (const [index, step] of STEPS.entries()) {
      expect(currentStep(set(passed(...STEPS.slice(0, index)))), step).toBe(step)
    }
    expect(currentStep(set(passed(...STEPS)))).toBeNull()
    expect(continueCard(set(passed(...STEPS)))).toBeNull()
  })

  test('stays where the learner is reading, and is not moved by a look at a later step', () => {
    expect(currentStep(set('corner/op/idea'))).toBe('corners')
    expect(currentStep(set(until('corners'), 'corner/op/idea', 'solves/1'))).toBe('corners')
    expect(currentStep(set(until('corners'), 'corner/op/idea', 'start/fails'))).toBe('corners')
    // Reading an earlier step again does not go back.
    expect(currentStep(set(until('solves'), 'start/idea', 'path/start'))).toBe('solves')
    // Only the last step is left after the first blind solve.
    expect(currentStep(set(until('first'), ticks('whole', 'wholeBlind')))).toBe('next')
  })

  test('of someone who started before there was a path', () => {
    // Only the guide.
    expect(currentStep(set(GUIDE.slice(0, 1)))).toBe('start')
    expect(currentStep(set(GUIDE))).toBe('letters')
    // In the lesson on edges, which came first.
    expect(currentStep(set(GUIDE, EDGES.slice(0, 3)))).toBe('edges')
    expect(currentStep(set(EDGES, ticks('edges')))).toBe('edges')
    expect(currentStep(set(EDGES, ticks('edges', 'edgesBlind')))).toBe('corners')
    // A tick says more than chapters that were not read.
    expect(currentStep(set(ticks('edges', 'edgesBlind', 'corners')))).toBe('solves')
    expect(currentStep(set(ticks('whole')))).toBe('first')
    expect(currentStep(set(EDGES, CORNERS, 'solves/1-place'))).toBe('corners')
  })

  test('of someone who had solved a cube blindfolded before: none, whatever they look up', () => {
    const done = [...ticks('edges', 'edgesBlind', 'corners', 'whole', 'wholeBlind')]
    expect(currentStep(set(done))).toBeNull()
    expect(currentStep(set(ticks('wholeBlind'), EDGES.slice(0, 2)))).toBeNull()
    expect(currentStep(set(done, passed('letters', 'notation')))).toBeNull()
  })
})

test('a step is finished once its chapters are read and its practice is done', () => {
  expect(stepProgress(set(CORNERS), 'corners')).toMatchObject({ isFinished: false, practice: { done: 0, total: 2 } })
  expect(stepProgress(set(CORNERS, passed('corners')), 'corners')).toMatchObject({ isPassed: true, isFinished: false })
  // The old tick counts for both.
  expect(stepProgress(set(CORNERS, ticks('corners')), 'corners')).toMatchObject({ isFinished: true, practice: { done: 2 } })
  expect(stepProgress(set('solves/1', 'solves/2-place'), 'solves')).toMatchObject({ isFinished: false, parts: { done: 1, total: 10 } })
  expect(stepProgress(set(SOLVES.map((_, index) => `solves/${index + 1}`)), 'solves').isFinished).toBe(true)
  expect(stepProgress(set(passed('notation')), 'notation').isFinished).toBe(true)
  expect(stepProgress(set(), 'letters').isFinished).toBe(false)
})

test('a step goes on where the reader stopped', () => {
  expect(resumeAddress(set(), 'corners')).toBe('/learn/path/corners?chapter=idea')
  expect(resumeAddress(set(CORNERS.slice(0, 2)), 'corners')).toBe('/learn/path/corners?chapter=setups')
  expect(resumeAddress(set(CORNERS), 'corners')).toBe('/learn/path/corners?chapter=practice')
  expect(resumeAddress(set(CORNERS, ticks('corners')), 'corners')).toBe('/learn/path/corners?chapter=idea')
  // Practice left open with "Next", then the rest, then the practice again.
  expect(resumeAddress(set('start/practice'), 'first')).toBe('/learn/path/first?chapter=fails')
  expect(resumeAddress(set('start/practice', 'start/fails'), 'first')).toBe('/learn/path/first?chapter=practice')
  expect(resumeAddress(set(), 'letters')).toBe('/learn/path/letters')
})

test('the addresses of the old guide lead to the matching step', () => {
  const to = (chapter: string | null, stage: string | null = null, finished = set()) => oldGuideAddress(chapter, stage, finished)
  expect(to(null)).toBe('/learn/path/start')
  expect(to('idea')).toBe('/learn/path/start?chapter=idea')
  expect(to('memo')).toBe('/learn/path/start?chapter=memo')
  expect(to('fails')).toBe('/learn/path/first?chapter=fails')
  expect(to('next')).toBe('/learn/path/next?chapter=next')
  expect(to('first', 'edgesBlind')).toBe('/learn/path/edges?chapter=practice&stage=edgesBlind')
  expect(to('first', 'corners')).toBe('/learn/path/corners?chapter=practice&stage=cornersOpen')
  expect(to('first', 'whole')).toBe('/learn/path/first?chapter=practice&stage=whole')
  expect(to('first')).toBe('/learn/path/corners?chapter=practice')
  expect(to('first', null, set(ticks('corners', 'edges')))).toBe('/learn/path/edges?chapter=practice')
  expect(to('first', 'nothing', set(ticks('corners', 'edges', 'edgesBlind', 'whole', 'wholeBlind')))).toBe('/learn/path/first?chapter=practice')
})

test('undoing one half of the old corners tick keeps the other', async () => {
  const db = device()
  await db.save('lesson', [{ id: 'start/stage-corners', data: true }])
  const done = async () => (Object.keys(STAGE_EVENTS) as Stage[]).filter((stage) => finished.has(stage))
  let finished = new Set<string>()
  const read = async () => {
    const ids = await finishedOn(db)
    finished = new Set((Object.keys(STAGE_EVENTS) as Stage[]).filter((stage) => isStageDone(ids, stage)))
    return done()
  }
  expect(await read()).toEqual(['cornersOpen', 'cornersBlind'])
  await setStageDone(db, 'cornersBlind', false)
  expect(await read()).toEqual(['cornersOpen'])
  await setStageDone(db, 'cornersOpen', false)
  expect(await read()).toEqual([])
  await setStageDone(db, 'cornersBlind', true)
  expect(await read()).toEqual(['cornersBlind'])
})

test('the card stays closed for people who closed the old one, and a tick that is undone does not bring it back', async () => {
  const db = device()
  for (const stage of ['edges', 'edgesBlind', 'whole', 'wholeBlind'] as const) await setStageDone(db, stage, true)
  expect(await stepOn(db)).toBeNull()
  await setStageDone(db, 'wholeBlind', false)
  expect(await stepOn(db)).toBe('first')
  await closeCard(db)
  expect(await finishedOn(db)).toContain('start/closed')
  expect(await stepOn(db)).toBeNull()
  await setStageDone(db, 'edges', false)
  expect(await stepOn(db)).toBeNull()
})

test('steps, ticks, undone ticks, chapters and the closed card reach a second device', async () => {
  const user = crypto.randomUUID()
  await accounts.addUser(user)
  const [phone, laptop] = [device(), device()]
  const syncAll = async () => {
    for (const db of [phone, laptop, phone]) {
      await claimDevice(db, user)
      await sync(db, accounts.remote(user), user)
    }
  }
  // As an app from before the path stores it.
  await phone.save('lesson', [{ id: 'start/stage-corners', data: true }])
  await finishChapter(phone, 'start', 'idea')
  await syncAll()
  expect(stepProgress(await finishedOn(laptop), 'corners').practice.done).toBe(2)
  await setStageDone(laptop, 'cornersOpen', false)
  await passStep(laptop, 'corners', 'practice')
  await syncAll()
  expect(stepProgress(await finishedOn(phone), 'corners')).toMatchObject({ isPassed: true, practice: { done: 1 } })
  expect(await finishedOn(phone)).toContain('corner/op/practice')
  expect(await stepOn(phone)).toBe('edges')
  await closeCard(laptop)
  await syncAll()
  expect(await stepOn(phone)).toBeNull()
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

test('a restore brings back the steps, the ticks, the undone ones and the closed card', async () => {
  const [phone, fresh] = [device(), device()]
  await passStep(phone, 'start', 'idea')
  await setStageDone(phone, 'edges', true)
  await setStageDone(phone, 'cornersOpen', true)
  await setStageDone(phone, 'cornersOpen', false)
  await closeCard(phone)
  const before = await finishedOn(phone)
  expect([...before].sort()).toEqual(['path/start', 'start/closed', 'start/idea', 'start/stage-edges'])
  const file = JSON.stringify(await createBackup(phone))
  await restoreBackup(fresh, parseBackup(file), 'merge')
  expect(await finishedOn(fresh)).toEqual(before)
  expect(await stepOn(fresh)).toBeNull()
  await setStageDone(phone, 'cornersOpen', true)
  await restoreBackup(phone, parseBackup(file), 'replace')
  expect(await finishedOn(phone)).toEqual(before)
})

test('none of it counts as real data', async () => {
  const db = device()
  await passStep(db, 'start', 'idea')
  await setStageDone(db, 'edges', true)
  await finishSolve(db, 1)
  await closeCard(db)
  expect(await hasRealData(db)).toBe(false)
})
