// @vitest-environment node
// What the big blind guide (#118) says about the 4x4 and the 5x5, checked on the cube model.
import { beforeAll, describe, expect, test } from 'vitest'
import { applyMoves, isSolved, letterAt, letterTable, parseMoves, permutesExactly, PIECE_TYPES, solvedCube, SPEFFZ, stickerOfLetter, type CubeState, type Cycle, type Move, type PieceType } from '../cube'
import { pieceStickers } from '../cube/geometry'
import { findCaseSet, loadAllCaseSets, memoMoves } from '../methods/cases'
import { M2_PARITY } from '../methods/m2'
import { EDGE_FLIP, OP_PARITY } from '../methods/op'
import { R2_PARITY } from '../methods/r2'
import { traceCenters } from '../methods/u2Trace'
import { getLesson } from './lesson'

// The 3-style algs are in files of their own.
beforeAll(loadAllCaseSets)

type Size = 4 | 5
const SIZES = [4, 5] as const
const IDS = { 4: 'four', 5: 'five' } as const
const spansOf = (id: string) =>
  getLesson('bigblind', 'en')!.chapters.find((chapter) => chapter.id === id)!.blocks.flatMap((block) => ('spans' in block ? [block.spans] : []))
/** The algorithm of a chapter that stands alone: the one for the wings after an odd number of corners. */
const fixOf = (n: Size) => {
  const alone = spansOf(IDS[n]).flatMap((spans) => (spans.length === 1 && spans[0].kind === 'alg' ? [spans[0].text] : []))
  expect(alone).toHaveLength(1)
  return parseMoves(alone[0], n)
}
const WINGS_SWAPPED: Cycle[] = [{ type: 'wing', letters: ['A', 'D'] }, { type: 'wing', letters: ['Q', 'E'] }]
const centersOf = (n: Size): ('xcenter' | 'tcenter')[] => (n === 4 ? ['xcenter'] : ['xcenter', 'tcenter'])

test('four chapters', () => {
  expect(getLesson('bigblind', 'en')!.chapters.map(({ id }) => id)).toEqual(['pieces', 'four', 'five', 'start'])
})

test('the first chapter counts the pieces of the cube model', () => {
  const counts = ['en', 'bg'].map((language) =>
    getLesson('bigblind', language)!.chapters[0].blocks.flatMap((block) =>
      block.kind === 'list' ? [block.items.map(([first]) => Number(/^\d+/.exec('text' in first ? first.text : '')![0]))] : [],
    ),
  )
  const count = (n: Size, type: PieceType) => new Set(letterTable(n, type).map((place) => Math.min(...pieceStickers(n, place)))).size
  for (const n of SIZES) expect([count(n, 'corner'), count(n, 'wing'), count(n, 'xcenter')]).toEqual(counts[0][0])
  expect([count(5, 'edge'), count(5, 'tcenter'), 6]).toEqual(counts[0][1])
  expect(counts[1]).toEqual(counts[0])
})

test("the algorithms are the owner's: they swap the wings at UB and UL, and nothing else that can be seen", () => {
  expect(fixOf(4)).toEqual(parseMoves("U2 R U R' U' r2 U2 r2 Uw2 r2 Uw2 U' R U' R' U2", 4))
  expect(fixOf(5)).toEqual(parseMoves("U2 R U R' U' Rw2 F2 U2 r2 U2 F2 Rw2 U R U' R' U2", 5))
  for (const n of SIZES) expect(permutesExactly(n, fixOf(n), WINGS_SWAPPED, { centersByColour: true })).toBe(true)
  // That is why each cube has its own.
  expect(isSolved(applyMoves(solvedCube(5), parseMoves("U2 R U R' U' r2 U2 r2 Uw2 r2 Uw2 U' R U' R' U2", 5)), 'tcenter')).toBe(false)
})

test('a Y-perm swaps UB and UL with their wings, and the parity algorithm in the text is that of OP', () => {
  const swap = parseMoves(findCaseSet('corner', 'op')!.swap!.alg, 5)
  for (const n of SIZES) {
    const { stickers } = applyMoves(solvedCube(n), swap)
    const after = applyMoves(solvedCube(n), [...swap, ...fixOf(n)])
    expect(isSolved({ n, stickers }, 'wing')).toBe(false)
    expect(isSolved(after, 'wing')).toBe(true)
  }
  expect(spansOf('four').flat().flatMap((span) => (span.kind === 'alg' ? [span.text] : []))).toContain(OP_PARITY)
})

test('OP for edges does not work on a 5x5: the T-perm moves wings', () => {
  expect(isSolved(applyMoves(solvedCube(5), parseMoves(findCaseSet('edge', 'op')!.swap!.alg, 5)), 'wing')).toBe(false)
})

test('some 3-style algorithms for edges, but not all, move +-centers to other faces', () => {
  const { cases } = findCaseSet('edge', '3style')!
  const works = Object.values(cases).map((alg) => isSolved(applyMoves(solvedCube(5), parseMoves(alg, 5)), 'tcenter'))
  expect(new Set(works)).toEqual(new Set([true, false]))
})

describe('centers that change places among themselves', () => {
  const isUntouched = (n: Size, moves: Move[]) =>
    centersOf(n).every((type) => isSolved(applyMoves(solvedCube(n), moves), type, { centersByColour: false }))
  const isSameByColour = (n: Size, moves: Move[]) => centersOf(n).every((type) => isSolved(applyMoves(solvedCube(n), moves), type))
  const pairsOf = (type: PieceType, method: string, n: Size) => {
    const set = findCaseSet(type, method)!
    const letters = Object.keys(set.cases)
    return letters.flatMap((one) => letters.filter((two) => two !== one).map((two) => ({ pair: one + two, moves: memoMoves(set, one + two, undefined, n) })))
  }

  test('after the wing parity algorithm, and after OP corners', () => {
    for (const n of SIZES) {
      const wingParity = parseMoves(`r2 ${R2_PARITY}`, n)
      for (const moves of [wingParity, memoMoves(findCaseSet('corner', 'op')!, 'V', undefined, n), ...pairsOf('corner', 'op', n).map(({ moves }) => moves)]) {
        expect(isUntouched(n, moves)).toBe(false)
        expect(isSameByColour(n, moves)).toBe(true)
      }
    }
  })

  test('not after pairs of wings, or of corners with Orozco', () => {
    for (const n of SIZES)
      for (const [type, method] of [['wing', 'r2'], ['corner', 'orozco']] as const)
        for (const { pair, moves } of pairsOf(type, method, n)) expect(isUntouched(n, moves), `${n} ${method} ${pair}`).toBe(true)
  })

  test('after some algorithms of M2: C, W and the flip', () => {
    for (const { pair, moves } of pairsOf('edge', 'm2', 5)) {
      expect(isUntouched(5, moves), pair).toBe(!/[CW]/.test(pair))
      expect(isSameByColour(5, moves), pair).toBe(true)
    }
    expect(isSolved(applyMoves(solvedCube(5), parseMoves(`M2 ${M2_PARITY}`, 5)), 'tcenter', { centersByColour: false })).toBe(true)
    const flip = parseMoves(EDGE_FLIP.alg, 5)
    expect(isUntouched(5, flip)).toBe(false)
    expect(isSameByColour(5, flip)).toBe(true)
  })
})

/** Random moves, the same on every run. */
function scramble(n: Size, seed: number): CubeState {
  const families = n === 4 ? ['U', 'D', 'R', 'L', 'F', 'B', 'Rw', 'Uw', 'Fw'] : ['U', 'D', 'R', 'L', 'F', 'B', 'Rw', 'Lw', 'Uw', 'Dw', 'Fw', 'Bw']
  let state = seed
  const random = (count: number) => {
    state = (state * 1103515245 + 12345) % 2 ** 31
    return state % count
  }
  const moves = Array.from({ length: 60 }, () => `${families[random(families.length)]}${['', "'", '2'][random(3)]}`)
  return applyMoves(solvedCube(n), parseMoves(moves.join(' '), n))
}

/** Every letter from the buffer on. `swap`: as if these places had changed. A piece at home there then has to move. */
function trace(state: CubeState, type: PieceType, buffer: string, swap: Record<string, string> = {}): string {
  const pieceOf = (letter: string) => Math.min(...pieceStickers(state.n, stickerOfLetter(state.n, type, letter)))
  const homeOf = (letter: string) => {
    const home = letterAt(state, type, letter)
    return swap[home] ?? home
  }
  let memo = ''
  const done = new Set<number>()
  /** Up to where the cycle comes back, with the letter of the place where it does. */
  const follow = (start: string) => {
    done.add(pieceOf(start))
    let at = homeOf(start)
    for (; pieceOf(at) !== pieceOf(start); at = homeOf(at)) {
      memo += at
      done.add(pieceOf(at))
    }
    return at
  }
  follow(buffer)
  for (const start of SPEFFZ) {
    if (done.has(pieceOf(start)) || homeOf(start) === start) continue
    memo += start
    const end = follow(start)
    memo += end
  }
  return memo
}

const SWAP = { A: 'D', D: 'A', Q: 'E', E: 'Q' }
const WAYS = ['op', 'memo', 'orozco', '3style'] as const
const isOdd = (memo: string) => memo.length % 2 === 1

/** All memos are from the scramble, as in a real solve, so a step that spoils a later one leaves the cube unsolved. */
function parts(n: Size, state: CubeState, way: (typeof WAYS)[number]) {
  const solve = (type: PieceType, method: string, memo: string) => memoMoves(findCaseSet(type, method)!, memo, undefined, n)
  const isOp = way === 'op' || way === 'memo'
  const corners = trace(state, 'corner', isOp ? 'E' : 'C')
  const wings = trace(state, 'wing', 'U', way === 'memo' && isOdd(corners) ? SWAP : {})
  const midges = n === 5 ? trace(state, 'edge', 'U') : ''
  const fix = way === 'op' ? fixOf(n) : way === 'memo' ? [] : [...parseMoves(OP_PARITY, n), ...fixOf(n)]
  return {
    memos: { corners, wings, midges },
    centers: centersOf(n).flatMap((type) => solve(type, 'u2', traceCenters(state, type))),
    wings: [...solve('wing', 'r2', wings), ...(isOdd(wings) ? parseMoves(R2_PARITY, n) : [])],
    midges: n === 5 ? [...solve('edge', 'm2', midges), ...(isOdd(midges) ? parseMoves(M2_PARITY, n) : [])] : [],
    corners: [...solve('corner', isOp ? 'op' : way, corners), ...(isOdd(corners) ? fix : [])],
  }
}

describe.each(SIZES)('whole solves with an odd number of corners, size %s', (n) => {
  /** 3-style has no single algorithm for a corner that is only twisted. */
  const canSolve = (state: CubeState) => {
    try {
      return isOdd(trace(state, 'corner', 'E')) && WAYS.every((way) => parts(n, state, way))
    } catch (error) {
      if (error instanceof RangeError) return false
      throw error
    }
  }
  const states = () => Array.from({ length: 80 }, (_, seed) => scramble(n, seed + 1)).filter(canSolve)

  test.each(WAYS)('%s: solved by colour, whether the number of wings is odd or even', (way) => {
    const wingParities = new Set<boolean>()
    const all = states()
    expect(all.length).toBeGreaterThan(20)
    for (const state of all) {
      const { memos, centers, wings, midges, corners } = parts(n, state, way)
      wingParities.add(isOdd(memos.wings))
      if (n === 5) expect(isOdd(memos.midges)).toBe(true)
      const orders = [[centers, wings, midges, corners]]
      // The order is free, but the memo with the swap needs the wings before the corners.
      if (way !== 'memo') orders.push([centers, midges, corners, wings])
      for (const order of orders) {
        const solved = applyMoves(state, order.flat())
        for (const type of PIECE_TYPES[n]) expect(isSolved(solved, type), `${n} ${way} ${type}`).toBe(true)
      }
    }
    expect(wingParities.size).toBe(2)
  })

  test('without the algorithm the wings stay swapped, and with the centers last they do not come out right', () => {
    const results = states().map((state) => {
      const { centers, wings, midges, corners } = parts(n, state, 'op')
      const withoutFix = applyMoves(state, [...centers, ...wings, ...midges, ...corners.slice(0, -fixOf(n).length)])
      expect(isSolved(withoutFix, 'wing')).toBe(false)
      expect(isSolved(withoutFix, 'corner')).toBe(true)
      if (n === 5) expect(isSolved(withoutFix, 'edge')).toBe(true)
      const centersLast = applyMoves(state, [...wings, ...midges, ...corners, ...centers])
      return centersOf(n).every((type) => isSolved(centersLast, type))
    })
    expect(results).toContain(false)
  })

  test('traced with the swap, a wing in its place at UB or UL is unsolved', () => {
    expect([trace(solvedCube(n), 'wing', 'U'), trace(solvedCube(n), 'wing', 'U', SWAP)]).toEqual(['', 'ADAEQE'])
  })
})
