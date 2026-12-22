import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { useCaseSet, useOverrides } from '../methods/cases.ts'
import { useReviews } from '../review/logs.ts'
import { getProgress } from '../review/schedule.ts'
import { methodName } from '../settings/labels.ts'
import { useUserSettings } from '../settings/store.ts'
import { caseStats, deckCases, deckId, hasSpecials, sameMoves, type Deck, type DeckPart, type TrainFilter } from './deck.ts'
import { useLists } from './lists.ts'

export const deckPath = ({ set, part }: Deck) => `/train/${set.type}/${set.method}${part === 'specials' ? '/specials' : ''}`

export type Mode = 'srs' | 'drill'

export function readChoice(params: URLSearchParams): { mode: Mode; filter: TrainFilter } {
  const letter = (name: string) => (/^[A-X]$/.test(params.get(name) ?? '') ? params.get(name)! : '')
  return {
    mode: params.get('mode') === 'drill' ? 'drill' : 'srs',
    filter: { first: letter('first'), second: letter('second'), weak: params.has('weak'), list: params.get('list') ?? '' },
  }
}

export function writeChoice({ mode, filter: { first, second, weak, list } }: { mode: Mode; filter: TrainFilter }) {
  return new URLSearchParams({
    ...(mode === 'drill' && { mode }),
    ...(first && { first }),
    ...(second && { second }),
    ...(weak && { weak: '1' }),
    ...(list && { list }),
  }).toString()
}

export const useChoice = () => readChoice(useSearchParams()[0])

export function useDeckName() {
  const { t } = useTranslation()
  return ({ set, part }: Deck) => {
    const name = `${methodName(set.type, set.method)} · ${t(`pieces.${set.type}`)}`
    return part === 'specials' ? t('train.specialsOf', { name }) : name
  }
}

/** Everything about one deck, `undefined` while loading, `null` if there is no such deck. */
export function useDeck(type: string, method: string, part: DeckPart) {
  const set = useCaseSet(type, method)
  const overrides = useOverrides()
  const reviews = useReviews()
  const allLists = useLists()
  const [settings] = useUserSettings()
  const { letters, cards } = settings
  return useMemo(() => {
    if (set === null || (set && part === 'specials' && !hasSpecials(set))) return null
    if (!set || !overrides || !reviews || !allLists) return undefined
    const deck: Deck = { set, part }
    const cases = deckCases(deck, overrides, letters, cards.newOrder)
    const id = deckId(deck)
    return {
      deck,
      cases,
      reviews,
      stats: caseStats(cases, reviews),
      progress: getProgress(cases, reviews, cards.retention, sameMoves),
      lists: allLists.filter((list) => list.deck === id),
      cards,
      letters,
    }
  }, [set, part, overrides, reviews, allLists, letters, cards])
}

export type DeckData = NonNullable<ReturnType<typeof useDeck>>
