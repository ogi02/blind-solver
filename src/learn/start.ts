// The guide "Start here": the stages of the first solve, and what the card on Home shows. All of it is kept like
// finished chapters, so it is synced and part of the backup.
import type { Database } from '../data/db.ts'
import type { SingleEvent } from '../scramble/events.ts'
import { chapterId } from './progress.ts'

/** The guide's name in `content` and in the progress. */
export const START = 'start'
export const START_PATH = '/learn/start'
export const STAGES_CHAPTER = 'first'

/** The stages in their order, with the scramble for each. */
export const STAGE_EVENTS = {
  edges: 'edges',
  edgesBlind: 'edges',
  corners: 'corners',
  whole: '3bld',
  wholeBlind: '3bld',
} as const satisfies Record<string, SingleEvent>
export type Stage = keyof typeof STAGE_EVENTS
export const STAGES = Object.keys(STAGE_EVENTS) as Stage[]

type Finished = ReadonlySet<string>
const stageId = (stage: Stage) => chapterId(START, `stage-${stage}`)
const CLOSED = chapterId(START, 'closed')

export const isStageDone = (finished: Finished, stage: Stage) => finished.has(stageId(stage))
export const countStages = (finished: Finished) => STAGES.filter((stage) => isStageDone(finished, stage)).length
/** The first one that is not ticked. */
export const currentStage = (finished: Finished) => STAGES.find((stage) => !isStageDone(finished, stage)) ?? null

export const setStageDone = (database: Database, stage: Stage, isDone: boolean) =>
  isDone ? database.save('lesson', [{ id: stageId(stage), data: true }]) : database.remove('lesson', [stageId(stage)])
export const closeCard = (database: Database) => database.save('lesson', [{ id: CLOSED, data: true }])

export type Card = { kind: 'new' } | { kind: 'chapter'; chapter: string } | { kind: 'stage'; stage: Stage }

/** What the card on Home leads to. `null` once it is closed or every stage is done. */
export function startCard(finished: Finished, chapters: readonly string[]): Card | null {
  const stage = currentStage(finished)
  if (finished.has(CLOSED) || !stage) return null
  const isRead = (chapter: string) => finished.has(chapterId(START, chapter))
  const next = chapters.find((chapter) => !isRead(chapter))
  if (countStages(finished) > 0 || !next || chapters.indexOf(next) >= chapters.indexOf(STAGES_CHAPTER)) return { kind: 'stage', stage }
  return chapters.some(isRead) ? { kind: 'chapter', chapter: next } : { kind: 'new' }
}
