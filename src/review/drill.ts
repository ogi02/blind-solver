// One round of a drill: missed cards come back until they are known.
import type { SessionCount } from './counts.ts'

export type Round<T> = {
  /** What is left, the open card first. */
  queue: T[]
  total: number
  /** Known at last, in the order of that. */
  known: T[]
  /** Missed at least once, also if known later. */
  missed: T[]
  turn: number
  /** A round of missed cards: whatever it does not reach stays to be practised. */
  isOfMissed: boolean
  isClosed: boolean
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export const startRound = <T>(cards: readonly T[], isOfMissed = false): Round<T> => ({
  queue: shuffle(cards),
  total: cards.length,
  known: [],
  missed: [],
  turn: 0,
  isOfMissed,
  isClosed: false,
})

export function answerCard<T>(round: Round<T>, isRight: boolean): Round<T> {
  const { queue, known, missed, turn } = round
  if (!queue.length) return round
  const [first, ...rest] = queue
  return {
    ...round,
    turn: turn + 1,
    queue: isRight ? rest : [...rest, first],
    known: isRight ? [...known, first] : known,
    missed: isRight || missed.includes(first) ? missed : [...missed, first],
  }
}

/** Puts cards that were changed meanwhile in the place of the old ones. `change` returns the same object for the same card. */
export const changeCards = <T>(round: Round<T>, change: (card: T) => T): Round<T> => ({
  ...round,
  queue: round.queue.map(change),
  known: round.known.map(change),
  missed: round.missed.map(change),
})

export const hasAnswer = ({ turn }: Round<unknown>) => turn > 0
export const isFinished = ({ queue, isClosed }: Round<unknown>) => isClosed || queue.length === 0

export function countRound<T>({ queue, total, known, missed }: Round<T>): SessionCount {
  return { done: known.length, again: queue.filter((card) => missed.includes(card)).length, total }
}

export type DrillResult<T> = {
  /** Different cards, not answers. */
  answered: number
  /** The share of the answered cards that were known the first time, or `null` without any. */
  firstTime: number | null
  missed: T[]
  /** For "Drill the missed cards". */
  next: T[]
}

export function getResult<T>({ queue, known, missed, isOfMissed }: Round<T>): DrillResult<T> {
  const answered = new Set([...known, ...missed]).size
  const notReached = queue.filter((card) => !missed.includes(card))
  return {
    answered,
    firstTime: answered ? (answered - missed.length) / answered : null,
    missed,
    next: isOfMissed ? [...missed, ...notReached] : missed,
  }
}
