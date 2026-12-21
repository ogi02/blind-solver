// @vitest-environment node
import { describe, expect, test } from 'vitest'
import {
  applyMoves,
  isSolved,
  letterAt,
  parseMoves,
  pieceStatus,
  solvedCube,
  SPEFFZ,
  stickerOfLetter,
  type CubeSize,
  type CubeState,
} from '../cube'
import { pieceStickers } from '../cube/geometry'
import type { SingleEvent } from './events'
import { makeScramble, random5x5Moves, randomPieces } from './make'

const COUNT = 30
const scrambles = async (event: SingleEvent, count = COUNT) => {
  const list: string[] = []
  while (list.length < count) list.push(await makeScramble(event))
  return list
}
const after = (n: CubeSize, scramble: string) => applyMoves(solvedCube(n), parseMoves(scramble, n))

/** One Speffz letter for each piece. */
const PIECES = { corner: [...'ABCDUVWX'], edge: [...'ABCDUVWXJLRT'] }

/** Whether the pieces need an odd number of swaps. */
function hasParity(state: CubeState, type: 'corner' | 'edge') {
  const pieceAt = (letter: string) => {
    const home = pieceStickers(3, stickerOfLetter(3, type, letterAt(state, type, letter)))
    return PIECES[type].findIndex((other) => home.includes(stickerOfLetter(3, type, other)))
  }
  const places = PIECES[type].map(pieceAt)
  const inversions = places.flatMap((piece, i) => places.slice(i + 1).filter((later) => later < piece))
  return inversions.length % 2 === 1
}

test('the parity check itself: a T-perm has it, a U-perm does not', () => {
  const tPerm = after(3, "R U R' U' R' F R2 U' R' U' R U R' F'")
  const uPerm = after(3, "R U' R U R U R U' R' U' R2")
  expect([hasParity(tPerm, 'corner'), hasParity(tPerm, 'edge')]).toEqual([true, true])
  expect([hasParity(uPerm, 'corner'), hasParity(uPerm, 'edge')]).toEqual([false, false])
})

describe.each([
  { event: 'corners', scrambled: 'corner', solved: 'edge' },
  { event: 'edges', scrambled: 'edge', solved: 'corner' },
] as const)('$event only', ({ event, scrambled, solved }) => {
  test('leaves the other pieces and the centers alone, and has no parity', async () => {
    const statuses = new Set<string>()
    for (const scramble of await scrambles(event)) {
      const state = after(3, scramble)
      expect(isSolved(state, solved), scramble).toBe(true)
      expect(isSolved(state, scrambled), scramble).toBe(false)
      expect(hasParity(state, scrambled), scramble).toBe(false)
      // Face turns only, so the cube is never rotated.
      expect(scramble).toMatch(/^([UDLRFB][2']? ?)+$/)
      for (const letter of SPEFFZ) statuses.add(pieceStatus(state, scrambled, letter))
    }
    expect([...statuses].sort()).toEqual(
      [...(event === 'corners' ? ['twisted-cw', 'twisted-ccw'] : ['flipped']), 'elsewhere', 'solved'].sort(),
    )
  }, 60_000)
})

test.each([
  { event: '3bld', n: 3, count: COUNT, moves: /^([UDLRFB][2']? ?){15,25}$/ },
  { event: '4bld', n: 4, count: 4, moves: /^([UDLRFB]w?[2']? ?){30,60}$/ },
  { event: '5bld', n: 5, count: COUNT, moves: /^([UDLRFB]w?[2']? ?){60}$/ },
] as const)('$event: scrambles the whole cube, with no rotations', async ({ event, n, count, moves }) => {
  const list = await scrambles(event, count)
  for (const scramble of list) {
    expect(scramble).toMatch(moves)
    expect(isSolved(after(n, scramble))).toBe(false)
  }
  expect(new Set(list).size).toBe(count)
  // On 3x3, half of all scrambles have parity.
  if (n === 3) expect(new Set(list.map((scramble) => hasParity(after(3, scramble), 'corner'))).size).toBe(2)
}, 60_000)

describe('5x5 moves', () => {
  test('never turn the same layers twice before another axis turns', () => {
    const counts = new Map<string, number>()
    let longestRun = 0
    for (let i = 0; i < 500; i++) {
      const moves = random5x5Moves().split(' ')
      expect(moves).toHaveLength(60)
      let axis = ''
      let turned: string[] = []
      for (const move of moves) {
        const [, layers] = /^([UDLRFB]w?)[2']?$/.exec(move)!
        const moveAxis = ['UD', 'LR', 'FB'].find((faces) => faces.includes(layers[0]))!
        if (moveAxis !== axis) turned = []
        axis = moveAxis
        expect(turned, moves.join(' ')).not.toContain(layers)
        turned.push(layers)
        longestRun = Math.max(longestRun, turned.length)
        counts.set(move, (counts.get(move) ?? 0) + 1)
      }
    }
    // As in `R Rw L Lw`.
    expect(longestRun).toBe(4)
    // 12 layers with 3 amounts, about equally often.
    expect(counts.size).toBe(36)
    for (const count of counts.values()) expect(Math.abs(count - 30_000 / 36)).toBeLessThan(200)
  })

  test('go on with another axis when all layers of one have turned', () => {
    // Always the first that is allowed.
    expect(random5x5Moves(() => 0).split(' ').slice(0, 6)).toEqual(['U', 'Uw', 'D', 'Dw', 'L', 'U'])
  })
})

describe('random pieces', () => {
  test('never the solved state', () => {
    // Always the highest number leaves every piece in place, first without and then with a flip.
    const answers = [...[11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], ...Array(11).fill(0), ...[11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 1]
    const { pieces, orientation } = randomPieces(12, 2, () => answers.shift() ?? 0)
    expect(pieces).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(orientation).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1])
  })

  test('every position is equally likely', () => {
    const seen = new Map<string, number>()
    for (let i = 0; i < 12_000; i++) {
      const { pieces, orientation } = randomPieces(4, 1)
      expect(orientation).toEqual([0, 0, 0, 0])
      seen.set(pieces.join(''), (seen.get(pieces.join('')) ?? 0) + 1)
    }
    // The 12 even permutations of 4 pieces, without the solved one.
    expect(seen.size).toBe(11)
    for (const count of seen.values()) expect(Math.abs(count - 12_000 / 11)).toBeLessThan(200)
  })
})
