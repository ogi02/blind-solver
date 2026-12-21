// Every graded card is one record. Records are only added (or undone), never changed,
// so reviews from two devices add up without conflicts.
import { db, type Database } from '../data/db.ts'
import { createLive } from '../data/live.ts'

/** 1 Again, 2 Hard, 3 Good, 4 Easy. */
export const GRADES = [1, 2, 3, 4] as const
export type Grade = (typeof GRADES)[number]

export type Review = {
  id: string
  /** Which card, for example "pair/BK". */
  card: string
  /** What was asked for. A card starts over when its answer is a different one. */
  answer: string
  grade: Grade
  at: number
}

function parseReview(id: string, data: unknown): Review | null {
  if (typeof data !== 'object' || data === null) return null
  const { card, answer, grade, at } = data as Record<string, unknown>
  const isValid =
    typeof card === 'string' && typeof answer === 'string' && GRADES.includes(grade as Grade) && Number.isSafeInteger(at)
  return isValid ? { id, card, answer, grade: grade as Grade, at: at as number } : null
}

/** Oldest first; in the same order on every device. */
export const sortReviews = (reviews: Review[]) => reviews.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))

export async function readReviews(database: Database): Promise<Review[]> {
  const records = await database.list('reviewLog')
  return sortReviews(records.map(({ id, data }) => parseReview(id, data)).filter((review) => review !== null))
}

/** `null` until they are loaded. */
export const useReviews = createLive(() => readReviews(db))

export function createReview(card: string, answer: string, grade: Grade, at: number): Review {
  // Two devices can grade the same card in the same millisecond, at least in theory.
  const random = Math.random().toString(36).slice(2, 8)
  return { id: `${card}/${at}/${random}`, card, answer, grade, at }
}

export const saveReview = (database: Database, { id, ...data }: Review) => database.save('reviewLog', [{ id, data }])
export const undoReview = (database: Database, id: string) => database.remove('reviewLog', [id])
