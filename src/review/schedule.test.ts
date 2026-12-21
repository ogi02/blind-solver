import { describe, expect, test } from 'vitest'
import { DEFAULT_USER_SETTINGS } from '../settings/schema'
import type { Pairs } from '../pairs/pairs'
import { dayOf } from './days'
import type { Grade, Review } from './logs'
import { pairCards, pairsWith } from './pairCards'
import { getProgress, getQueue, getStats, nextCard, nextDay, previewGrades, type Card } from './schedule'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
/** Noon, local time. */
const NOON = new Date(2026, 2, 10, 12).getTime()
const cards: Card[] = ['pair/AB', 'pair/AC', 'pair/AD'].map((id) => ({ id, answer: `word of ${id}` }))
let count = 0
const review = (card: string, grade: Grade, at: number, answer = `word of ${card}`): Review => ({ id: `${at}-${count++}`, card, answer, grade, at })
const look = (reviews: Review[], now: number, { list = cards, newPerDay = 20 } = {}) => {
  const progress = getProgress(list, reviews, 0.9)
  const queue = getQueue(list, progress, now, newPerDay)
  const ids = (group: Card[]) => group.map(({ id }) => id.slice(-2)).join(' ')
  return { progress, next: nextCard(queue, progress, now)?.id.slice(-2), learning: ids(queue.learning), due: ids(queue.due), fresh: ids(queue.fresh) }
}

test('a day starts at 4 in the morning, also when the clocks change', () => {
  const day = dayOf(NOON)
  expect(dayOf(new Date(2026, 2, 10, 4).getTime())).toBe(day)
  expect(dayOf(new Date(2026, 2, 11, 3, 59).getTime())).toBe(day)
  expect(dayOf(new Date(2026, 2, 11, 4).getTime())).toBe(day + 1)
  expect(dayOf(new Date(2026, 2, 10, 3, 59).getTime())).toBe(day - 1)
  expect(dayOf(new Date(2026, 9, 10, 12).getTime()) - day).toBe(214)
})

describe('queue', () => {
  test('starts with new cards, up to the limit of the day', () => {
    expect(look([], NOON)).toMatchObject({ next: 'AB', fresh: 'AB AC AD' })
    expect(look([], NOON, { newPerDay: 2 })).toMatchObject({ fresh: 'AB AC' })
    expect(look([], NOON, { newPerDay: 0 })).toMatchObject({ next: undefined, fresh: '' })
    const seen = [review('pair/AB', 4, NOON)]
    expect(look(seen, NOON + MINUTE, { newPerDay: 2 })).toMatchObject({ fresh: 'AC' })
    // The next day has its own new cards.
    expect(look(seen, new Date(2026, 2, 11, 3, 59).getTime(), { newPerDay: 1 })).toMatchObject({ fresh: '' })
    expect(look(seen, new Date(2026, 2, 11, 4).getTime(), { newPerDay: 1 })).toMatchObject({ fresh: 'AC' })
  })

  test('"Again" comes back in the same session, after the others or when its minute is over', () => {
    const again = [review('pair/AB', 1, NOON)]
    expect(look(again, NOON + 1000)).toMatchObject({ next: 'AC', learning: 'AB' })
    expect(look(again, NOON + MINUTE)).toMatchObject({ next: 'AB' })
    // Nothing else is left, so there is no reason to wait.
    expect(look(again, NOON + 1000, { list: cards.slice(0, 1) })).toMatchObject({ next: 'AB' })
  })

  test('a known card is due on its day, from the morning on', () => {
    const known = [review('pair/AB', 3, NOON), review('pair/AB', 3, NOON + 10 * MINUTE)]
    const { progress } = look(known, NOON)
    const due = progress.get('pair/AB')!.due
    expect(due - NOON).toBeGreaterThan(DAY)
    const morning = new Date(due).setHours(4, 0, 0, 0)
    expect(look(known, morning - 1).due).toBe('')
    expect(look(known, morning).due).toBe('AB')
  })

  test('a changed answer starts the card over, and the old one brings its progress back', () => {
    const reviews = [review('pair/AB', 4, NOON)]
    const changed = [{ ...cards[0], answer: 'abbot' }]
    expect(look(reviews, NOON, { list: changed }).fresh).toBe('AB')
    expect(look(reviews, NOON, { list: [{ ...cards[0], answer: 'Word of  PAIR/AB ' }] }).fresh).toBe('')
    expect(look(reviews, NOON).fresh).toBe('AC AD')
  })

  test('the order in which reviews arrive from other devices does not matter', () => {
    const reviews = [review('pair/AB', 3, NOON), review('pair/AB', 1, NOON + DAY), review('pair/AB', 3, NOON + 3 * DAY)]
    const all = getProgress(cards, reviews, 0.9).get('pair/AB')!
    getProgress(cards, reviews.slice(0, 1), 0.9)
    expect(getProgress(cards, reviews, 0.9).get('pair/AB')).toEqual(all)
    expect(all.outcomes).toHaveLength(3)
  })
})

test('better grades come back later, and higher retention sooner', () => {
  const { 1: again, 2: hard, 3: good, 4: easy } = previewGrades(undefined, NOON, 0.9)
  expect(again).toBe(MINUTE)
  expect(good).toBe(10 * MINUTE)
  expect(hard).toBeGreaterThan(again)
  expect(hard).toBeLessThan(good)
  expect(easy).toBeGreaterThan(DAY)
  const known = getProgress(cards, [review('pair/AB', 4, NOON)], 0.9).get('pair/AB')
  expect(previewGrades(known, NOON + 8 * DAY, 0.95)[3]).toBeLessThan(previewGrades(known, NOON + 8 * DAY, 0.8)[3])
})

test('statistics, and when the next cards come', () => {
  const reviews = [
    review('pair/AB', 4, NOON - 20 * DAY),
    review('pair/AB', 3, NOON - 10 * DAY),
    review('pair/AC', 4, NOON - 9 * DAY),
    review('pair/AC', 1, NOON),
    review('pair/AD', 4, NOON),
  ]
  const { progress } = look(reviews, NOON)
  expect(getStats(progress, NOON)).toEqual({ today: 2, learnedToday: 1, learned: 2, weak: 1, retention: 0.5 })
  expect(getStats(new Map(), NOON).retention).toBeNull()
  expect(nextDay(cards, new Map(), NOON, 2)).toEqual({ days: 1, count: 2 })
  expect(nextDay(cards, new Map(), NOON, 0)).toBeNull()
  expect(nextDay(cards.slice(2), progress, NOON, 20)!.days).toBe(dayOf(progress.get('pair/AD')!.due) - dayOf(NOON))
})

test('5 years of reviews are replayed fast', () => {
  const list = Array.from({ length: 552 }, (_, i) => ({ id: `pair/${i}`, answer: 'x' }))
  const reviews = Array.from({ length: 20_000 }, (_, i) => review(`pair/${i % 552}`, 3, NOON + i * 60 * MINUTE, 'x'))
  const started = performance.now()
  getProgress(list, reviews, 0.9)
  expect(performance.now() - started).toBeLessThan(3000)
})

describe('cards of letter pairs', () => {
  const pairs: Pairs = new Map([
    ['BK', { word: 'book', note: 'heavy', changedAt: 1 }],
    ['AB', { word: 'abbey', note: '', changedAt: 2 }],
    ['CA', { word: 'Book', note: '', changedAt: 2 }],
    ['AX', { word: 'axe', note: '', changedAt: 1 }],
  ])
  const make = (changes: Partial<typeof DEFAULT_USER_SETTINGS.cards>) =>
    pairCards(pairs, { letters: 'ABCDEFGHIJKLMNOPQRSTUVWZ', cards: { ...DEFAULT_USER_SETTINGS.cards, ...changes } })

  test('are made for the letters in use, in the chosen order', () => {
    expect(make({}).map(({ pair }) => pair)).toEqual(['BK', 'AB', 'CA'])
    expect(make({ newOrder: 'alphabetical' }).map(({ pair }) => pair)).toEqual(['AB', 'BK', 'CA'])
    expect(make({ newOrder: 'random' })).toHaveLength(3)
    expect(pairsWith(make({ wordToPair: true }), 'book')).toEqual(['BK', 'CA'])
  })

  test('ask for the pair of a word only on a later day', () => {
    const list = make({ wordToPair: true })
    expect(list).toHaveLength(6)
    const reviews = [review('pair/BK', 4, NOON, 'book')]
    const fresh = (now: number) => getQueue(list, getProgress(list, reviews, 0.9), now, 20).fresh.map(({ id }) => id)
    expect(fresh(NOON)).toEqual(['pair/AB', 'pair/CA'])
    expect(fresh(NOON + DAY)).toEqual(['word/BK', 'pair/AB', 'pair/CA'])
  })
})
