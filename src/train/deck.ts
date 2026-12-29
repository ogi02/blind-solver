// The cases of the alg trainer: one drill per case set, with parity, flips and twists among the letters (#99).
import { formatAlg, parseMoves, stickerOfLetter, type Move } from '../cube'
import { pieceStickers } from '../cube/geometry.ts'
import { defaultAlg, letterToSolve, overrideId, targetMoves, writtenOut, type CaseAlg, type CaseSet, type InPlace, type Overrides } from '../methods/cases.ts'

/** Two stickers of one piece: a flip or twist of it and the buffer. */
export function isSamePiece(set: CaseSet, pair: string) {
  const first = stickerOfLetter(set.size, set.type, pair[0])
  return pieceStickers(set.size, first).includes(stickerOfLetter(set.size, set.type, pair[1]))
}

export type TrainCase = {
  /** Within the set: "L", "C2" for C as the second target of a pair, "AB", "parity", or the id of a flip or twist. */
  key: string
  kind: 'target' | 'second' | 'pair' | 'flip' | 'parity' | 'inPlace'
  /** The Speffz letters of the targets, empty for parity and for a flip or twist without letters. */
  letters: string
  /** Only for `inPlace`. */
  inPlace?: InPlace
  /** What is shown as the alg. */
  alg: CaseAlg
  isOwn: boolean
  /** The whole alg is done backwards, as for the second target with Orozco. */
  isBackwards: boolean
  /** Everything that the user turns. */
  moves: string
}

/** Every case of the set that needs moves. */
export function trainCases(set: CaseSet, overrides: Overrides): TrainCase[] {
  const own = (letters: string) => overrides.get(overrideId(set, letters))
  const algOf = (letters: string) => own(letters) ?? defaultAlg(set, letters)
  const write = (moves: readonly Move[]) => formatAlg(moves, set.size)
  /** The target at this place in a pair, from 0. */
  const target = (key: string, kind: TrainCase['kind'], letters: string, index: number): TrainCase => {
    const solved = letterToSolve(set, letters, index)
    return {
      key,
      kind,
      letters,
      alg: algOf(solved),
      isOwn: own(solved) !== undefined,
      isBackwards: index === 1 && hasTargetChoice(set),
      moves: set.byPair ? writtenOut(set, algOf(solved)) : write(targetMoves(set, letters, index, algOf(solved))),
    }
  }
  const withoutLetters = (key: string, kind: TrainCase['kind'], text: string, inPlace?: InPlace): TrainCase => ({
    key,
    kind,
    letters: '',
    inPlace,
    alg: { text, isSetup: false },
    isOwn: false,
    isBackwards: false,
    moves: write(parseMoves(text, set.size)),
  })

  const list: TrainCase[] = []
  for (const letters of Object.keys(set.cases)) {
    if (set.byPair) {
      list.push(target(letters, isSamePiece(set, letters) ? 'flip' : 'pair', letters, 0))
      continue
    }
    // The helper needs nothing.
    if (set.effect(letters).length === 0) continue
    list.push(target(letters, 'target', letters, 0))
    // The second target of a pair: another letter's alg (M2), or the alg backwards (Orozco).
    if (letterToSolve(set, letters, 1) !== letters || hasTargetChoice(set)) list.push(target(`${letters}2`, 'second', letters, 1))
  }
  if (set.parity) list.push(withoutLetters('parity', 'parity', set.parity))
  for (const inPlace of set.inPlace ?? []) list.push(withoutLetters(inPlace.id, 'inPlace', inPlace.alg, inPlace))
  return list
}

export type TargetChoice = 'first' | 'second' | 'both'
/** What to drill: Speffz letters, or empty for any, and the place of the target in its pair. */
export type Choice = { first: string; second: string; target: TargetChoice }
export const EVERYTHING: Choice = { first: '', second: '', target: 'both' }

/** Whether every letter has an alg for both places in a pair, so that one of them can be drilled alone (#119). */
export const hasTargetChoice = (set: CaseSet) => set.swap?.isInterchange === true

/** With a letter chosen, only the pairs that have it: parity has none. A twist is not a 2nd target, so it comes with the 1st. */
export const chooseCases = (cases: readonly TrainCase[], { first, second, target }: Choice) =>
  cases.filter(
    ({ letters, kind }) =>
      (!first || letters[0] === first) && (!second || letters[1] === second) && (target === 'both' || (kind === 'second') === (target === 'second')),
  )

/** All keys in random order. The one that came last is not the first, so that no case comes twice in a row. */
export function newRound(keys: readonly string[], last?: string, random: () => number = Math.random): string[] {
  const round = [...keys]
  const below = (limit: number) => Math.floor(random() * limit)
  const swap = (i: number, j: number) => {
    ;[round[i], round[j]] = [round[j], round[i]]
  }
  for (let i = round.length - 1; i > 0; i--) swap(i, below(i + 1))
  if (round.length > 1 && round[0] === last) swap(0, 1 + below(round.length - 1))
  return round
}

/** The way through a drill, from the first case since it was opened. */
export type Walk = {
  /** Whole rounds, one after the other. The last one is not changed by going back, so nothing in it comes twice. */
  order: readonly string[]
  /** The place in `order` that is shown. */
  at: number
  /** The places whose alg was shown. */
  opened: ReadonlySet<number>
}
export const startWalk = (keys: readonly string[], random?: () => number): Walk => ({ order: newRound(keys, undefined, random), at: 0, opened: new Set() })
export const goNext = (walk: Walk, keys: readonly string[], random?: () => number): Walk => ({
  ...walk,
  at: walk.at + 1,
  order: walk.at + 1 < walk.order.length ? walk.order : [...walk.order, ...newRound(keys, walk.order[walk.at], random)],
})
export const goBack = (walk: Walk): Walk => (walk.at > 0 ? { ...walk, at: walk.at - 1 } : walk)
export const openAlg = (walk: Walk): Walk => ({ ...walk, opened: new Set(walk.opened).add(walk.at) })
