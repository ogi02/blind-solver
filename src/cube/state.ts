// Cube state and questions about it.
import { expand, turnOf, type AlgNode, type Move } from './alg.ts'
import { faceOfIndex, pieceStickers, stickerIndex, turnPermutation, type Amount, type CubeSize } from './geometry.ts'
import { letterTable, SPEFFZ, stickerOfLetter, type PieceType } from './lettering.ts'

/**
 * `stickers[position]` is the home position of the sticker that is there now, so stickers of the
 * same colour stay distinguishable. Positions are fixed in space: rotations move the centers.
 */
export type CubeState = { readonly n: CubeSize; readonly stickers: Uint8Array }

export const solvedCube = (n: CubeSize): CubeState => ({
  n,
  stickers: Uint8Array.from({ length: 6 * n * n }, (_, i) => i),
})

export function applyMoves({ n, stickers }: CubeState, moves: readonly Move[]): CubeState {
  let current = stickers
  for (const move of moves) {
    const permutation = turnPermutation(n, turnOf(n, move))
    const next = new Uint8Array(current.length)
    for (let i = 0; i < next.length; i++) next[permutation[i]] = current[i]
    current = next
  }
  return { n, stickers: current }
}

export const applyAlg = (state: CubeState, nodes: readonly AlgNode[]) => applyMoves(state, expand(nodes))

type ColourOption = {
  /** Centers of the same colour count as equal. */
  centersByColour?: boolean
}

const isSame = (n: CubeSize, home: number, wanted: number, centersByColour: boolean) =>
  home === wanted ||
  (centersByColour &&
    pieceStickers(n, home).length === 1 &&
    pieceStickers(n, wanted).length === 1 &&
    faceOfIndex(n, home) === faceOfIndex(n, wanted))

/** Without a piece type, checks the whole cube including the fixed centers. */
export function isSolved(
  { n, stickers }: CubeState,
  type?: PieceType,
  { centersByColour = true }: ColourOption = {},
): boolean {
  const positions = type ? letterTable(n, type) : [...stickers.keys()]
  return positions.every((position) => isSame(n, stickers[position], position, centersByColour))
}

/** The Speffz letter of the sticker that is now at the position of `letter`. */
export function letterAt({ n, stickers }: CubeState, type: PieceType, letter: string): string {
  return SPEFFZ[letterTable(n, type).indexOf(stickers[stickerOfLetter(n, type, letter)])]
}

export type PieceStatus = 'solved' | 'flipped' | 'twisted-cw' | 'twisted-ccw' | 'elsewhere'

/**
 * How the piece in the slot of `letter` sits. A corner is twisted clockwise when each sticker has
 * moved one place clockwise, looking at the corner from outside.
 */
export function pieceStatus({ n, stickers }: CubeState, type: PieceType, letter: string): PieceStatus {
  const slot = pieceStickers(n, stickerOfLetter(n, type, letter))
  const shift = slot.indexOf(stickers[slot[0]])
  if (shift < 0) return 'elsewhere'
  if (shift === 0) return 'solved'
  if (slot.length === 2) return 'flipped'
  // Slots are listed clockwise: the sticker now in place 0 came from place `shift`.
  return shift === 2 ? 'twisted-cw' : 'twisted-ccw'
}

/** All 24 ways to hold a cube. */
const ROTATIONS: readonly (readonly Move[])[] = (() => {
  const turn = (family: string, amount: number): Move[] =>
    amount ? [{ type: 'move', family, amount: amount as Amount }] : []
  const topFace = [turn('x', 0), turn('x', 1), turn('x', 2), turn('x', 3), turn('z', 1), turn('z', 3)]
  return topFace.flatMap((tilt) => [0, 1, 2, 3].map((amount) => [...tilt, ...turn('y', amount)]))
})()

/**
 * Rotates the whole cube back so that the U and F centers are home, or on 4x4, which has no fixed
 * centers, the DBL corner: on 4x4, an alg that moves DBL (such as `L`) therefore looks rotated.
 * Returns `null` if no rotation does that.
 */
export function normalizeOrientation(state: CubeState): CubeState | null {
  const { n } = state
  const middle = (n - 1) / 2
  const anchors =
    n === 4
      ? pieceStickers(n, stickerIndex(n, 'D', n - 1, 0))
      : [stickerIndex(n, 'U', middle, middle), stickerIndex(n, 'F', middle, middle)]
  for (const rotation of ROTATIONS) {
    const rotated = applyMoves(state, rotation)
    if (anchors.every((position) => rotated.stickers[position] === position)) return rotated
  }
  return null
}

type CycleOptions = ColourOption & {
  /** Ignore a whole-cube rotation left by the alg. */
  upToRotation?: boolean
}

/**
 * A piece type and the stickers that take each other's place, the last one going to the first.
 * All stickers of one piece turn it in place: ["U", "K"] is a flipped DF.
 */
export type Cycle = { type: PieceType; letters: readonly string[] }

/**
 * Whether the alg moves the sticker at each listed position to the next one, the last to the first,
 * and leaves everything else solved. For a memo pair "AB" the cycle is buffer, A, B.
 */
export const cyclesExactly = (
  n: CubeSize,
  moves: readonly Move[],
  type: PieceType,
  cycle: readonly string[],
  options?: CycleOptions,
) => permutesExactly(n, moves, [{ type, letters: cycle }], options)

/** The same for several cycles at once, such as an edge swap that also swaps two corners. */
export function permutesExactly(
  n: CubeSize,
  moves: readonly Move[],
  cycles: readonly Cycle[],
  { centersByColour = false, upToRotation = false }: CycleOptions = {},
): boolean {
  const expected = solvedCube(n).stickers.slice()
  const written = new Set<number>()
  for (const { type, letters } of cycles) {
    for (const [i, letter] of letters.entries()) {
      const from = pieceStickers(n, stickerOfLetter(n, type, letter))
      const to = pieceStickers(n, stickerOfLetter(n, type, letters[(i + 1) % letters.length]))
      // Two pieces, or two sides of one, cannot come to the same place.
      if (from.some((sticker, side) => written.has(to[side]) && expected[to[side]] !== sticker)) return false
      from.forEach((sticker, side) => {
        written.add(to[side])
        expected[to[side]] = sticker
      })
    }
  }
  const state = applyMoves(solvedCube(n), moves)
  // Tries every rotation: the cycle itself may move the pieces that normalizeOrientation relies on.
  return (upToRotation ? ROTATIONS : [[]]).some((rotation) =>
    applyMoves(state, rotation).stickers.every((home, position) =>
      isSame(n, home, expected[position], centersByColour),
    ),
  )
}
