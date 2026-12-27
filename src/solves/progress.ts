// Where the reader is in the example solves. Kept like finished chapters, so it is synced and part of the backup.
// Finished ones have a record of their own: no change of the place, on any device, can take the mark away.
import type { Database, StoredRecord } from '../data/db.ts'
import { db } from '../data/db.ts'
import { createLive } from '../data/live.ts'
import { chapterId } from '../learn/progress.ts'
import type { Place } from './steps.ts'

export const finishedId = (number: number) => chapterId('solves', `${number}`)
const placeId = (number: number) => chapterId('solves', `${number}-place`)

export type SolveProgress = { isFinished: boolean; place?: Partial<Place> }

export const progressOf = (records: readonly StoredRecord[], number: number): SolveProgress => ({
  isFinished: records.some(({ id }) => id === finishedId(number)),
  place: records.find(({ id }) => id === placeId(number))?.data as Partial<Place> | undefined,
})

export const useSolveRecords = createLive(() => db.list('lesson'))

export const savePlace = (database: Database, number: number, { part, letter, more }: Place) =>
  database.save('lesson', [{ id: placeId(number), data: { part, letter, more } }])
export const finishSolve = (database: Database, number: number) => database.save('lesson', [{ id: finishedId(number), data: true }])
