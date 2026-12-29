// The learning path: eight steps from the first page to the first blind solve (#100). What is done is kept like finished
// chapters, so it is synced and part of the backup.
import type { PieceType } from '../cube'
import type { Database } from '../data/db.ts'
import type { SingleEvent } from '../scramble/events.ts'
import { finishedId } from '../solves/progress.ts'
import { SOLVES } from '../solves/solves.ts'
import { getLesson, isPractice } from './lesson.ts'
import { chapterId, saveDone } from './progress.ts'

export const STEPS = ['start', 'letters', 'notation', 'corners', 'edges', 'solves', 'first', 'next'] as const
export type Step = (typeof STEPS)[number]
export const PATH = '/learn/path'
/** The guide on big cubes, which leads to their lessons. */
export const BIG_BLIND = '/learn/bigblind'
/** "When a solve fails": pictures of what can be left, and why (#124). */
export const FAILS = '/learn/fails'
/** An address of its own, so that a lesson knows whether it is part of the path, also after a reload. */
export const pathOf = (step: Step) => `${PATH}/${step}`
export const SOLVES_PATH = pathOf('solves')

/** The steps that show chapters: their file in `content`, and the name in the progress. */
export const TEXTS = {
  start: { content: 'start', name: 'start' },
  corners: { content: 'corner/op', name: 'corner/op' },
  edges: { content: 'edge/op', name: 'edge/op' },
  // Until #100 these chapters were part of "Start here", and their progress still is.
  first: { content: 'first', name: 'start' },
  next: { content: 'next', name: 'start' },
} as const satisfies Partial<Record<Step, { content: string; name: string }>>
export type TextStep = keyof typeof TEXTS
const hasTexts = (step: Step): step is TextStep => step in TEXTS
/** The steps that are lessons, and what they are about. */
export const LESSON_TYPES = { corners: 'corner', edges: 'edge' } as const satisfies Partial<Record<Step, PieceType>>
export type LessonStep = keyof typeof LESSON_TYPES
/** The scramble of "Memorizing", solved letter by letter with a picture after each. */
export const comparePath = (step: LessonStep) => `${pathOf(step)}/compare`

/** What there is to practise, in its order, with the scramble for each. */
export const STAGE_EVENTS = {
  cornersOpen: 'corners',
  cornersBlind: 'corners',
  edges: 'edges',
  edgesBlind: 'edges',
  whole: '3bld',
  wholeBlind: '3bld',
} as const satisfies Record<string, SingleEvent>
export type Stage = keyof typeof STAGE_EVENTS
export const PRACTICE: Partial<Record<Step, readonly Stage[]>> = {
  corners: ['cornersOpen', 'cornersBlind'],
  edges: ['edges', 'edgesBlind'],
  first: ['whole', 'wholeBlind'],
}

type Finished = ReadonlySet<string>
const stageId = (stage: string) => chapterId('start', `stage-${stage}`)
/** Until #100 the corners were one stage. Its tick counts for both. */
const OLD_CORNERS = stageId('corners')
const CORNERS: readonly Stage[] = PRACTICE.corners!
const CLOSED = chapterId('start', 'closed')
/** That the step was left with "Next" or "Skip". */
export const passedId = (step: Step) => chapterId('path', step)

export const isStageDone = (finished: Finished, stage: Stage) =>
  finished.has(stageId(stage)) || (CORNERS.includes(stage) && finished.has(OLD_CORNERS))

export async function setStageDone(database: Database, stage: Stage, isDone: boolean) {
  if (isDone) return saveDone(database, [stageId(stage)])
  // All of it or nothing.
  await database.transaction('rw', database.records, async () => {
    if (CORNERS.includes(stage) && (await database.list('lesson')).some(({ id }) => id === OLD_CORNERS)) {
      // Only this half of the old tick is taken back.
      await database.save('lesson', CORNERS.filter((other) => other !== stage).map((other) => ({ id: stageId(other), data: true })))
      await database.remove('lesson', [OLD_CORNERS])
    }
    await database.remove('lesson', [stageId(stage)])
  })
}

export const closeCard = (database: Database) => database.save('lesson', [{ id: CLOSED, data: true }])
/** Takes the closing back, on every device. */
export const reopenCard = (database: Database) => database.remove('lesson', [CLOSED])

/** "Next" at the end of a step, or "Skip". `chapter` is the one that ends with it. */
export const passStep = (database: Database, step: Step, chapter?: string) =>
  saveDone(database, [passedId(step), ...(chapter && hasTexts(step) ? [chapterId(TEXTS[step].name, chapter)] : [])])

const chapterCache = new Map<TextStep, { id: string; isPractice: boolean }[]>()
/** The same in every language. */
function chaptersOf(step: Step) {
  if (!hasTexts(step)) return []
  let chapters = chapterCache.get(step)
  if (!chapters) {
    chapters = getLesson(TEXTS[step].content, 'en')!.all.map((chapter) => ({ id: chapter.id, isPractice: isPractice(chapter) }))
    chapterCache.set(step, chapters)
  }
  return chapters
}
const isRead = (finished: Finished, step: Step, chapter: string) => hasTexts(step) && finished.has(chapterId(TEXTS[step].name, chapter))

/** How far a step is. `parts` are its chapters without the practice, or the example solves. */
export function stepProgress(finished: Finished, step: Step) {
  const stages = PRACTICE[step] ?? []
  const texts = chaptersOf(step).filter((chapter) => !chapter.isPractice)
  const parts =
    step === 'solves'
      ? { done: SOLVES.filter((_, index) => finished.has(finishedId(index + 1))).length, total: SOLVES.length }
      : { done: texts.filter(({ id }) => isRead(finished, step, id)).length, total: texts.length }
  const practice = { done: stages.filter((stage) => isStageDone(finished, stage)).length, total: stages.length }
  /** Left with "Next": the card on Home has gone on, except from step 7. */
  const isPassed = finished.has(passedId(step))
  // Letters and Notation have nothing to count, and step 7 only its practice.
  const isFinished = parts.total + practice.total > 0 ? parts.done === parts.total && practice.done === practice.total : isPassed
  return { parts, practice, isPassed, isFinished }
}

const indexOf = (step: Step) => STEPS.indexOf(step)
const isPractised = ({ practice }: ReturnType<typeof stepProgress>) => practice.total > 0 && practice.done === practice.total
/** The learner is through with it: left with "Next", or everything in it is done, or at least its practice. */
function isBehind(finished: Finished, step: Step): boolean {
  const progress = stepProgress(finished, step)
  // The first solve is the goal of the path, so only its practice counts, and nothing comes after it before that.
  if (step === 'first') return isPractised(progress)
  // Its text could be read at any time, also before there was a path.
  if (step === 'next') return progress.isPassed && isBehind(finished, 'first')
  return progress.isPassed || progress.isFinished || isPractised(progress)
}
const hasTriedSolves = (finished: Finished) => [...finished].some((id) => id.startsWith('solves/'))
/** Closing the card is stored in the same way today, and says nothing about when someone began. */
const beganBeforePath = (old: Finished) => [...old].some((id) => id !== CLOSED)
/**
 * Corners are needed for whole solves, but the lesson on edges came first before #100. An example solve shows that
 * someone skips them on purpose, except for those who began then: they were led to the solves without the corners.
 */
const lacksCorners = (finished: Finished, old: Finished) =>
  isBehind(finished, 'edges') &&
  !isBehind(finished, 'corners') &&
  !finished.has(passedId('solves')) &&
  (beganBeforePath(old) || !hasTriedSolves(finished))

/** The last step that the learner is through with. */
const lastBehind = (finished: Finished) => STEPS.findLastIndex((step) => isBehind(finished, step))

/** Where someone was before there was a path. Then chapters were read only to learn from them, and in any order. */
function oldStep(old: Finished): Step {
  const lessons = (['corners', 'edges', 'solves'] as const).map((step) => {
    const { parts, practice } = stepProgress(old, step)
    return { step, isStarted: parts.done > 0 || practice.done > 0, isDone: isBehind(old, step) }
  })
  const left = lessons.filter(({ isDone }) => !isDone)
  // Without any of them: the first step, or the next one if "Start here" was read.
  if (!lessons.some(({ isStarted }) => isStarted)) return isBehind(old, 'start') ? 'letters' : 'start'
  return (left.find(({ isStarted }) => isStarted) ?? left[0])?.step ?? 'first'
}

/**
 * Where the learner is: the step after the last one they are through with. Reading, also in a lesson opened to look
 * something up, does not move it. `old` is what was done before there was a path: it says where someone was then, which
 * holds until they are through with that step or a later one. `null` at the end of the path.
 */
export function currentStep(finished: Finished, old: Finished): Step | null {
  // Whoever had solved a cube blindfolded does not need the path, whatever they look up in it.
  if (isStageDone(old, 'wholeBlind')) return null
  const last = lastBehind(finished)
  if (isBehind(finished, 'first')) return STEPS.at(last + 1) ?? null
  // Whoever has solved a whole cube is at the first solve, also after a tick is taken back.
  if (PRACTICE.first!.some((stage) => isStageDone(finished, stage))) return 'first'
  if (lacksCorners(finished, old)) return 'corners'
  const before = oldStep(old)
  const isLeft =
    isBehind(finished, before) ||
    last > Math.max(indexOf(before), lastBehind(old)) ||
    // The corners were skipped on purpose.
    (before === 'corners' && isBehind(finished, 'edges'))
  return isLeft ? STEPS[last + 1] : before
}

/** Where "Next" at the end of a step leads: to the following one, except for those who did the edges before the corners. */
export function stepAfter(finished: Finished, old: Finished, step: Step): Step | undefined {
  const then = new Set([...finished, passedId(step)])
  if (step === 'edges' && !isBehind(then, 'first') && lacksCorners(then, old)) return 'corners'
  if (step === 'corners' && !finished.has(passedId('corners')) && isBehind(finished, 'edges'))
    return beganBeforePath(old) && isBehind(finished, 'solves') ? 'first' : 'solves'
  return STEPS.at(indexOf(step) + 1)
}

export type Card = { step: Step; isNew: boolean }
/** What the card on Home leads to. `null` once it is closed or the path is done. */
export function continueCard(finished: Finished, old: Finished): Card | null {
  const step = finished.has(CLOSED) ? null : currentStep(finished, old)
  return step && { step, isNew: step === 'start' && stepProgress(finished, step).parts.done === 0 }
}

/** The chapter where the reader stopped: the first one not read, then practice that is open, then the beginning. */
export function resumeChapter(finished: Finished, step: Step): string | null {
  const chapters = chaptersOf(step)
  const { practice } = stepProgress(finished, step)
  const isOpen = practice.done < practice.total
  const next =
    chapters.find(({ id, isPractice }) => !isRead(finished, step, id) && (!isPractice || isOpen)) ||
    chapters.find(({ isPractice }) => isPractice && isOpen) ||
    chapters.at(0)
  return next?.id ?? null
}

/** Where a step goes on. The chapter is in the address, so that it stays when the progress changes. */
export function resumeAddress(finished: Finished, step: Step) {
  const chapter = resumeChapter(finished, step)
  return chapter ? `${pathOf(step)}?chapter=${chapter}` : pathOf(step)
}

/** Where the addresses of the old guide "Start here" lead. */
export function oldGuideAddress(chapter: string | null, stage: string | null, finished: Finished) {
  if (chapter === 'first') {
    const known = stage === 'corners' ? 'cornersOpen' : (Object.keys(STAGE_EVENTS) as Stage[]).find((one) => one === stage)
    const current = known ?? (Object.keys(STAGE_EVENTS) as Stage[]).find((one) => !isStageDone(finished, one)) ?? 'wholeBlind'
    const step = STEPS.find((one) => PRACTICE[one]?.includes(current))!
    return `${pathOf(step)}?chapter=practice${known ? `&stage=${known}` : ''}`
  }
  if (!chapter) return pathOf('start')
  if (chapter === 'fails') return FAILS
  // Since #101 each lesson on OP explains how to remember its own memo.
  if (chapter === 'memo') return `${pathOf('corners')}?chapter=memo`
  const step = (['first', 'next'] as const).find((one) => chaptersOf(one).some(({ id }) => id === chapter)) ?? 'start'
  return `${pathOf(step)}?chapter=${chapter}`
}
