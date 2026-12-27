// The learning path: eight steps from the first page to the first blind solve (#100). What is done is kept like finished
// chapters, so it is synced and part of the backup.
import type { PieceType } from '../cube'
import type { Database } from '../data/db.ts'
import type { SingleEvent } from '../scramble/events.ts'
import { finishedId } from '../solves/progress.ts'
import { SOLVES } from '../solves/solves.ts'
import { getLesson, isPractice } from './lesson.ts'
import { chapterId } from './progress.ts'

export const STEPS = ['start', 'letters', 'notation', 'corners', 'edges', 'solves', 'first', 'next'] as const
export type Step = (typeof STEPS)[number]
export const PATH = '/learn/path'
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
const passedId = (step: Step) => chapterId('path', step)

export const isStageDone = (finished: Finished, stage: Stage) =>
  finished.has(stageId(stage)) || (CORNERS.includes(stage) && finished.has(OLD_CORNERS))

export async function setStageDone(database: Database, stage: Stage, isDone: boolean) {
  if (isDone) return void (await database.save('lesson', [{ id: stageId(stage), data: true }]))
  if (CORNERS.includes(stage) && (await database.list('lesson')).some(({ id }) => id === OLD_CORNERS)) {
    // Only this half of the old tick is taken back.
    await database.save('lesson', CORNERS.filter((other) => other !== stage).map((other) => ({ id: stageId(other), data: true })))
    await database.remove('lesson', [OLD_CORNERS])
  }
  await database.remove('lesson', [stageId(stage)])
}

export const closeCard = (database: Database) => database.save('lesson', [{ id: CLOSED, data: true }])

/** "Next" at the end of a step, or "Skip". `chapter` is the one that ends with it. */
export const passStep = (database: Database, step: Step, chapter?: string) =>
  database.save('lesson', [
    { id: passedId(step), data: true },
    ...(chapter && hasTexts(step) ? [{ id: chapterId(TEXTS[step].name, chapter), data: true }] : []),
  ])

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
  /** Left with "Next": the card on Home has gone on. */
  const isPassed = finished.has(passedId(step))
  // Letters and Notation have nothing to count.
  const isFinished = parts.total > 0 ? parts.done === parts.total && practice.done === practice.total : isPassed
  return { parts, practice, isPassed, isFinished }
}

const indexOf = (step: Step) => STEPS.indexOf(step)
const FIRST_LESSON = indexOf('corners')
const LAST_PRACTICE = indexOf('first')

/** Where the learner is. `null` at the end of the path. */
export function currentStep(finished: Finished): Step | null {
  const progress = STEPS.map((step) => ({ step, ...stepProgress(finished, step) }))
  const lastPassed = progress.findLastIndex(({ isPassed }) => isPassed)
  // Someone who had solved a cube blindfolded before there was a path does not need it, whatever they look up in it.
  if (isStageDone(finished, 'wholeBlind') && lastPassed < FIRST_LESSON) return null

  // The texts of the old guide could be read before the lessons, so for the last two steps only the practice says anything.
  const isStarted = ({ step, parts, practice }: (typeof progress)[number]) =>
    practice.done > 0 || (parts.done > 0 && indexOf(step) < LAST_PRACTICE) || (step === 'solves' && [...finished].some((id) => id.startsWith('solves/')))
  const isBehind = (index: number) =>
    index <= lastPassed ||
    // Whoever is in the lessons does not go back to the pages before them, nor from a whole solve to its parts.
    (index < FIRST_LESSON && progress.slice(FIRST_LESSON).some(isStarted)) ||
    (index < LAST_PRACTICE && progress[LAST_PRACTICE].practice.done > 0)
  const isDone = ({ isFinished, practice }: (typeof progress)[number]) => isFinished || (practice.total > 0 && practice.done === practice.total)

  const left = progress.filter((one, index) => !isBehind(index) && !isDone(one))
  return (left.find(isStarted) ?? left[0])?.step ?? null
}

/** What the card on Home leads to. `null` once it is closed or the path is done. */
export function continueCard(finished: Finished): { step: Step; isNew: boolean } | null {
  const step = finished.has(CLOSED) ? null : currentStep(finished)
  return step && { step, isNew: step === 'start' && stepProgress(finished, step).parts.done === 0 }
}

/** The chapter where the reader stopped: the first one not read, then practice that is open, then the beginning. */
export function resumeChapter(finished: Finished, step: Step): string | null {
  const chapters = chaptersOf(step)
  const { practice } = stepProgress(finished, step)
  const isOpen = practice.done < practice.total
  const next =
    chapters.find(({ id, isPractice }) => !isRead(finished, step, id) && (!isPractice || isOpen)) ??
    chapters.find(({ isPractice }) => isPractice && isOpen) ??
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
  const step = (['first', 'next'] as const).find((one) => chaptersOf(one).some(({ id }) => id === chapter)) ?? 'start'
  return `${pathOf(step)}?chapter=${chapter}`
}
