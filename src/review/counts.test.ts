import { expect, test } from 'vitest'
import { countReview } from './counts'
import type { Grade, Review } from './logs'
import { getProgress, getQueue, readyCards, type Card } from './schedule'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
/** Noon, local time. */
const NOON = new Date(2026, 2, 10, 12).getTime()
const NIGHT = new Date(2026, 2, 11, 3, 58).getTime()
let count = 0
const graded = (card: string, grade: Grade, at = NOON, answer = `word of ${card}`): Review => ({ id: `${at}-${count++}`, card, answer, grade, at })
const make = (names: string): Card[] => names.split(' ').map((id) => ({ id, answer: `word of ${id}` }))

type Case = {
  /** Answered in this session. */
  own?: Review[]
  /** All others, from before or from other devices. */
  other?: Review[]
  cards?: Card[]
  now?: number
  newPerDay?: number
  open?: string
  /** The open card stays on the screen, whatever its place among the new cards. */
  isKept?: boolean
}
/** "done again total", like the screen shows them. */
function look({ own = [], other = [], cards = make('A B C'), now = NOON, newPerDay = 20, open, isKept }: Case) {
  const progress = getProgress(cards, [...other, ...own].sort((a, b) => a.at - b.at), 0.9)
  const queue = getQueue(cards, progress, now, newPerDay, isKept ? open : null)
  const card = cards.find(({ id }) => id === open) ?? readyCards(queue)[0] ?? queue.waiting[0]
  const { done, again, total } = countReview(own, queue, card)
  return `${done} ${again} ${total}`
}

const long = NOON - 60 * DAY
test.each<[string, string, Case]>([
  ['the start', '0 0 3', {}],
  ['a card that is done', '1 0 3', { own: [graded('A', 4)] }],
  ['a card in its learning steps', '0 1 3', { own: [graded('A', 3)] }],
  ['the same card missed three times', '0 1 3', { own: [graded('A', 1), graded('A', 1, NOON + 1), graded('A', 1, NOON + 2)] }],
  ['missed, then done', '1 0 3', { own: [graded('A', 1), graded('A', 4, NOON + MINUTE)] }],
  ['one done and one that comes back', '1 1 3', { own: [graded('A', 4), graded('B', 1)] }],
  ['a card that comes back and is ready', '0 1 3', { own: [graded('A', 1)], now: NOON + MINUTE }],
  ['a known card that was forgotten', '0 1 3', { other: [graded('A', 4, long)], own: [graded('A', 1)] }],
  ['a card in its learning steps from an earlier session', '0 0 3', { other: [graded('A', 1)] }],
  ['the limit of new cards', '1 0 2', { own: [graded('A', 4)], newPerDay: 2 }],
  ['a limit already used up', '0 1 1', { other: [graded('A', 4, long), graded('B', 4)], own: [graded('A', 1)], newPerDay: 1 }],
  ['another device does a card', '1 0 2', { own: [graded('A', 4)], other: [graded('B', 4)] }],
  ['another device finishes a card that was missed here', '1 0 3', { own: [graded('A', 1)], other: [graded('A', 4, NOON + 1)] }],
  ['another device misses a card that was done here', '0 1 3', { own: [graded('A', 4)], other: [graded('A', 1, NOON + 1)] }],
  ['another device does the open card', '0 0 3', { other: [graded('A', 4)], open: 'A' }],
  ['a done card is deleted', '1 0 3', { own: [graded('A', 4)], cards: make('B C') }],
  ['a card that comes back is deleted', '1 0 3', { own: [graded('A', 1)], cards: make('B C') }],
  ['a card that is not answered is deleted', '1 0 2', { own: [graded('A', 4)], cards: make('A C') }],
  ['an answered card gets another word, and is a new one', '0 0 3', { own: [graded('A', 1)], cards: [{ id: 'A', answer: 'new' }, ...make('B C')] }],
  ['only the capitals of a word change', '0 1 3', { own: [graded('A', 1)], cards: [{ id: 'A', answer: 'Word of a' }, ...make('B C')] }],
  ['a new card moves to the end of a full day by an edit', '0 0 2', { cards: make('B C A'), newPerDay: 2, open: 'A', isKept: true }],
  ['a known card gets another word on a full day', '1 0 2', { own: [graded('B', 4)], other: [graded('A', 4, long)], cards: [...make('B C'), { id: 'A', answer: 'new' }], newPerDay: 1, open: 'A', isKept: true }],
  ['and is missed with it', '1 1 2', { own: [graded('B', 4), graded('A', 1, NOON, 'new')], other: [graded('A', 4, long)], cards: [...make('B C'), { id: 'A', answer: 'new' }], newPerDay: 1 }],
  ['a word is added', '1 0 4', { own: [graded('A', 4)], cards: make('A B C D') }],
  ['the other direction is switched on', '1 0 4', { own: [graded('A', 4)], cards: [...make('A B C'), { id: 'A2', answer: 'a', after: 'A' }, { id: 'D2', answer: 'd' }] }],
  ['a wait goes on over the change of the day', '0 1 3', { own: [graded('A', 3, NIGHT)], now: NIGHT + 4 * MINUTE }],
  ['a done card stays done after the change of the day', '1 0 3', { own: [graded('A', 4, NIGHT)], now: NIGHT + 4 * MINUTE }],
  ['new cards of the next day', '1 0 2', { own: [graded('A', 4, NIGHT)], now: NIGHT + 4 * MINUTE, newPerDay: 1 }],
])('%s: %s', (_, expected, session) => {
  expect(look(session)).toBe(expected)
})

test('without the last answer everything is as before it, whatever the grade', () => {
  const own = [graded('A', 1), graded('B', 4)]
  const before = look({ own })
  for (const grade of [1, 2, 3, 4] as const) {
    const session = [...own, graded('C', grade, NOON + 1)]
    expect(look({ own: session })).not.toBe(before)
    expect(look({ own: session.slice(0, -1) })).toBe(before)
  }
})
