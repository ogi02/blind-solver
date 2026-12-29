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
  closeCard, continueCard, currentStep, FAILS, isStageDone, oldGuideAddress, passStep, PRACTICE, reopenCard, resumeAddress, setStageDone, STAGE_EVENTS, stepAfter, stepProgress, STEPS, TEXTS,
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
const oldOn = async (db: Database) => new Set((await db.list('lesson')).flatMap(({ id, data }) => (data === true ? [id] : [])))
const stepOn = async (db: Database) => continueCard(await finishedOn(db), await oldOn(db))?.step ?? null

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
    expect(getLesson('first', 'en')!.all.map(({ id }) => id)).toEqual(['practice'])
    expect(getLesson('corner/op', 'en')!.all.at(-1)!.id).toBe('practice')
    expect(getLesson('edge/op', 'en')!.all.at(-1)!.id).toBe('practice')
  })

  test('nothing stands between the stages and "Next", so that both are in sight after the last tick', () => {
    for (const step of Object.keys(PRACTICE) as TextStep[]) {
      const { blocks } = getLesson(TEXTS[step].content, 'en')!.all.at(-1)!
      expect(blocks.at(-1)!.kind, step).toBe('stages')
      expect(blocks.filter(({ kind }) => kind === 'more')).toHaveLength(step === 'corners' ? 1 : 0)
    }
  })

  test.each(['en', 'bg'])('link to other pages only at the end: %s', (language) => {
    const linked = [...Object.values(TEXTS).map(({ content }) => content), 'letters', 'notation'].flatMap((name) =>
      getLesson(name, language)!.all.flatMap(({ id, blocks }) => {
        const inside = blocks.flatMap((block) => (block.kind === 'stages' || block.kind === 'failures' ? block.items.flatMap((item) => item.blocks) : block.kind === 'more' ? block.blocks : [block]))
        return inside.some(({ kind }) => kind === 'links') ? [`${name} ${id}`] : []
      }),
    )
    expect(linked).toEqual(['next next'])
  })

  test('the lesson on corners does not need the one on edges: no parity, and no letters of edges', () => {
    // Only to skip it in the trainer (#127).
    const inTrainer = { en: 'something that comes later, such as parity, go on', bg: 'нещо, което идва по-късно, например parity, продължи' }
    for (const [language, word] of [['en', /parity|T-perm/i], ['bg', /parity|T-perm|паритет/i]] as const) {
      const { all, tips } = getLesson('corner/op', language)!
      const whole = JSON.stringify([all, tips]).replaceAll('"parity":""', '')
      expect(whole.split(inTrainer[language])).toHaveLength(2)
      const text = whole.replace(inTrainer[language], '')
      expect(text).not.toMatch(word)
      expect(text).not.toContain('"type":"edge"')
    }
  })

  test('the three texts that share the progress of "Start here" have no chapter twice', () => {
    const ids = (Object.keys(TEXTS) as TextStep[]).flatMap((step) => getLesson(TEXTS[step].content, 'en')!.all.map(({ id }) => chapterId(TEXTS[step].name, id)))
    expect(new Set(ids).size).toBe(ids.length)
  })
})

/** `old`: stored by an app from before the path. `now`: by this one. */
type History = { old?: (string | string[])[]; now?: (string | string[])[] }
const stepOf = ({ old = [], now = [] }: History) => currentStep(set(...old, ...now), set(...old))
const PLACE = 'solves/1-place'
const ALL_SOLVES = SOLVES.map((_, index) => `solves/${index + 1}`)

describe('the current step', () => {
  test.each<[string, History, Step | null]>([
    ['nothing', {}, 'start'],
    ['read the only chapter of step 1', { now: ['start/idea'] }, 'letters'],
    ['looked something up in the OP lessons before the first "Next"', { now: ['edge/op/idea'] }, 'start'],
    ['the same, and read a whole lesson', { now: [EDGES] }, 'start'],
    ['the same after step 1', { now: ['start/idea', EDGES] }, 'letters'],
    ['looked something up, then went on', { now: ['edge/op/idea', passed('start')] }, 'letters'],
    ['and on', { now: ['edge/op/idea', 'corner/op/idea', passed('start', 'letters', 'notation')] }, 'corners'],
    ['skipped Notation', { now: [passed('start', 'letters', 'notation')] }, 'corners'],
    ['in the middle of corners', { now: [until('corners'), CORNERS.slice(0, 3)] }, 'corners'],
    ['corners read, practice open, not left', { now: [until('corners'), CORNERS] }, 'corners'],
    ['practice done, not left', { now: [until('corners'), CORNERS, ticks('cornersOpen', 'cornersBlind')] }, 'edges'],
    ['tried an example solve too early', { now: [until('corners'), PLACE, 'solves/1'] }, 'corners'],
    ['read an earlier step again', { now: [until('solves'), 'start/idea'] }, 'solves'],
    ['half of the example solves', { now: [until('solves'), 'solves/1', 'solves/2'] }, 'solves'],
    ['solved blindfolded', { now: [until('first'), ticks('whole', 'wholeBlind')] }, 'next'],
    ['the end', { now: [passed(...STEPS), 'start/next', ticks('whole', 'wholeBlind')] }, null],
    // Jumps ahead from Learn.
    ['reads in the edges for a while', { now: [passed('start'), EDGES.slice(0, 4)] }, 'letters'],
    ['one half of the practice', { now: [passed('start'), EDGES, ticks('edges')] }, 'letters'],
    ['leaves the corners', { now: [passed('start', 'corners')] }, 'edges'],
    ['leaves the edges without the corners', { now: [passed('start', 'edges')] }, 'corners'],
    ['the same after a look at the corners lesson', { now: [passed('start', 'edges'), 'corner/op/idea'] }, 'corners'],
    ['the same, by practice only', { now: [ticks('edges', 'edgesBlind')] }, 'corners'],
    ['then does the corners', { now: [passed('start', 'edges', 'corners')] }, 'solves'],
    ['or skips them on purpose', { now: [passed('start', 'edges'), PLACE] }, 'solves'],
    ['and leaves the solves', { now: [passed('start', 'edges', 'solves')] }, 'first'],
    // Peeks and returns.
    ["finishes What's next first", { now: [passed('next'), 'start/next'] }, 'start'],
    ['the same in step 4', { now: [until('corners'), passed('next'), 'start/next'] }, 'corners'],
    ['reads "When a solve fails"', { now: ['start/fails'] }, 'start'],
    ["finished What's next first, and is now through with step 7", { now: [until('first'), passed('next'), 'start/next', ticks('whole', 'wholeBlind')] }, null],
    // The first solve holds the card, also for those who left step 7 or the path before it did (#125).
    ['left step 7 without a tick', { now: [until('next')] }, 'first'],
    ['left step 7 with one stage', { now: [until('next'), ticks('whole')] }, 'first'],
    ['left step 7 with only the other stage', { now: [until('next'), ticks('wholeBlind')] }, 'first'],
    ['left step 7 and finished the path without a tick', { now: [passed(...STEPS), 'start/practice', 'start/fails', 'start/next'] }, 'first'],
    ['finished the path with one stage', { now: [passed(...STEPS), ticks('whole')] }, 'first'],
    ['both stages, step 7 not left', { now: [until('first'), ticks('whole', 'wholeBlind')] }, 'next'],
    ['both stages, step 7 left', { now: [until('next'), ticks('whole', 'wholeBlind')] }, 'next'],
    ['opened step 7 early and left it', { now: [until('corners'), passed('first')] }, 'corners'],
    ['opened steps 7 and 8 early and left both', { now: [until('notation'), passed('first', 'next'), 'start/next'] }, 'notation'],
    ['the same without the corners', { now: [passed('start', 'edges', 'first')] }, 'corners'],
    ['solved a whole cube early', { now: [until('corners'), ticks('whole')] }, 'first'],
    ['solved it blindfolded early', { now: [until('corners'), ticks('whole', 'wholeBlind')] }, 'next'],
    ['practice open in the other steps, all left with "Next"', { now: [until('first'), ticks('edges')] }, 'first'],
    // The rule on the corners after the edges stays as it is.
    ['edges done, one corner stage', { now: [ticks('edges', 'edgesBlind', 'cornersOpen')] }, 'corners'],
    ['edges done, an example solve finished', { now: [ticks('edges', 'edgesBlind'), 'solves/1'] }, 'solves'],
    ['edges done, all example solves finished', { now: [ticks('edges', 'edgesBlind'), ALL_SOLVES] }, 'first'],
    ['the same with a closed card, which says nothing about when someone began', { old: ['start/closed'], now: [ticks('edges', 'edgesBlind'), 'solves/1'] }, 'solves'],
  ])('of a new user: %s', (_, history, step) => {
    expect(stepOf(history)).toBe(step)
  })

  test.each<[string, History, Step | null]>([
    ['only its chapter on memorizing read, which is in the lessons now', { old: ['start/memo'] }, 'start'],
    ['its first chapter read', { old: ['start/idea'] }, 'letters'],
    ['guide read', { old: [GUIDE] }, 'letters'],
    ['guide read, edges started', { old: [GUIDE, EDGES.slice(0, 3)] }, 'edges'],
    ['edges read, no guide', { old: [EDGES] }, 'edges'],
    ['one stage of edges', { old: [GUIDE, EDGES, ticks('edges')] }, 'edges'],
    ['edges done, corners not', { old: [GUIDE, EDGES, ticks('edges', 'edgesBlind')] }, 'corners'],
    ['edges done, corners started', { old: [GUIDE, EDGES, CORNERS.slice(0, 2), ticks('edges', 'edgesBlind')] }, 'corners'],
    ['both lessons started', { old: [EDGES, CORNERS, 'solves/1'] }, 'corners'],
    ['three stages', { old: [ticks('edges', 'edgesBlind', 'corners')] }, 'solves'],
    ['three stages and all example solves', { old: [ticks('edges', 'edgesBlind', 'corners'), SOLVES.map((_one, index) => `solves/${index + 1}`)] }, 'first'],
    ['a whole solve', { old: [ticks('whole')] }, 'first'],
    ['everything', { old: [GUIDE, ticks('edges', 'edgesBlind', 'corners', 'whole', 'wholeBlind')] }, null],
    ['only the last stage', { old: [ticks('wholeBlind'), EDGES.slice(0, 2)] }, null],
    ['only the lesson on M2', { old: [lessonChapters('edge/m2')] }, 'start'],
    // And then in this app.
    ['guide read, then a lesson looked up', { old: [GUIDE], now: [EDGES.slice(0, 3)] }, 'letters'],
    ['in the edges, a look at Letters and "Next"', { old: [GUIDE, EDGES.slice(0, 3)], now: [passed('letters', 'notation')] }, 'edges'],
    ['in the edges, then left them', { old: [GUIDE, EDGES.slice(0, 3)], now: [passed('edges')] }, 'corners'],
    ['and then the corners', { old: [GUIDE, EDGES.slice(0, 3)], now: [passed('edges', 'corners')] }, 'solves'],
    ['edges done, then the corners', { old: [ticks('edges', 'edgesBlind')], now: [passed('corners')] }, 'solves'],
    ['guide read, goes to the end', { old: [GUIDE], now: [until('next')] }, 'first'],
    ['guide read, goes to the end and solves', { old: [GUIDE], now: [until('next'), ticks('whole', 'wholeBlind')] }, 'next'],
    ['a whole solve, leaves step 7', { old: [ticks('whole')], now: [passed('first', 'next')] }, 'first'],
    ['a whole solve, then blindfolded', { old: [ticks('whole')], now: [ticks('wholeBlind')] }, 'next'],
    ['the same, and "Finish" before', { old: [ticks('whole')], now: [ticks('wholeBlind'), passed('next')] }, null],
    // After the edges the corners hold the card. Example solves do not count (#125).
    ['edges done, an example solve started', { old: [ticks('edges', 'edgesBlind'), PLACE] }, 'corners'],
    ['edges done, an example solve started now', { old: [ticks('edges', 'edgesBlind')], now: [PLACE] }, 'corners'],
    ['edges done, an example solve finished', { old: [ticks('edges', 'edgesBlind'), 'solves/1'] }, 'corners'],
    ['edges done, all example solves finished', { old: [ticks('edges', 'edgesBlind'), ALL_SOLVES] }, 'corners'],
    ['edges done, all example solves finished now', { old: [ticks('edges', 'edgesBlind')], now: [ALL_SOLVES] }, 'corners'],
    ['only an example solve before, edges now', { old: ['solves/1'], now: [passed('edges')] }, 'corners'],
    ['only the lesson on M2 before, then edges and a solve', { old: [lessonChapters('edge/m2')], now: [ticks('edges', 'edgesBlind'), PLACE] }, 'corners'],
    ['one new corner stage', { old: [ticks('edges', 'edgesBlind')], now: [ticks('cornersOpen'), PLACE] }, 'corners'],
    ['both new corner stages', { old: [ticks('edges', 'edgesBlind')], now: [ticks('cornersOpen', 'cornersBlind')] }, 'solves'],
    ['the single old corner tick', { old: [ticks('edges', 'edgesBlind', 'corners'), PLACE] }, 'solves'],
    ['the corners left, all example solves finished', { old: [ticks('edges', 'edgesBlind'), ALL_SOLVES], now: [passed('corners')] }, 'first'],
    ['step 6 left', { old: [ticks('edges', 'edgesBlind')], now: [passed('solves')] }, 'first'],
    ['step 6 left, its solves finished before', { old: [ticks('edges', 'edgesBlind'), ALL_SOLVES], now: [passed('solves')] }, 'first'],
    ['step 7 left does not count', { old: [ticks('edges', 'edgesBlind')], now: [passed('first', 'next')] }, 'corners'],
    ['a stage of step 7', { old: [ticks('edges', 'edgesBlind')], now: [ticks('whole')] }, 'first'],
    ['the last stage of step 7', { old: [ticks('edges', 'edgesBlind')], now: [ticks('wholeBlind')] }, 'first'],
    ['everything, then looks at steps', { old: [ticks('wholeBlind')], now: [passed('letters', 'corners')] }, null],
  ])('of someone from before the path: %s', (_, history, step) => {
    expect(stepOf(history)).toBe(step)
  })

  test('"Next" always leads to the step of the card, and to the end, from wherever someone was', () => {
    const starts: History[] = [{}, { now: ['edge/op/idea'] }, { now: passed('next') }, { old: [GUIDE] }, { old: [EDGES] }, { old: [ticks('edges', 'edgesBlind')] }, { old: [ticks('corners')] }, { old: [ticks('whole')] }, { now: passed('edges') }, { old: [ticks('edges', 'edgesBlind'), ALL_SOLVES] }, { old: [ticks('edges', 'edgesBlind')], now: [PLACE] }, { old: ['solves/1'] }]
    for (const { old = [], now = [] } of starts) {
      const before = set(...old)
      const finished = set(...old, ...now)
      const seen: (Step | null)[] = []
      for (let step = currentStep(finished, before); step; step = currentStep(finished, before)) {
        expect(seen, `${[...seen]}`).not.toContain(step)
        seen.push(step)
        const next = stepAfter(finished, before, step)
        finished.add(`path/${step}`)
        if (step === 'first') {
          // "Next" leads on, but the card stays until the first solve is done.
          expect(next).toBe('next')
          expect(currentStep(finished, before)).toBe('first')
          for (const id of ticks('whole', 'wholeBlind')) finished.add(id)
        }
        const now = currentStep(finished, before)
        // Whoever has done "What's next" already is at the end.
        if (now) expect(next).toBe(now)
      }
      expect(seen.at(-1)).toBe(now.includes('path/next') ? 'first' : 'next')
    }
  })

  test('"Next" leads to the following step for someone who reads a step again', () => {
    for (const [index, step] of STEPS.entries()) expect(stepAfter(set(passed(...STEPS)), set(), step)).toBe(STEPS[index + 1])
  })

  test.each<[string, History, Step]>([
    ['the whole blindfolded solve before the path', { old: [ticks('wholeBlind')] }, 'corners'],
    ['one stage of step 7', { now: [ticks('whole')] }, 'corners'],
    ['the other one', { now: [ticks('wholeBlind')] }, 'corners'],
    ['the same from before the path', { old: [ticks('whole')] }, 'corners'],
    ['the corners too', { now: [ticks('whole', 'cornersOpen', 'cornersBlind')] }, 'solves'],
    ['left the corners', { old: [ticks('wholeBlind')], now: [passed('corners')] }, 'solves'],
    ['both stages of step 7', { now: [ticks('whole', 'wholeBlind')] }, 'solves'],
    ['an example solve, without the corners', { now: [ticks('whole'), PLACE] }, 'solves'],
  ])('"Next" at the end of the edges, done before: %s', (_, { old = [], now = [] }, next) => {
    expect(stepAfter(set(...old, ...now), set(...old), 'edges')).toBe(next)
  })

  test('the card is for new users only before the first chapter is read', () => {
    expect(continueCard(set(), set())).toEqual({ step: 'start', isNew: true })
    expect(continueCard(set('start/idea'), set())).toEqual({ step: 'letters', isNew: false })
    expect(continueCard(set('start/closed'), set('start/closed'))).toBeNull()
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
  // Step 7 has only its practice, so leaving it does not finish it, whatever an older app has stored.
  const read = ['start/practice', 'start/fails', ...passed('first')]
  expect(stepProgress(set(), 'first').isFinished).toBe(false)
  expect(stepProgress(set(read), 'first')).toMatchObject({ isPassed: true, isFinished: false })
  expect(stepProgress(set(read, ticks('whole')), 'first').isFinished).toBe(false)
  expect(stepProgress(set(ticks('whole', 'wholeBlind')), 'first')).toMatchObject({ isPassed: false, isFinished: true })
})

test('a step goes on where the reader stopped', () => {
  expect(resumeAddress(set(), 'corners')).toBe('/learn/path/corners?chapter=idea')
  expect(resumeAddress(set(CORNERS.slice(0, 2)), 'corners')).toBe('/learn/path/corners?chapter=setups')
  expect(resumeAddress(set(CORNERS), 'corners')).toBe('/learn/path/corners?chapter=practice')
  expect(resumeAddress(set(CORNERS, ticks('corners')), 'corners')).toBe('/learn/path/corners?chapter=idea')
  // It has only its practice. An older app also stores the chapter "When a solve fails".
  for (const read of [[], ['start/practice'], ['start/fails'], ['start/practice', 'start/fails']]) {
    expect(resumeAddress(set(read), 'first')).toBe('/learn/path/first?chapter=practice')
    expect(resumeAddress(set(read, ticks('whole')), 'first')).toBe('/learn/path/first?chapter=practice')
    expect(resumeAddress(set(read, ticks('whole', 'wholeBlind')), 'first')).toBe('/learn/path/first?chapter=practice')
  }
  expect(resumeAddress(set(), 'letters')).toBe('/learn/path/letters')
})

test('the addresses of the old guide lead to the matching step', () => {
  const to = (chapter: string | null, stage: string | null = null, finished = set()) => oldGuideAddress(chapter, stage, finished)
  expect(to(null)).toBe('/learn/path/start')
  expect(to('idea')).toBe('/learn/path/start?chapter=idea')
  expect(to('memo')).toBe('/learn/path/corners?chapter=memo')
  expect(to('fails')).toBe(FAILS)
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

test('undoing one half of the old corners tick is stored completely or not at all (#156)', async () => {
  const db = device()
  await db.save('lesson', [{ id: 'start/stage-corners', data: true }])
  const before = await db.records.toArray()
  db.remove = () => Promise.reject(new DOMException('full', 'QuotaExceededError'))
  await expect(setStageDone(db, 'cornersBlind', false)).rejects.toThrow('full')
  expect(await db.records.toArray()).toEqual(before)
})

test('the card stays closed for people who closed the old one, and a tick that is undone does not bring it back', async () => {
  const db = device()
  await db.save('lesson', ticks('edges', 'edgesBlind', 'whole', 'wholeBlind').map((id) => ({ id, data: true })))
  expect(await stepOn(db)).toBeNull()
  await setStageDone(db, 'wholeBlind', false)
  expect(await stepOn(db)).toBe('first')
  await closeCard(db)
  expect(await finishedOn(db)).toContain('start/closed')
  expect(await stepOn(db)).toBeNull()
  await setStageDone(db, 'edges', false)
  expect(await stepOn(db)).toBeNull()
})

test('a tick of the first solve that is taken back brings the card back to it, unless the card is closed', async () => {
  const db = device()
  for (const step of STEPS) await passStep(db, step)
  expect(await stepOn(db)).toBe('first')
  await setStageDone(db, 'whole', true)
  expect(await stepOn(db)).toBe('first')
  await setStageDone(db, 'wholeBlind', true)
  expect(await stepOn(db)).toBeNull()
  await setStageDone(db, 'whole', false)
  expect(await stepOn(db)).toBe('first')
  await closeCard(db)
  await setStageDone(db, 'wholeBlind', false)
  expect(await stepOn(db)).toBeNull()
  // Learn still marks it.
  expect(currentStep(await finishedOn(db), await oldOn(db))).toBe('first')
  await reopenCard(db)
  expect(await stepOn(db)).toBe('first')
})

test('closing the card and "Undo" reach a second device, also when offline in between', async () => {
  const user = crypto.randomUUID()
  await accounts.addUser(user)
  const [phone, laptop] = [device(), device()]
  const syncOn = async (...all: Database[]) => {
    for (const db of all) {
      await claimDevice(db, user)
      await sync(db, accounts.remote(user), user)
    }
  }
  await passStep(phone, 'start', 'idea')
  await syncOn(phone, laptop)
  await closeCard(phone)
  await syncOn(phone, laptop)
  expect(await stepOn(laptop)).toBeNull()
  // Undone without a connection, while the other device goes on.
  await reopenCard(phone)
  await passStep(laptop, 'letters')
  await syncOn(laptop)
  expect(await stepOn(laptop)).toBeNull()
  expect(await stepOn(phone)).toBe('letters')
  await syncOn(phone, laptop)
  expect(await stepOn(phone)).toBe('notation')
  expect(await stepOn(laptop)).toBe('notation')
  // Both without a connection.
  await closeCard(phone)
  await reopenCard(phone)
  await syncOn(phone, laptop)
  expect(await stepOn(laptop)).toBe('notation')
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

test('two devices that went on separately agree on the later step, and what was read before stays old', async () => {
  const user = crypto.randomUUID()
  await accounts.addUser(user)
  const [phone, laptop] = [device(), device()]
  const syncAll = async () => {
    for (const db of [phone, laptop, phone]) {
      await claimDevice(db, user)
      await sync(db, accounts.remote(user), user)
    }
  }
  await phone.save('lesson', [...GUIDE, 'edge/op/idea'].map((id) => ({ id, data: true })))
  await syncAll()
  // Read again, and another chapter, both to look something up.
  await finishChapter(laptop, 'edge/op', 'idea')
  await finishChapter(laptop, 'corner/op', 'idea')
  await syncAll()
  expect(await stepOn(phone)).toBe('edges')
  await passStep(phone, 'letters')
  await passStep(laptop, 'edges', 'practice')
  await passStep(laptop, 'corners', 'practice')
  await syncAll()
  expect(await stepOn(phone)).toBe('solves')
  expect(await stepOn(laptop)).toBe('solves')
})

test.each([
  ['multiblind', ['rules', 'palace', 'cubes', 'solving']],
  ['bigblind', ['pieces', 'four', 'five', 'start']],
])('the chapters of the %s guide reach a second device, and survive a restore', async (name, chapters) => {
  const guide = getLesson(name, 'en')!.chapters.map(({ id }) => id)
  expect(guide).toEqual(chapters)
  const user = crypto.randomUUID()
  await accounts.addUser(user)
  const [phone, laptop, fresh] = [device(), device(), device()]
  for (const chapter of guide) await finishChapter(phone, name, chapter)
  for (const db of [phone, laptop]) {
    await claimDevice(db, user)
    await sync(db, accounts.remote(user), user)
  }
  const finished = new Set(guide.map((chapter) => chapterId(name, chapter)))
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
