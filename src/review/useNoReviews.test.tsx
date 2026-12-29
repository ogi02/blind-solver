import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { db } from '../data/db'
import type { AccountState } from '../sync/account'
import { createReview, saveReview } from './logs'
import { useNoReviews } from './useNoReviews'

const state = vi.hoisted(() => ({ now: {} as Partial<AccountState> }))
vi.mock('../sync/account.ts', () => ({ useAccount: () => state.now }))

const EMAIL = 'cuber@example.com'
const open = (first: Partial<AccountState>) => {
  state.now = first
  /** Every value that was on the screen. */
  const seen: boolean[] = []
  const { rerender } = renderHook(() => void seen.push(useNoReviews()))
  const change = (next: Partial<AccountState>) => {
    state.now = next
    rerender()
  }
  return { seen, change }
}
/** Time for a look at the database. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))

beforeEach(() => db.wipe())

test('without an account: once that is known', async () => {
  const { seen, change } = open({ email: null, isKnown: false, status: 'syncing' })
  await settle()
  expect(seen).not.toContain(true)
  change({ email: null, isKnown: true, status: 'syncing' })
  await waitFor(() => expect(seen.at(-1)).toBe(true))
})

test('with an account: only after a sync, and then also during the next one', async () => {
  const { seen, change } = open({ email: EMAIL, isKnown: true, status: 'syncing' })
  for (const status of ['offline', 'failed', 'expired', 'syncing'] as const) {
    change({ email: EMAIL, isKnown: true, status })
    await settle()
  }
  expect(seen).not.toContain(true)
  change({ email: EMAIL, isKnown: true, status: 'synced' })
  await waitFor(() => expect(seen.at(-1)).toBe(true))
  change({ email: EMAIL, isKnown: true, status: 'syncing' })
  await settle()
  expect(seen.at(-1)).toBe(true)
})

test('never when the sync brings reviews', async () => {
  const { seen, change } = open({ email: EMAIL, isKnown: true, status: 'syncing' })
  await saveReview(db, createReview('word/AB', 'abbey', 3, 1))
  change({ email: EMAIL, isKnown: true, status: 'synced' })
  await settle()
  expect(seen).not.toContain(true)
})

test('grades of the old algorithm trainer are no reviews of flashcards', async () => {
  await saveReview(db, createReview('alg/edge/op/A', 'x', 3, 1))
  const { seen } = open({ email: null, isKnown: true, status: 'syncing' })
  await waitFor(() => expect(seen.at(-1)).toBe(true))
})
