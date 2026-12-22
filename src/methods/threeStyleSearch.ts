// The search behind the 3-style algs. `scripts/three-style.ts` runs it and writes the JSON files that the app
// bundles; the app itself never searches. Only the 3x3 and its outer layers and middle slices: no wide moves or rotations.
import { formatAlg, parseMoves, turnOf, type Move } from '../cube/alg.ts'
import { pieceStickers, turnPermutation, type Amount } from '../cube/geometry.ts'
import { letterTable, SPEFFZ, stickerOfLetter } from '../cube/lettering.ts'
import { methodOf } from '../cube/methods.ts'

export type SearchType = 'edge' | 'corner'

const FAMILIES = 'UDRLFBMES'
/** Same axis, different layers: they commute. */
const AXIS: Record<string, number> = { U: 1, D: 1, E: 1, R: 0, L: 0, M: 0, F: 2, B: 2, S: 2 }
/**
 * Ergonomics: R, U, D and M are the easiest, then F, E and S, then L and B, which need a regrip. A half turn of F, L or B
 * is one more. The decisions name R U D M as preferred and B/L as penalized.
 */
const PENALTY: Record<string, number> = { R: 0, U: 0, D: 0, M: 0, F: 1, E: 1, S: 1, L: 2, B: 2 }
const HALF_TURN_PENALTY: Record<string, number> = { F: 1, L: 1, B: 1 }
/** How much one point of penalty weighs against one move: two L or B moves cost as much as two more R, U, D or M moves. */
const PENALTY_WEIGHT = 0.5
/** For a setup whose last move merges into the commutator or turns on its axis: the commutator is then harder to see. */
const MERGE_COST = 1
const penaltyOf = (code: Code) => PENALTY[familyOf(code)] + (amountOf(code) === 2 ? (HALF_TURN_PENALTY[familyOf(code)] ?? 0) : 0)

/** A move as a number: family * 3 + amount - 1. */
type Code = number
const familyOf = (code: Code) => FAMILIES[Math.floor(code / 3)]
const amountOf = (code: Code) => ((code % 3) + 1) as Amount
const invertCode = (code: Code) => Math.floor(code / 3) * 3 + (2 - (code % 3))
const toMove = (code: Code): Move => ({ type: 'move', family: familyOf(code), amount: amountOf(code) })
const ALL_CODES: readonly Code[] = Array.from({ length: FAMILIES.length * 3 }, (_, i) => i)
const SIZE = 54

const PERMUTATIONS = ALL_CODES.map((code) => turnPermutation(3, turnOf(3, toMove(code))))

/** Where the sticker at each position goes. */
type Perm = Uint8Array
const identity = (): Perm => Uint8Array.from({ length: SIZE }, (_, i) => i)
function apply(perm: Perm, codes: readonly Code[]): Perm {
  const result = perm.slice()
  for (const code of codes) {
    const turn = PERMUTATIONS[code]
    for (let i = 0; i < SIZE; i++) result[i] = turn[result[i]]
  }
  return result
}
const permOf = (codes: readonly Code[]) => apply(identity(), codes)
const invertCodes = (codes: readonly Code[]) => codes.map(invertCode).reverse()

/** Merges and cancels moves, also across parallel layers, as `simplify` in alg.ts does. */
function simplifyCodes(codes: readonly Code[]): Code[] {
  const result: Code[] = []
  for (const code of codes) {
    const family = Math.floor(code / 3)
    let i = result.length - 1
    while (i >= 0 && AXIS[familyOf(result[i])] === AXIS[familyOf(code)] && Math.floor(result[i] / 3) !== family) i--
    if (i < 0 || Math.floor(result[i] / 3) !== family) {
      result.push(code)
      continue
    }
    const amount = ((result[i] % 3) + 1 + (code % 3) + 1) % 4
    if (amount) result[i] = family * 3 + amount - 1
    else result.splice(i, 1)
  }
  return result
}

/** Sequences without two moves of one layer next to each other, and parallel layers in one order only. */
function sequences(maxLength: number, codes: readonly Code[] = ALL_CODES): Code[][] {
  const all: Code[][] = [[]]
  let last: Code[][] = [[]]
  for (let length = 1; length <= maxLength; length++) {
    const next: Code[][] = []
    for (const sequence of last) {
      const previous = sequence.at(-1)
      for (const code of codes) {
        if (previous !== undefined) {
          const [a, b] = [Math.floor(previous / 3), Math.floor(code / 3)]
          if (a === b || (AXIS[FAMILIES[a]] === AXIS[FAMILIES[b]] && a > b)) continue
        }
        next.push([...sequence, code])
      }
    }
    for (const sequence of next) all.push(sequence)
    last = next
  }
  return all
}

const stickersOfType = (type: SearchType) => new Set(letterTable(3, type))

/** For a commutator that moves exactly three pieces of `type` and nothing else: its cycles of stickers. */
function pureCycles(perm: Perm, type: SearchType): number[][] | null {
  const own = stickersOfType(type)
  const moved: number[] = []
  for (let i = 0; i < SIZE; i++) {
    if (perm[i] === i) continue
    if (!own.has(i)) return null
    moved.push(i)
  }
  if (moved.length !== (type === 'edge' ? 6 : 9)) return null
  const cycles: number[][] = []
  const seen = new Set<number>()
  for (const start of moved) {
    if (seen.has(start)) continue
    const cycle = [start]
    seen.add(start)
    for (let next = perm[start]; next !== start; next = perm[next]) {
      cycle.push(next)
      seen.add(next)
    }
    if (cycle.length !== 3) return null
    cycles.push(cycle)
  }
  return cycles
}

type Pure = { a: Code[]; b: Code[] }
type Candidate = { setup: Code[]; pure: Pure; moves: number; penalty: number; cost: number; text: string }

const textOf = (codes: readonly Code[]) => formatAlg(codes.map(toMove), 3)
const commutatorText = ({ a, b }: Pure) => `[${textOf(a)}, ${textOf(b)}]`
const candidateText = (setup: readonly Code[], pure: Pure) =>
  setup.length ? `[${textOf(setup)}: ${commutatorText(pure)}]` : commutatorText(pure)
const expandCandidate = (setup: readonly Code[], { a, b }: Pure) =>
  simplifyCodes([...setup, ...a, ...b, ...invertCodes(a), ...invertCodes(b), ...invertCodes(setup)])

/**
 * The lowest cost first: moves, plus the weighed penalty, plus the cost of a merging setup. Then fewer moves, a shorter setup
 * and the text, so that the result never changes.
 */
const isBetter = (x: Candidate, y: Candidate) =>
  x.cost - y.cost || x.moves - y.moves || x.setup.length - y.setup.length || (x.text < y.text ? -1 : x.text > y.text ? 1 : 0)

function score(setup: Code[], pure: Pure): Candidate {
  const moves = expandCandidate(setup, pure)
  const penalty = moves.reduce((sum, code) => sum + penaltyOf(code), 0)
  const merges = setup.length > 0 && AXIS[familyOf(setup.at(-1)!)] === AXIS[familyOf(pure.a[0])]
  return {
    setup,
    pure,
    moves: moves.length,
    penalty,
    cost: moves.length + PENALTY_WEIGHT * penalty + (merges ? MERGE_COST : 0),
    text: candidateText(setup, pure),
  }
}

/** All pure commutators: an insert of up to three moves and an interchange of one, either way round. By their first sticker cycle. */
function pureCommutators(type: SearchType): Map<string, Pure[]> {
  const byCycle = new Map<string, Pure[]>()
  const inserts = sequences(3).filter((sequence) => sequence.length > 0)
  for (const insert of inserts) {
    for (const interchange of ALL_CODES) {
      // A move of the same axis next to it would merge with it or pass it: the commutator is then written differently.
      const axis = AXIS[familyOf(interchange)]
      if (axis === AXIS[familyOf(insert[0])] || axis === AXIS[familyOf(insert.at(-1)!)]) continue
      for (const [a, b] of [[insert, [interchange]], [[interchange], insert]]) {
        const perm = permOf([...a, ...b, ...invertCodes(a), ...invertCodes(b)])
        const cycles = pureCycles(perm, type)
        if (!cycles) continue
        // Every rotation of every sticker cycle, so that the lookup can start from any of them.
        for (const cycle of cycles)
          for (let r = 0; r < 3; r++) {
            const key = [0, 1, 2].map((i) => cycle[(i + r) % 3]).join()
            const list = byCycle.get(key) ?? []
            list.push({ a, b })
            byCycle.set(key, list)
          }
      }
    }
  }
  // Only the best few for each cycle: the setup decides the rest.
  for (const [key, list] of byCycle) {
    const best = list.map((pure) => score([], pure)).sort(isBetter).slice(0, 8).map(({ pure }) => pure)
    byCycle.set(key, best)
  }
  return byCycle
}

const bufferOf = (type: SearchType) => methodOf(type, '3style').buffer
const pieceOf = (type: SearchType, letter: string) => [...pieceStickers(3, stickerOfLetter(3, type, letter))].sort().join()

/** The targets of a buffer: every letter but those of the buffer piece. */
const targetsOf = (type: SearchType) => [...SPEFFZ].filter((letter) => pieceOf(type, letter) !== pieceOf(type, bufferOf(type)))

/** Pairs of targets on different pieces, the first before the second in Speffz order. */
const pairsOf = (type: SearchType) => {
  const targets = targetsOf(type)
  return targets.flatMap((first) =>
    targets.filter((second) => second > first && pieceOf(type, second) !== pieceOf(type, first)).map((second) => first + second),
  )
}

/** The inverse of a commutator alg as the app writes it: `[S: [A, B]]` becomes `[S: [B, A]]`. */
export function invertCommutator(text: string): string {
  const match = /^(\[[^:[\]]+: )?\[([^,[\]]+), ([^,[\]]+)\](\])?$/.exec(text)
  if (!match) throw new Error(`Not a commutator: ${text}`)
  const [, setup = '', a, b, close = ''] = match
  return `${setup}[${b}, ${a}]${close}`
}

/** The best commutator for every pair of targets on different pieces, from the buffer UF or UFR, sticker C. */
export function searchCommutators(type: SearchType, maxSetup = 3): Record<string, string> {
  const pures = pureCommutators(type)
  const setups = sequences(maxSetup)
  const pairs = pairsOf(type)
  const position = (letter: string) => stickerOfLetter(3, type, letter)
  const best = new Map<string, Candidate>()
  for (const setup of setups) {
    const perm = permOf(setup)
    const buffer = perm[position(bufferOf(type))]
    for (const pair of pairs) {
      // [S: P] cycles the stickers that S brings to the cycle of P.
      const key = [buffer, perm[position(pair[0])], perm[position(pair[1])]].join()
      const list = pures.get(key)
      if (!list) continue
      for (const pure of list) {
        const candidate = score(setup, pure)
        const current = best.get(pair)
        if (!current || isBetter(candidate, current) < 0) best.set(pair, candidate)
      }
    }
  }
  const missing = pairs.filter((pair) => !best.has(pair))
  if (missing.length) throw new Error(`No commutator for ${missing.join(' ')}`)
  const result: Record<string, string> = {}
  for (const pair of pairs) {
    const { text } = best.get(pair)!
    result[pair] = text
    result[pair[1] + pair[0]] = invertCommutator(text)
  }
  return Object.fromEntries(Object.entries(result).sort(([x], [y]) => (x < y ? -1 : 1)))
}

/** Where each sticker goes when the buffer piece is swapped with the piece of `first`, and then with that of `second`. */
function twoSwaps(type: SearchType, first: string, second: string): Perm {
  const perm = identity()
  const buffer = pieceStickers(3, stickerOfLetter(3, type, bufferOf(type)))
  for (const letter of [first, second]) {
    const target = pieceStickers(3, stickerOfLetter(3, type, letter))
    const swap = identity()
    buffer.forEach((sticker, side) => {
      swap[sticker] = target[side]
      swap[target[side]] = sticker
    })
    for (let i = 0; i < SIZE; i++) perm[i] = swap[perm[i]]
  }
  return perm
}

/**
 * The parts of a flip or twist alg: `base` turns only the buffer in the U layer, and the interchange, a U move, brings another
 * U-layer piece to the buffer. Edges: found by search. Corners: the twist of the OP and Orozco lessons.
 */
function turnersOfBuffer(type: SearchType): Code[][] {
  if (type === 'corner') return ["R' D R D' R' D R", "R' D' R D R' D' R"].map((text) => codesOf(text))
  const uLayer = [...Array(SIZE).keys()].filter((i) => permOf([0])[i] !== i || i < 9)
  const buffer = pieceStickers(3, stickerOfLetter(3, type, bufferOf(type)))
  const found: Code[][] = []
  const noU = ALL_CODES.filter((code) => familyOf(code) !== 'U')
  for (const sequence of sequences(5, noU)) {
    if (!sequence.length) continue
    const perm = permOf(sequence)
    const isFlipOnly = uLayer.every((i) => (buffer.includes(i) ? perm[i] === buffer[1 - buffer.indexOf(i)] : perm[i] === i))
    if (isFlipOnly) found.push(sequence)
  }
  return found
}

const codesOf = (text: string) => parseMoves(text, 3).map((move) => FAMILIES.indexOf(move.family) * 3 + move.amount - 1)

/** Algs for two targets of one piece: the buffer and that piece flip or twist in place. `[S: [X, U]]` and the like. */
export function searchTurns(type: SearchType, maxSetup = 3): Record<string, string> {
  const targets = targetsOf(type)
  // Pairs that do the same: both orders of a flip, and three pairs for each way to twist.
  const wanted = new Map<string, string[]>()
  for (const first of targets)
    for (const second of targets) {
      if (first === second || pieceOf(type, first) !== pieceOf(type, second)) continue
      const key = twoSwaps(type, first, second).join()
      wanted.set(key, [...(wanted.get(key) ?? []), first + second])
    }
  const best = new Map<string, Candidate>()
  const interchanges = codesOf("U U' U2")
  for (const base of turnersOfBuffer(type))
    for (const interchange of interchanges)
      for (const [a, b] of [[base, [interchange]], [[interchange], base]])
        for (const setup of sequences(maxSetup)) {
          const pure = { a, b }
          const key = permOf([...setup, ...a, ...b, ...invertCodes(a), ...invertCodes(b), ...invertCodes(setup)]).join()
          if (!wanted.has(key)) continue
          const candidate = score(setup, pure)
          const current = best.get(key)
          if (!current || isBetter(candidate, current) < 0) best.set(key, candidate)
        }
  const result: [string, string][] = []
  for (const [key, pairs] of wanted) {
    const found = best.get(key)
    if (!found) throw new Error(`No alg for ${pairs.join(' ')}`)
    for (const pair of pairs) result.push([pair, found.text])
  }
  return Object.fromEntries(result.sort(([x], [y]) => (x < y ? -1 : 1)))
}

/** Counts moves of an alg as the generator does, for tests. */
export const moveCount = (text: string) => simplifyCodes(codesOf(text)).length
