// What the counter and the bar of a session show. Everything follows from what was answered and what is left,
// so that taking an answer back takes back the numbers too.
import type { Review } from './logs.ts'
import { readyCards, sameAnswer, type Card, type Queue } from './schedule.ts'

export type SessionCount = {
  /** Cards that do not come back. */
  done: number
  /** Cards that were answered in this session and still come back. */
  again: number
  /** Different cards, not answers. */
  total: number
}

/** For the daily review. `open` is the card on the screen, which another device may have answered meanwhile. */
export function countReview(answers: readonly Review[], queue: Queue, open: Card): SessionCount {
  const left = new Map([...readyCards(queue), ...queue.waiting, open].map((card) => [card.id, card]))
  const done = new Set(answers.map(({ card }) => card).filter((id) => !left.has(id))).size
  // A card with another word by now is a new one.
  const isAgain = ({ card, answer }: Review) => left.has(card) && sameAnswer(left.get(card)!.answer, answer)
  const again = new Set(answers.filter(isAgain).map(({ card }) => card)).size
  return { done, again, total: done + left.size }
}
