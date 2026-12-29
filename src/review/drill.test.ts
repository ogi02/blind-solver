import { expect, test } from 'vitest'
import { answerCard, changeCards, countRound, getResult, hasAnswer, isFinished, startRound, type Round } from './drill'

/** Answers the first cards: "+" is right and "-" is wrong. */
const play = (round: Round<string>, answers: string) => [...answers].reduce((now, answer) => answerCard(now, answer === '+'), round)
/** In order, to know which card is which. */
const start = (cards: string, isOfMissed = false): Round<string> => ({ ...startRound([...cards], isOfMissed), queue: [...cards] })
const look = (round: Round<string>) => {
  const { done, again, total } = countRound(round)
  const { answered, firstTime, missed, next } = getResult(round)
  return { count: `${done} ${again} ${total}`, answered, firstTime, missed: missed.join(''), next: next.join('') }
}

test.each<[string, string, string, boolean, ReturnType<typeof look>]>([
  ['nothing answered', 'ABCD', '', false, { count: '0 0 4', answered: 0, firstTime: null, missed: '', next: '' }],
  ['closed after known cards', 'ABCD', '++', false, { count: '2 0 4', answered: 2, firstTime: 1, missed: '', next: '' }],
  ['closed after a missed card', 'ABCD', '+-', false, { count: '1 1 4', answered: 2, firstTime: 0.5, missed: 'B', next: 'B' }],
  ['missed, then known', 'AB', '-+', false, { count: '1 1 2', answered: 2, firstTime: 0.5, missed: 'A', next: 'A' }],
  ['missed, then known, to the end', 'AB', '-++', false, { count: '2 0 2', answered: 2, firstTime: 0.5, missed: 'A', next: 'A' }],
  ['one card missed again and again', 'A', '---', false, { count: '0 1 1', answered: 1, firstTime: 0, missed: 'A', next: 'A' }],
  ['all missed, one twice', 'ABC', '----', false, { count: '0 3 3', answered: 3, firstTime: 0, missed: 'ABC', next: 'ABC' }],
  ['missed cards: closed early', 'ABCD', '+-', true, { count: '1 1 4', answered: 2, firstTime: 0.5, missed: 'B', next: 'BCD' }],
  ['missed cards: closed early, all known so far', 'ABCD', '++', true, { count: '2 0 4', answered: 2, firstTime: 1, missed: '', next: 'CD' }],
  ['missed cards: to the end', 'ABCD', '++++', true, { count: '4 0 4', answered: 4, firstTime: 1, missed: '', next: '' }],
])('%s', (_, cards, answers, isOfMissed, expected) => {
  expect(look(play(start(cards, isOfMissed), answers))).toEqual(expected)
})

test('a card that is changed in the middle keeps its place and its numbers', () => {
  const make = (id: string) => ({ id, word: id })
  type Card = ReturnType<typeof make>
  const [a, b, c] = [...'abc'].map(make)
  const before = [false, true].reduce(answerCard<Card>, { ...startRound([a, b, c]), queue: [a, b, c] })
  const edited = { ...a, word: 'new' }
  const after = changeCards(before, (card) => (card.id === 'a' ? edited : card))
  expect(countRound(after)).toEqual(countRound(before))
  expect(after.queue).toEqual([c, edited])
  const end = [true, true].reduce(answerCard<Card>, after)
  expect(countRound(end)).toEqual({ done: 3, again: 0, total: 3 })
  expect(getResult(end)).toEqual({ answered: 3, firstTime: 2 / 3, missed: [edited], next: [edited] })
})

test('is over at the end or when it is closed, and nothing is answered after that', () => {
  const round = play(start('AB'), '+')
  expect([hasAnswer(start('AB')), hasAnswer(round)]).toEqual([false, true])
  expect([isFinished(round), isFinished({ ...round, isClosed: true }), isFinished(play(round, '+')), isFinished(start(''))]).toEqual([false, true, true, true])
  const end = play(round, '+')
  expect(play(end, '-')).toBe(end)
})

test('a round has every card once, in a random order', () => {
  const cards = Array.from({ length: 50 }, (_, i) => i)
  const { queue, total } = startRound(cards)
  expect([...queue].sort((a, b) => a - b)).toEqual(cards)
  expect(queue).not.toEqual(cards)
  expect(total).toBe(50)
})
