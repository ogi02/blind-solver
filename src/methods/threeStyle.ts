// 3-style: every pair of targets is one commutator from the buffer UF (edges) or UFR (corners), sticker C.
// The algs come from the search in threeStyleSearch.ts, written to the JSON files by scripts/three-style.ts.
import { letterOfSticker, stickerOfLetter, type Cycle } from '../cube'
import { pieceStickers } from '../cube/geometry.ts'
import { methodOf } from '../cube/methods.ts'
import type { CaseSet } from './cases.ts'

/** Swaps UF and UR, and UFR and UBR. */
export const J_PERM = "R U R' F' R U R' U' R' F R2 U' R' U'"

/**
 * What a pair does: the buffer piece is swapped with the piece of the first target, then with that of the second.
 * Two pieces are a 3-cycle; two stickers of one piece flip or twist it and the buffer. One sticker cycle per group of pieces.
 */
export function pairEffect(type: 'edge' | 'corner', letters: string): Cycle[] {
  const stickers = (letter: string) => pieceStickers(3, stickerOfLetter(3, type, letter))
  const buffer = stickers(methodOf(type, '3style').buffer)
  const goes = new Map<number, number>()
  const where = (sticker: number) => goes.get(sticker) ?? sticker
  for (const letter of letters) {
    const target = stickers(letter)
    const swap = new Map(buffer.flatMap((sticker, side) => [[sticker, target[side]], [target[side], sticker]] as const))
    for (const sticker of [...buffer, ...target, ...goes.keys()]) if (!goes.has(sticker)) goes.set(sticker, sticker)
    for (const [sticker, now] of goes) goes.set(sticker, swap.get(now) ?? now)
  }
  const cycles: Cycle[] = []
  const done = new Set<number>()
  for (const start of [...goes.keys()].sort((a, b) => a - b)) {
    if (done.has(start) || where(start) === start) continue
    const cycle = [start]
    for (let next = where(start); next !== start; next = where(next)) cycle.push(next)
    for (const sticker of cycle) for (const side of pieceStickers(3, sticker)) done.add(side)
    cycles.push({ type, letters: cycle.map((sticker) => letterOfSticker(3, sticker)!.letter) })
  }
  return cycles
}

const threeStyle = (type: 'edge' | 'corner', load: CaseSet['load']): CaseSet => ({
  id: `${type}/3style`,
  type,
  method: '3style',
  size: 3,
  byPair: true,
  // An odd number of targets: the last one as a pair with UR or UBR, and the J-perm at the end.
  lastTarget: 'B',
  parity: J_PERM,
  effect: (letters) => pairEffect(type, letters),
  // About 30 kB together: a file of their own, so that the app starts without them.
  cases: {},
  load,
})

export const THREE_STYLE_EDGES = threeStyle('edge', () => import('./three-style-edges.json').then((file) => file.default))
export const THREE_STYLE_CORNERS = threeStyle('corner', () => import('./three-style-corners.json').then((file) => file.default))
