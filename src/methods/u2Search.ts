// The search for clean U2 setups (#15, #16): from every center to the helper, with nothing else of the U layer moved.
import { turnPermutation, stickersOf, type CubeSize } from '../cube/geometry.ts'
import { formatAlg, turnOf, type Move } from '../cube/alg.ts'
import { letterTable, SPEFFZ } from '../cube/lettering.ts'
import { methodOf } from '../cube/methods.ts'

export type U2CenterType = 'xcenter' | 'tcenter'

type SearchConfig = {
  /** The cubes that every setup must be clean on. */
  sizes: readonly CubeSize[]
  /** The helper's Speffz letter. */
  helper: string
  /** No U turns: they would move the U layer itself. In this order, which also orders commuting moves. */
  families: readonly string[]
  /** Moves that are harder to do, as in the 3-style ranking: 0 easy, 2 hardest. */
  penalty: Readonly<Record<string, number>>
}

const AXIS: Record<string, number> = { r: 0, R: 0, l: 0, M: 0, u: 1, d: 1, D: 1, E: 1, F: 2, f: 2, b: 2, S: 2 }

const CONFIGS: Record<U2CenterType, SearchConfig> = {
  // x-centers: the same setups on 4x4 and 5x5, so no middle slices.
  xcenter: {
    sizes: [5, 4],
    helper: methodOf('xcenter', 'u2').helper!,
    families: ['r', 'u', 'R', 'F', 'D', 'd', 'f', 'l', 'b'],
    penalty: { r: 0, u: 0, R: 0, F: 1, D: 1, d: 1, f: 1, l: 2, b: 2 },
  },
  // +-centers are only on a 5x5, and the middle slices move them: M and E are as hard as f or d, S as l or b.
  tcenter: {
    sizes: [5],
    helper: methodOf('tcenter', 'u2').helper!,
    families: ['r', 'u', 'R', 'F', 'D', 'd', 'f', 'M', 'E', 'l', 'b', 'S'],
    penalty: { r: 0, u: 0, R: 0, F: 1, D: 1, d: 1, f: 1, M: 1, E: 1, l: 2, b: 2, S: 2 },
  },
}

/** The stickers of the U layer: the U face and the top row of the four faces around it. */
function uLayer(n: CubeSize): number[] {
  return stickersOf(n).filter(({ piece }) => piece[1] === n - 1).map(({ index }) => index)
}

/**
 * The shortest setups, by target. The search goes from the helper outwards: the inverse of a setup takes the
 * sticker at the helper to the target and leaves the rest of the U layer alone.
 */
export function searchU2Setups(type: U2CenterType, maxLength = 6): Record<string, string> {
  const { sizes, helper: helperLetter, families, penalty } = CONFIGS[type]
  const MOVES: readonly Move[] = families.flatMap((family) => ([1, 2, 3] as const).map((amount) => ({ type: 'move' as const, family, amount })))
  const permutations = sizes.map((n) => MOVES.map((move) => turnPermutation(n, turnOf(n, move))))
  const tracked = sizes.map(uLayer)
  const helper = sizes.map((n) => letterTable(n, type)[SPEFFZ.indexOf(helperLetter)])
  const best = new Map<string, { cost: number; text: string }>()
  const path: number[] = []

  const visit = (positions: number[][], depth: number) => {
    if (path.length > 0) record(positions)
    if (depth === 0) return
    const last = path.at(-1)
    for (let m = 0; m < MOVES.length; m++) {
      if (last !== undefined) {
        const [before, now] = [MOVES[last].family, MOVES[m].family]
        // The same layer twice, or two turns of one axis in the other order.
        if (before === now) continue
        if (AXIS[before] === AXIS[now] && families.indexOf(before) > families.indexOf(now)) continue
      }
      path.push(m)
      visit(positions.map((list, s) => list.map((position) => permutations[s][m][position])), depth - 1)
      path.pop()
    }
  }

  const record = (positions: number[][]) => {
    let target: string | null = null
    for (let s = 0; s < sizes.length; s++) {
      for (const [i, sticker] of tracked[s].entries()) {
        if (sticker === helper[s]) continue
        if (positions[s][i] !== sticker) return
      }
      const to = positions[s][tracked[s].indexOf(helper[s])]
      const letter = SPEFFZ[letterTable(sizes[s], type).indexOf(to)]
      if (letter === undefined || letter === helperLetter || (target !== null && target !== letter)) return
      target = letter
    }
    // The setup is the inverse of what was searched.
    const moves = path.toReversed().map((m) => ({ ...MOVES[m], amount: (4 - MOVES[m].amount) as Move['amount'] }))
    const cost = moves.length * 10 + moves.reduce((sum, { family }) => sum + penalty[family], 0)
    const text = formatAlg(moves, sizes[0])
    const known = best.get(target!)
    if (!known || cost < known.cost || (cost === known.cost && text < known.text)) best.set(target!, { cost, text })
  }

  visit(tracked, maxLength)
  return Object.fromEntries([...best].sort(([a], [b]) => (a < b ? -1 : 1)).map(([letter, { text }]) => [letter, text]))
}
