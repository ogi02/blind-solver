import { act, render, screen } from '@testing-library/react'
import i18n from 'i18next'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import '../i18n'
import type { Grade, Review } from './logs'
import { getProgress, getQueue, type Card } from './schedule'
import { useClock } from './useNow'
import { ContinueButton, Countdown } from './Waiting'

const NOON = new Date(2026, 2, 10, 12).getTime()
const SECOND = 1000
const cards: Card[] = ['a', 'b', 'c'].map((id) => ({ id, answer: id }))
const review = (card: string, grade: Grade, at = NOON): Review => ({ id: `${card}/${at}/${grade}`, card, answer: card, grade, at })

type Props = { reviews: Review[]; what?: 'card' | 'case'; isRest?: boolean }
function Screen({ reviews, what = 'card', isRest }: Props) {
  const [now, tick] = useClock(reviews)
  const progress = getProgress(cards, reviews, 0.9)
  const queue = getQueue(cards, progress, now, 0)
  return (
    <>
      <p data-testid="text">
        <Countdown what={what} queue={queue} progress={progress} now={now} onTick={tick} isRest={isRest} />
      </p>
      <ContinueButton what={what} queue={queue} onContinue={() => {}} />
    </>
  )
}
const text = () => screen.getByTestId('text').textContent
/** Second by second, because the next timer is set only after rendering. */
const pass = (time: number) => {
  for (; time > 0; time -= SECOND) act(() => vi.advanceTimersByTime(Math.min(time, SECOND)))
}

beforeEach(async () => {
  vi.useFakeTimers({ now: NOON })
  await act(() => i18n.changeLanguage('en'))
})
afterEach(() => {
  vi.useRealTimers()
})

test('one card: minutes, seconds in the last minute, and Continue exactly when it is ready', () => {
  render(<Screen reviews={[review('a', 3)]} />)
  expect(text()).toBe('Next card in 10 min')
  pass(8 * 60 * SECOND + 1)
  expect(text()).toBe('Next card in 2 min')
  pass(80 * SECOND)
  expect(text()).toBe('Next card in 40 s')
  pass(39 * SECOND)
  expect(text()).toBe('Next card in 1 s')
  expect(screen.queryByRole('button')).toBeNull()
  expect(screen.getByRole('status').textContent).toBe('')
  pass(SECOND)
  expect(text()).toBe('1 card ready')
  expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy()
  expect(screen.getByRole('status').textContent).toBe('The next card is ready.')
})

test('several cards, in both languages', async () => {
  const reviews = [review('a', 1), review('b', 3), review('c', 3)]
  const { rerender } = render(<Screen reviews={reviews} />)
  expect(text()).toBe('Next card in 1 min, all 3 in 10 min')
  pass(60 * SECOND)
  expect(text()).toBe('1 card ready, all 3 in 9 min')
  rerender(<Screen reviews={reviews} isRest />)
  expect(text()).toBe('2 more in 9 min')
  rerender(<Screen reviews={reviews} what="case" />)
  expect(text()).toBe('1 case ready, all 3 in 9 min')
  await act(() => i18n.changeLanguage('bg'))
  expect(text()).toBe('1 случай е готов, всичките 3 след 9 мин')
  pass(9 * 60 * SECOND)
  expect(text()).toBe('3 случая са готови')
})

test('two cards, and several at the same time', () => {
  const { rerender } = render(<Screen reviews={[review('a', 1), review('b', 3)]} />)
  expect(text()).toBe('Next card in 1 min, both in 10 min')
  rerender(<Screen reviews={[review('a', 3), review('b', 3)]} />)
  expect(text()).toBe('Next 2 cards in 10 min')
})

test('looks at the clock when the app is opened again', () => {
  render(<Screen reviews={[review('a', 3)]} />)
  vi.setSystemTime(NOON + 10 * 60 * SECOND)
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy()
})

test('a review from a moment ago that a sync brings is not one from the future', () => {
  const { rerender } = render(<Screen reviews={[]} />)
  // Also what is on the screen only for a moment.
  const observer = new MutationObserver(() => {})
  observer.observe(screen.getByRole('status'), { childList: true, characterData: true, subtree: true })
  act(() => vi.advanceTimersByTime(30 * SECOND))
  rerender(<Screen reviews={[review('a', 3, NOON + 20 * SECOND)]} />)
  expect(observer.takeRecords()).toEqual([])
  expect(text()).toBe('Next card in 10 min')
})

test('a new day is noticed at 4 in the morning, not at the next full minute', () => {
  const reviews = [review('a', 4, NOON - 60 * 24 * 60 * 60 * SECOND)]
  const due = getProgress(cards, reviews, 0.9).get('a')!.due
  const morning = new Date(due).setHours(4, 0, 0, 0)
  vi.setSystemTime(morning - 30 * SECOND)
  render(<Screen reviews={reviews} />)
  act(() => vi.advanceTimersByTime(30 * SECOND - 1))
  expect(screen.queryByRole('button')).toBeNull()
  act(() => vi.advanceTimersByTime(1))
  expect(text()).toBe('1 card ready')
})
