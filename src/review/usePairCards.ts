import { useMemo } from 'react'
import { usePairs } from '../pairs/pairs.ts'
import { useUserSettings } from '../settings/store.ts'
import { useReviews } from './logs.ts'
import { pairCards } from './pairCards.ts'

/** The cards of the letter pairs with all their reviews, or `null` until both are loaded. */
export function usePairCards() {
  const [{ letters, cards: settings }] = useUserSettings()
  const pairs = usePairs()
  const reviews = useReviews()
  return useMemo(
    () => (pairs && reviews ? { cards: pairCards(pairs, { letters, cards: settings }), reviews, settings } : null),
    [pairs, reviews, letters, settings],
  )
}
