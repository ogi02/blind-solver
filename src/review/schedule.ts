// When each card is due. Nothing here is stored: it follows from the reviews, which are
// replayed through FSRS. So every device comes to the same result once it has the same reviews.
import { createEmptyCard, fsrs, State, type Card as FsrsCard, type FSRS } from 'ts-fsrs'
import { dayOf } from './days.ts'
import { GRADES, type Grade, type Review } from './logs.ts'

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE
/** For the share of remembered cards. */
const REMEMBERED_DAYS = 30

/** A card that can be learned. The list of them is in the order in which new ones are introduced. */
export type Card = {
  id: string
  answer: string
  /** Another card about the same thing: a new card waits until that one was learned on an earlier day. */
  after?: string
}

type Outcome = { at: number; wasKnown: boolean; isRemembered: boolean }
export type Progress = {
  fsrs: FsrsCard
  due: number
  first: number
  last: Grade
  outcomes: Outcome[]
}

const schedulers = new Map<number, FSRS>()
function schedulerFor(retention: number): FSRS {
  let scheduler = schedulers.get(retention)
  if (!scheduler) {
    // Without fuzz, because every device has to get the same dates.
    scheduler = fsrs({
      request_retention: retention,
      enable_fuzz: false,
      enable_short_term: true,
      learning_steps: ['1m', '10m'],
      relearning_steps: ['10m'],
    })
    schedulers.set(retention, scheduler)
  }
  return scheduler
}

/** Whether an answer is still the same, apart from capitals and spaces. */
export const sameAnswer = (a: string, b: string) => normal(a) === normal(b)
const normal = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase()

function replay(reviews: readonly Review[], retention: number): Progress {
  const scheduler = schedulerFor(retention)
  let card = createEmptyCard(reviews[0].at)
  const outcomes: Outcome[] = []
  for (const { grade, at } of reviews) {
    outcomes.push({ at, wasKnown: card.state === State.Review, isRemembered: grade > 1 })
    card = scheduler.next(card, at, grade).card
  }
  return { fsrs: card, due: card.due.getTime(), first: reviews[0].at, last: reviews.at(-1)!.grade, outcomes }
}

/** Reviews hardly ever change, so replays are kept. */
const replays = new Map<string, { key: string; progress: Progress }>()

/** The reviews of each card with its present answer, which are the ones that count. Without cards that have none. */
export function countedReviews(cards: readonly Card[], reviews: readonly Review[]): Map<string, Review[]> {
  const byCard = new Map<string, Review[]>()
  for (const review of reviews) {
    const list = byCard.get(review.card)
    if (list) list.push(review)
    else byCard.set(review.card, [review])
  }
  const result = new Map<string, Review[]>()
  for (const { id, answer } of cards) {
    const own = byCard.get(id)?.filter((review) => sameAnswer(review.answer, answer))
    if (own?.length) result.set(id, own)
  }
  return result
}

/** The progress of every card that was reviewed with its present answer. */
export function getProgress(
  cards: readonly Card[],
  reviews: readonly Review[],
  retention: number,
): Map<string, Progress> {
  const result = new Map<string, Progress>()
  for (const [id, own] of countedReviews(cards, reviews)) {
    const key = `${retention} ${own.map((review) => review.id).join(' ')}`
    let kept = replays.get(id)
    if (kept?.key !== key) {
      kept = { key, progress: replay(own, retention) }
      replays.set(id, kept)
    }
    result.set(id, kept.progress)
  }
  return result
}

const isLearning = ({ fsrs: { state } }: Progress) => state !== State.Review

export type Queue<T extends Card = Card> = {
  /** In the learning steps and due by now, soonest first. */
  learning: T[]
  due: T[]
  fresh: T[]
  /** Reviewed "in the future", by a device with a wrong clock. They would not come back today, so they do not wait. */
  early: T[]
  /** In the learning steps and not due yet, soonest first. */
  waiting: T[]
}

/**
 * What is left to do today. `newPerDay` counts the new cards that were already seen today, on any device. `open` is a
 * card that stays on the screen: if it is new, it takes the first place, also when another word or note changed its order.
 */
export function getQueue<T extends Card>(
  cards: readonly T[],
  progress: ReadonlyMap<string, Progress>,
  now: number,
  newPerDay: number,
  open: string | null = null,
): Queue<T> {
  const today = dayOf(now)
  const seen = cards.filter(({ id }) => progress.has(id))
  const of = (card: Card) => progress.get(card.id)!
  const byDue = (a: Card, b: Card) => of(a).due - of(b).due
  const newToday = seen.filter((card) => dayOf(of(card).first) === today).length
  const ids = new Set(cards.map(({ id }) => id))
  const isReady = ({ after }: Card) => {
    if (!after || !ids.has(after)) return true
    const other = progress.get(after)
    return other !== undefined && dayOf(other.first) < today
  }
  const isNew = ({ id }: Card) => !progress.has(id)
  const kept = cards.filter((card) => card.id === open && isNew(card))
  const fresh = [...kept, ...cards.filter((card) => card.id !== open && isNew(card) && isReady(card))]
  const inSteps = seen.filter((card) => isLearning(of(card))).sort(byDue)
  const isEarly = (card: Card) => of(card).outcomes.at(-1)!.at > now
  return {
    learning: inSteps.filter((card) => of(card).due <= now),
    due: seen.filter((card) => !isLearning(of(card)) && dayOf(of(card).due) <= today).sort(byDue),
    fresh: fresh.slice(0, Math.max(kept.length, newPerDay - newToday)),
    early: inSteps.filter(isEarly),
    waiting: inSteps.filter((card) => of(card).due > now && !isEarly(card)),
  }
}

/** Everything that can be shown now, in this order. */
export const readyCards = <T extends Card>({ learning, due, fresh, early }: Queue<T>): T[] => [...learning, ...due, ...fresh, ...early]

/** Whether a session ends only for now: cards wait, or have waited and are ready. */
export const isDoneForNow = ({ learning, waiting }: Queue) => learning.length + waiting.length > 0

/** How long until the card comes back, for each grade, in milliseconds. */
export function previewGrades(progress: Progress | undefined, now: number, retention: number): Record<Grade, number> {
  const scheduler = schedulerFor(retention)
  const card: FsrsCard = progress?.fsrs ?? createEmptyCard(now)
  return Object.fromEntries(
    GRADES.map((grade) => [grade, scheduler.next(card, now, grade).card.due.getTime() - now]),
  ) as Record<Grade, number>
}

export const isWeak = (progress: Progress | undefined) => progress !== undefined && progress.last <= 2

export type Stats = {
  /** Cards answered today. */
  today: number
  /** New cards of today that are learned. */
  learnedToday: number
  learned: number
  weak: number
  /** The share of known cards that were remembered in the last 30 days, or `null` without any. */
  remembered: number | null
}

export function getStats(progress: ReadonlyMap<string, Progress>, now: number): Stats {
  const today = dayOf(now)
  const all = [...progress.values()]
  const learned = all.filter((card) => !isLearning(card))
  const known = all.flatMap(({ outcomes }) => outcomes).filter(({ at, wasKnown }) => wasKnown && at > now - REMEMBERED_DAYS * DAY)
  return {
    today: all.filter(({ outcomes }) => dayOf(outcomes.at(-1)!.at) === today).length,
    learnedToday: learned.filter(({ first }) => dayOf(first) === today).length,
    learned: learned.length,
    weak: all.filter(isWeak).length,
    remembered: known.length ? known.filter(({ isRemembered }) => isRemembered).length / known.length : null,
  }
}

/** Cards never reviewed with their present answer, without those that still come today. */
export const countNotStarted = (cards: readonly Card[], progress: ReadonlyMap<string, Progress>, { fresh }: Queue) =>
  cards.filter(({ id }) => !progress.has(id)).length - fresh.length

/** The next day with something to do, and how much. For when today is done. */
export function nextDay(
  cards: readonly Card[],
  progress: ReadonlyMap<string, Progress>,
  now: number,
  newPerDay: number,
): { days: number; count: number } | null {
  const today = dayOf(now)
  const ids = new Set(cards.map(({ id }) => id))
  // A card that waits for another one can come the day after that one.
  const canCome = ({ id, after }: Card) => !progress.has(id) && (!after || !ids.has(after) || progress.has(after))
  const fresh = Math.min(newPerDay, cards.filter(canCome).length)
  const days = cards
    .filter(({ id }) => progress.has(id))
    .map(({ id }) => Math.max(1, dayOf(progress.get(id)!.due) - today))
  const next = fresh ? 1 : Math.min(...days)
  if (!Number.isFinite(next)) return null
  return { days: next, count: days.filter((day) => day <= next).length + fresh }
}
