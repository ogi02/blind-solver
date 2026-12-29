// The flashcards of the letter pairs.
import { isPairOf, type Pairs } from '../pairs/pairs.ts'
import type { UserSettings } from '../settings/schema.ts'
import type { Review } from './logs.ts'
import { countedReviews, type Card } from './schedule.ts'

/** `word`: the pair is shown and the word is the answer. `pair`: the other way round. */
export type Asks = 'word' | 'pair'
export type PairCard = Card & { asks: Asks; pair: string; word: string; note: string }

export const pairCardId = (pair: string, asks: Asks = 'word') => (asks === 'word' ? `pair/${pair}` : `word/${pair}`)

/** Looks random, but is the same on every device and after every start. */
function shuffled(text: string): number {
  let hash = 2166136261
  for (const letter of text) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619)
  // Neighbours such as AB and AC would still be close to each other.
  return Math.imul(hash ^ (hash >>> 15), 2246822507) >>> 0
}

/** A card for each pair with a word, in the order in which new ones are introduced. */
export function pairCards(pairs: Pairs, { letters, cards }: Pick<UserSettings, 'letters' | 'cards'>): PairCard[] {
  const orders = {
    filled: (pair: string) => pairs.get(pair)!.changedAt,
    alphabetical: () => 0,
    random: shuffled,
  }
  const order = orders[cards.newOrder]
  const filled = [...pairs.keys()].filter((pair) => isPairOf(letters, pair))
  filled.sort((a, b) => order(a) - order(b) || (a < b ? -1 : 1))
  return filled.flatMap((pair) => {
    const { word, note } = pairs.get(pair)!
    const base = { pair, word, note, answer: word }
    const list: PairCard[] = [{ ...base, id: pairCardId(pair), asks: 'word' }]
    // The first card gives the answer to this one away, so it comes on another day.
    if (cards.wordToPair) list.push({ ...base, id: pairCardId(pair, 'pair'), asks: 'pair', after: pairCardId(pair) })
    return list
  })
}

/** How many cards lose their progress when these pairs get new words. One that had the new word before gets that progress back. */
export function countStartingOver(
  pairs: Pairs,
  changes: readonly { pair: string; word: string }[],
  settings: Pick<UserSettings, 'letters' | 'cards'>,
  reviews: readonly Review[],
): number {
  const words = new Map(changes.map(({ pair, word }) => [pair, word]))
  const cards = pairCards(pairs, settings).filter(({ pair }) => words.has(pair))
  const kept = countedReviews(cards.map((card) => ({ ...card, answer: words.get(card.pair)! })), reviews)
  return [...countedReviews(cards, reviews).keys()].filter((id) => !kept.has(id)).length
}

/** Every pair with this word is a right answer. */
export const pairsWith = (cards: readonly PairCard[], word: string) => [
  ...new Set(cards.filter((card) => card.word.toLowerCase() === word.toLowerCase()).map((card) => card.pair)),
]
