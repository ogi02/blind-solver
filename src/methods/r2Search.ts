// The search for r2 wing setups (#17): from every wing to the helper UBr, such that the setup, r2 and the setup
// undone, followed by another r2, is exactly the 3-cycle of buffer, target and helper on 4x4 and 5x5.
import { pieceStickers, turnPermutation, type CubeSize, type Permutation } from '../cube/geometry.ts'
import { formatAlg, turnOf, type Move } from '../cube/alg.ts'
import { letterTable, SPEFFZ } from '../cube/lettering.ts'
import { methodOf } from '../cube/methods.ts'

const SIZES: readonly CubeSize[] = [4, 5]
/** No r: the setups must not turn the slice of the swap. In this order, which also orders commuting moves. */
const FAMILIES: readonly string[] = ['U', 'R', 'D', 'L', 'F', 'B', 'u', 'l', 'd', 'f', 'b']
/** Moves that are harder to do: 0 easy, 2 hardest. */
const PENALTY: Record<string, number> = { U: 0, R: 0, D: 0, L: 0, F: 1, B: 1, u: 1, l: 1, d: 1, f: 2, b: 2 }
const AXIS: Record<string, number> = { R: 0, L: 0, l: 0, U: 1, D: 1, u: 1, d: 1, F: 2, B: 2, f: 2, b: 2 }

const BUFFER = methodOf('wing', 'r2').buffer
const HELPER = methodOf('wing', 'r2').helper!

/** `a` then `b`: where the sticker at each position goes. */
const then = (a: Permutation, b: Permutation) => a.map((to) => b[to])
const inverse = (p: Permutation) => {
  const result = new Uint8Array(p.length)
  p.forEach((to, from) => (result[to] = from))
  return result
}

/**
 * The shortest setups by target, by move count and then ease. A setup takes the target to UBr; with r2 and the setup
 * undone, and one more r2, every sticker of the cube but the three wings ends where it started.
 */
export function searchR2Setups(maxLength = 4): Record<string, string> {
  const MOVES: readonly Move[] = FAMILIES.flatMap((family) => ([1, 2, 3] as const).map((amount) => ({ type: 'move' as const, family, amount })))
  const cubes = SIZES.map((n) => {
    const wings = letterTable(n, 'wing')
    const r2 = turnPermutation(n, turnOf(n, { type: 'move', family: 'r', amount: 2 }))
    return {
      n,
      wings,
      r2,
      moves: MOVES.map((move) => turnPermutation(n, turnOf(n, move))),
      identity: Uint8Array.from({ length: 6 * n * n }, (_, i) => i),
      helper: wings[SPEFFZ.indexOf(HELPER)],
      buffer: wings[SPEFFZ.indexOf(BUFFER)],
    }
  })
  const best = new Map<string, { cost: number; text: string }>()
  const path: number[] = []

  // Whether setup, r2, setup undone and r2 cycle buffer, target and helper, and nothing else moves.
  const isClean = (setup: Permutation, cube: (typeof cubes)[number], target: number) => {
    const whole = then(then(then(setup, cube.r2), inverse(setup)), cube.r2)
    const expected = cube.identity.slice()
    const cycle = [cube.buffer, target, cube.helper].map((lettered) => pieceStickers(cube.n, lettered))
    // Both stickers of a wing go to the same sides of the next one.
    cycle.forEach((from, i) => from.forEach((sticker, side) => (expected[sticker] = cycle[(i + 1) % 3][side])))
    return whole.every((to, from) => to === expected[from])
  }

  const record = (setups: Permutation[]) => {
    let letter: string | null = null
    for (const [s, cube] of cubes.entries()) {
      // The sticker that the setup takes to the helper.
      const from = setups[s].indexOf(cube.helper)
      const found = SPEFFZ[cube.wings.indexOf(from)]
      if (found === undefined || found === HELPER || found === BUFFER || (letter !== null && letter !== found)) return
      if (!isClean(setups[s], cube, from)) return
      letter = found
    }
    const moves = path.map((m) => MOVES[m])
    const cost = moves.length * 10 + moves.reduce((sum, { family }) => sum + PENALTY[family], 0)
    const text = formatAlg(moves, 4)
    const known = best.get(letter!)
    if (!known || cost < known.cost || (cost === known.cost && text < known.text)) best.set(letter!, { cost, text })
  }

  const visit = (setups: Permutation[], depth: number) => {
    if (path.length > 0) record(setups)
    if (depth === 0) return
    const last = path.at(-1)
    for (let m = 0; m < MOVES.length; m++) {
      if (last !== undefined) {
        const [before, now] = [MOVES[last].family, MOVES[m].family]
        if (before === now) continue
        if (AXIS[before] === AXIS[now] && FAMILIES.indexOf(before) > FAMILIES.indexOf(now)) continue
      }
      path.push(m)
      visit(setups.map((setup, s) => then(setup, cubes[s].moves[m])), depth - 1)
      path.pop()
    }
  }

  visit(cubes.map(({ identity }) => identity), maxLength)
  return Object.fromEntries([...best].sort(([a], [b]) => (a < b ? -1 : 1)).map(([letter, { text }]) => [letter, text]))
}

