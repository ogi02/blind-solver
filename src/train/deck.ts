// The alg trainer's decks: one per case set, and one of specials (parity, flips, twists) where the set has them.
// A card per case; its answer is the moves of the alg in use, so that an own alg starts the card over (#13).
import {
  applyMoves,
  formatAlg,
  invert,
  parseMoves,
  solvedCube,
  stickerOfLetter,
  toDisplay,
  type Move,
} from '../cube'
import { pieceStickers } from '../cube/geometry.ts'
import { dayOf } from '../review/days.ts'
import type { Grade, Review } from '../review/logs.ts'
import { getQueue, type Card, type Progress } from '../review/schedule.ts'
import { defaultAlg, letterToSolve, overrideId, targetMoves, type CaseAlg, type CaseSet, type Overrides } from '../methods/cases.ts'
import type { NewCardOrder } from '../settings/schema.ts'

export type DeckPart = 'algs' | 'specials'
export type Deck = { set: CaseSet; part: DeckPart }

export const deckId = ({ set, part }: Deck) => (part === 'specials' ? `${set.id}/specials` : set.id)

/** Two stickers of one piece: a flip or twist of it and the buffer. */
export function isSamePiece(set: CaseSet, pair: string) {
  const first = stickerOfLetter(set.size, set.type, pair[0])
  return pieceStickers(set.size, first).includes(stickerOfLetter(set.size, set.type, pair[1]))
}

export const hasSpecials = (set: CaseSet) => set.parity !== undefined || set.byPair === true
export const decksOf = (set: CaseSet): Deck[] => [
  { set, part: 'algs' },
  ...(hasSpecials(set) ? [{ set, part: 'specials' as const }] : []),
]

export type CaseKind = 'target' | 'second' | 'pair' | 'flip' | 'parity'

export type TrainCase = Card & {
  /** Within the set: "L", "C2" for C as the second target of a pair, "AB", or "parity". */
  key: string
  kind: CaseKind
  /** The Speffz letters of the targets, empty for parity. */
  letters: string
  /** What is shown as the alg. */
  alg: CaseAlg
  /** The case of the set whose alg this is, `null` for parity. */
  algCase: string | null
  isOwn: boolean
  /** The whole alg is done backwards, as for the second target with Orozco. */
  isBackwards: boolean
  /** Everything that the user turns. */
  moves: Move[]
}

/** In the review logs. Only spaced repetition uses these; a drill has its own (see `drillCardId`). */
export const caseCardId = (set: CaseSet, key: string) => `alg/${set.method}:${set.type}:${key}`
export const drillCardId = (cardId: string) => `drill/${cardId}`

/** Algs are compared move for move: `r` is not `R`. */
export const sameMoves = (a: string, b: string) => a === b

/** Looks random, but is the same on every device. The same as for letter pairs. */
function shuffled(text: string): number {
  let hash = 2166136261
  for (const letter of text) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619)
  return Math.imul(hash ^ (hash >>> 15), 2246822507) >>> 0
}

const isEmpty = (set: CaseSet, letters: string) => set.effect(letters).length === 0

/** Every case of the deck, in the order in which new cards come: by the user's letters, or random. */
export function deckCases(deck: Deck, overrides: Overrides, scheme: string, order: NewCardOrder = 'alphabetical'): TrainCase[] {
  const { set, part } = deck
  const own = (letters: string) => overrides.get(overrideId(set, letters))
  const algOf = (letters: string) => own(letters) ?? defaultAlg(set, letters)
  const make = (key: string, kind: CaseKind, letters: string, algCase: string | null, alg: CaseAlg, moves: Move[], isBackwards = false): TrainCase => ({
    id: caseCardId(set, key),
    answer: formatAlg(moves, set.size),
    key,
    kind,
    letters,
    alg,
    algCase,
    isOwn: algCase !== null && own(algCase) !== undefined,
    isBackwards,
    moves,
  })
  const keys = Object.keys(set.cases)
  const list: TrainCase[] = []
  if (part === 'specials') {
    if (set.parity) list.push(make('parity', 'parity', '', null, { text: set.parity, isSetup: false }, parseMoves(set.parity, set.size)))
    if (set.byPair) {
      for (const pair of keys.filter((pair) => isSamePiece(set, pair)))
        list.push(make(pair, 'flip', pair, pair, algOf(pair), targetMoves(set, pair, 0, algOf(pair))))
    }
  } else if (set.byPair) {
    for (const pair of keys.filter((pair) => !isSamePiece(set, pair)))
      list.push(make(pair, 'pair', pair, pair, algOf(pair), targetMoves(set, pair, 0, algOf(pair))))
  } else {
    for (const letter of keys.filter((letter) => !isEmpty(set, letter))) {
      list.push(make(letter, 'target', letter, letter, algOf(letter), targetMoves(set, letter, 0, algOf(letter))))
      // The second target of a pair: another letter's alg (M2), or the alg backwards (Orozco).
      const solved = letterToSolve(set, letter, 1)
      if (solved !== letter || set.swap?.isInterchange) {
        const alg = algOf(solved)
        list.push(make(`${letter}2`, 'second', letter, solved, alg, targetMoves(set, letter, 1, alg), set.swap?.isInterchange === true))
      }
    }
  }
  const sortKey = (item: TrainCase) => (item.kind === 'parity' ? '' : toDisplay(item.letters, scheme) + (item.kind === 'second' ? '2' : ''))
  const byLetters = (a: TrainCase, b: TrainCase) => (sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : 0)
  return order === 'random' ? list.sort((a, b) => shuffled(a.id) - shuffled(b.id) || byLetters(a, b)) : list.sort(byLetters)
}

/** "AB", "C2" or "parity", in the user's letters, as typed into a list. */
export const caseToken = (item: Pick<TrainCase, 'kind' | 'letters'>, scheme: string) =>
  item.kind === 'parity' ? 'parity' : toDisplay(item.letters, scheme) + (item.kind === 'second' ? '2' : '')

export type CaseStats = {
  seen: number
  /** Graded better than Again. */
  passed: number
  /** The last grade for the alg in use, in either mode. */
  last: Grade | null
}

/** Times seen and success over all reviews of the case, in both modes and with earlier algs too (the history is kept). */
export function caseStats(cases: readonly TrainCase[], reviews: readonly Review[]): Map<string, CaseStats> {
  const byId = new Map<string, TrainCase>()
  for (const item of cases) {
    byId.set(item.id, item)
    byId.set(drillCardId(item.id), item)
  }
  const result = new Map<string, CaseStats>(cases.map(({ id }) => [id, { seen: 0, passed: 0, last: null }]))
  // Reviews come oldest first, so the last one that matches wins.
  for (const review of reviews) {
    const item = byId.get(review.card)
    if (!item) continue
    const stats = result.get(item.id)!
    stats.seen++
    if (review.grade > 1) stats.passed++
    if (sameMoves(review.answer, item.answer)) stats.last = review.grade
  }
  return result
}

/** Weak: the last grade for the alg in use was Again or Hard. */
export const isWeakCase = (stats: CaseStats | undefined) => stats?.last != null && stats.last <= 2

export type TrainFilter = {
  /** Speffz letters, or empty for any. */
  first: string
  second: string
  weak: boolean
  /** The id of a saved list, or empty. */
  list: string
}

export const NO_FILTER: TrainFilter = { first: '', second: '', weak: false, list: '' }

export function filterCases(
  cases: readonly TrainCase[],
  { first, second, weak, list }: TrainFilter,
  stats: ReadonlyMap<string, CaseStats>,
  listKeys?: ReadonlySet<string>,
): TrainCase[] {
  return cases.filter(
    (item) =>
      (!first || item.letters[0] === first) &&
      (!second || item.letters[1] === second) &&
      (!weak || isWeakCase(stats.get(item.id))) &&
      (!list || listKeys?.has(item.key) === true),
  )
}

/**
 * What is left today of the chosen cases. The new-card limit is per deck: new cards of the deck
 * seen today count, also those outside the filter.
 */
export function chosenQueue<T extends Card>(
  all: readonly T[],
  chosen: readonly T[],
  progress: ReadonlyMap<string, Progress>,
  now: number,
  newPerDay: number,
) {
  const today = dayOf(now)
  const newToday = (cards: readonly T[]) => cards.filter(({ id }) => progress.has(id) && dayOf(progress.get(id)!.first) === today).length
  return getQueue(chosen, progress, now, Math.max(0, newPerDay - (newToday(all) - newToday(chosen))))
}

const centersSolved = (moves: readonly Move[]) => {
  const { stickers } = applyMoves(solvedCube(3), moves)
  return [...stickers.keys()].every((position) => pieceStickers(3, position).length > 1 || stickers[position] === position)
}

/**
 * What the 3x3 solver needs for the setup scramble of a case: the state before the alg, as moves on a solved cube,
 * with the centers solved; and the moves to add after the solver's scramble. An M2 alg turns the M slice, so its
 * scramble ends with M2. `null` if the alg turns the cube in a way that cannot be undone like this.
 */
export function setupRequest(set: CaseSet, moves: readonly Move[]): { state: string; after: string } | null {
  if (set.size !== 3) return null
  const before = invert(moves)
  for (const fix of ['', set.leaves ?? '']) {
    const fixMoves = parseMoves(fix, 3)
    if (centersSolved([...before, ...fixMoves]))
      return { state: formatAlg([...before, ...fixMoves], 3), after: formatAlg(invert(fixMoves), 3) }
  }
  return null
}

/** 4x4 and 5x5: the alg backwards, shown only after the alg. */
export const inverseSetup = (set: CaseSet, moves: readonly Move[]) => formatAlg(invert(moves), set.size)
