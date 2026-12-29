// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { applyMoves, invert, isSolved, parseMoves, pieceName, pieceStatus, solvedCube, SPEFFZ, type CubeState } from '../cube'
import { opMoves, opSolve, type OpMemo, type OpStep } from '../methods/opSolve'
import { memoSteps } from '../picture/memoSteps'
import { cubeAfter, EVEN, getFailures, ODD, wrongPlaces } from './failures'
import { getLesson } from './lesson'

const FAILURES = getFailures()

type Kind = 'edge' | 'corner'
/** The pieces in the wrong place, and those that are only flipped or twisted. */
const wrongPieces = (state: CubeState, kind: Kind) => {
  const names = (isElsewhere: boolean) => {
    const found = [...SPEFFZ].filter((letter) => {
      const status = pieceStatus(state, kind, letter)
      return status !== 'solved' && (status === 'elsewhere') === isElsewhere
    })
    return [...new Set(found.map((letter) => pieceName(3, kind, letter)))].sort()
  }
  return { moved: names(true), turned: names(false) }
}
/** What the pictures are told apart by. */
const summary = (state: CubeState) => {
  const [edges, corners] = (['edge', 'corner'] as const).map((kind) => wrongPieces(state, kind))
  return { edges: edges.moved.length, corners: corners.moved.length, flipped: edges.turned.length, twisted: corners.turned.length }
}
const NONE = { edges: 0, corners: 0, flipped: 0, twisted: 0 }
const isParitySwap = (state: CubeState) => wrongPieces(state, 'edge').moved.join() === 'UB,UL'
const pieceOf = (kind: Kind, letter: string) => pieceName(3, kind, letter)

/** The example of the lessons with a cycle break in both memos. */
const BREAKS = { scramble: "B2 U L F L' D' B2 D2 F' D2 B' U' F' R' F R", edges: 'ERLCKAWNXPVA', corners: 'NDCTGHVH' }
/** Scrambles made for their memos: a flipped UF and a twisted UFR, each in the middle. */
const forMemo = (memo: OpMemo) => ({ ...memo, state: applyMoves(solvedCube(3), invert(opMoves(opSolve(memo)))) })
const TURNED = forMemo({ edges: 'DPCISH', corners: 'VXCJLT' })
const solves = [EVEN, ODD, BREAKS].map((solve) => ({ ...solve, state: applyMoves(solvedCube(3), parseMoves(solve.scramble, 3)) }))
const after = (state: CubeState, steps: readonly OpStep[]) => applyMoves(state, opMoves(steps))

const page = (language: string) => getLesson('fails', language)!.chapters
const failureTexts = () => page('en').flatMap(({ blocks }) => blocks.flatMap((block) => (block.kind === 'failures' ? block.items : [])))

/** Every way to make one mistake with the letters of these pieces, the parity alg being right for the whole memo. */
function mistakes(solve: (typeof solves)[number], kind: Kind) {
  const steps = opSolve(solve)
  const all = steps.flatMap((step, index) => (step.kind === kind ? [index] : []))
  const swapped = (index: number) => steps.with(index, steps[index + 1]).with(index + 1, steps[index])
  return {
    leftOut: all.map((index) => ({ index, state: after(solve.state, steps.toSpliced(index, 1)) })),
    twice: all.map((index) => ({ index, state: after(solve.state, steps.toSpliced(index, 0, steps[index])) })),
    wrongOrder: all.slice(0, -1).map((index) => ({ index, state: after(solve.state, swapped(index)) })),
    pairLeftOut: all.filter((_, i) => i % 2 === 0 && i + 1 < all.length).map((index) => ({ index, state: after(solve.state, steps.toSpliced(index, 2)) })),
  }
}

test('without a mistake, the solves end solved', () => {
  for (const solve of [...solves, TURNED]) expect(isSolved(after(solve.state, opSolve(solve)))).toBe(true)
})

test('the guide has a text for every picture, and the picture fits its title', () => {
  expect(failureTexts().map(({ id }) => id)).toEqual(Object.keys(FAILURES))
  expect(isParitySwap(FAILURES.parity)).toBe(true)
  expect(summary(FAILURES.parity)).toEqual({ ...NONE, edges: 2, corners: 2 })
  expect(isParitySwap(FAILURES.edges)).toBe(false)
  expect(summary(FAILURES.edges)).toEqual({ ...NONE, edges: 2, corners: 2 })
  expect(summary(FAILURES.edgeCycle)).toEqual({ ...NONE, edges: 3 })
  expect(summary(FAILURES.cornerCycle)).toEqual({ ...NONE, corners: 3 })
  expect(summary(FAILURES.flip)).toEqual({ ...NONE, flipped: 2 })
  expect(summary(FAILURES.twist)).toEqual({ ...NONE, twisted: 2 })
  const { edges, corners } = summary(FAILURES.many)
  expect(edges + corners).toBeGreaterThanOrEqual(8)
  // The setup of the last letter, Q, is still there.
  expect(isSolved(applyMoves(FAILURES.layers, parseMoves("D R'", 3)))).toBe(true)
})

test('only the wrong pieces are in colour, with all their stickers', () => {
  expect(wrongPlaces(solvedCube(3)).size).toBe(0)
  expect(wrongPlaces(FAILURES.parity).size).toBe(2 * 2 + 2 * 3)
  expect(wrongPlaces(FAILURES.twist).size).toBe(2 * 3)
})

describe.each([['even', 0], ['odd', 1], ['cycle breaks', 2]] as const)('the causes in the guide: %s', (_, number) => {
  const solve = solves[number]
  const steps = opSolve(solve)
  const edges = mistakes(solve, 'edge')
  const corners = mistakes(solve, 'corner')

  test('the wrong parity decision, or a corner letter left out or done twice: UB, UL and two corners', () => {
    const wrongParity = after(solve.state, opSolve(solve, solve.edges.length % 2 === 0))
    for (const state of [wrongParity, ...[...corners.leftOut, ...corners.twice].map((one) => one.state)]) {
      expect(isParitySwap(state)).toBe(true)
      expect(summary(state)).toEqual({ ...NONE, edges: 2, corners: 2 })
    }
  })

  test('an edge letter left out or done twice: two edges and two corners, usually one of them the place of the letter', () => {
    const all = [...edges.leftOut, ...edges.twice]
    for (const { state } of all) expect(summary(state)).toEqual({ ...NONE, edges: 2, corners: 2 })
    const named = all.filter(({ index, state }) => wrongPieces(state, 'edge').moved.includes(pieceOf('edge', steps[index].letter)))
    expect(named.length / all.length).toBeGreaterThan(0.9)
  })

  test('an edge letter missing in the memo changes the parity decision too: three or four edges with UB and UL, and no corners', () => {
    const states = [...solve.edges].map((_, index) => {
      const memo = { ...solve, edges: solve.edges.slice(0, index) + solve.edges.slice(index + 1) }
      return after(solve.state, opSolve(memo))
    })
    // Both mistakes can cancel out, when the missing letter swaps UB and UL too.
    const wrong = states.filter((state) => !isSolved(state))
    expect(wrong.length).toBeGreaterThanOrEqual(states.length - 1)
    for (const state of wrong) {
      const { edges: count, ...others } = summary(state)
      expect(others).toEqual({ corners: 0, flipped: 0, twisted: 0 })
      expect([3, 4]).toContain(count)
      expect(wrongPieces(state, 'edge').moved).toEqual(expect.arrayContaining(['UB', 'UL']))
    }
    expect(wrong.some((state) => summary(state).edges === 3)).toBe(true)
  })

  test.each([['edge', edges], ['corner', corners]] as const)('two %s letters in the wrong order, or a pair left out: three pieces, usually in a row in the memo', (kind, { wrongOrder, pairLeftOut }) => {
    const all = [...wrongOrder, ...pairLeftOut]
    for (const { state } of all) expect(summary(state)).toEqual({ ...NONE, [`${kind}s`]: 3 })
    const buffer = kind === 'edge' ? 'UR' : 'UBL'
    const inARow = all.filter(({ index, state }) => {
      const places = [0, 1, 2].map((offset) => (steps[index + offset]?.kind === kind ? pieceOf(kind, steps[index + offset].letter) : buffer))
      return wrongPieces(state, kind).moved.join() === places.sort().join()
    })
    expect(inARow.length / all.length).toBeGreaterThan(0.6)
  })

  test('a letter of another sticker of the piece: two flipped edges, or two twisted corners', () => {
    steps.forEach((step, index) => {
      if (step.kind === 'parity') return
      const { kind, letter } = step
      const others = [...SPEFFZ].filter((other) => other !== letter && pieceOf(kind, other) === pieceOf(kind, letter))
      for (const other of others) {
        const [wrong] = opSolve(kind === 'edge' ? { edges: other, corners: '' } : { edges: '', corners: other }, false)
        expect(summary(after(solve.state, steps.with(index, wrong)))).toEqual({ ...NONE, [kind === 'edge' ? 'flipped' : 'twisted']: 2 })
      }
    })
  })

  test('the last setup not undone, or turned the wrong way: turning the layers back solves the cube', () => {
    const last = steps.at(-1)!
    expect(last.setup.length).toBeGreaterThan(0)
    const [forgotten, wrongWay] = [[], last.setup].map((undo) => after(solve.state, steps.with(-1, { ...last, undo })))
    expect(isSolved(applyMoves(forgotten, last.undo))).toBe(true)
    expect(isSolved(applyMoves(wrongWay, [...last.undo, ...last.undo]))).toBe(true)
  })

  test('a mistake in the middle leaves at least eight pieces wrong', () => {
    const count = (step: OpStep, index: number) => {
      const { edges: e, corners: c, flipped, twisted } = summary(after(solve.state, steps.with(index, step)))
      return e + c + flipped + twisted
    }
    steps.forEach((step, index) => {
      for (const skipped of step.swap.keys()) expect(count({ ...step, swap: step.swap.toSpliced(skipped, 1) }, index)).toBeGreaterThanOrEqual(8)
      if (!step.setup.length || index === steps.length - 1) return
      expect(count({ ...step, undo: [] }, index)).toBeGreaterThanOrEqual(8)
      // A half turn goes both ways.
      if (step.setup.length > 1 || step.setup[0].amount !== 2) expect(count({ ...step, undo: step.setup }, index)).toBeGreaterThanOrEqual(8)
    })
  })
})

test('an overlooked flipped edge or twisted corner leaves two of them', () => {
  const { state } = TURNED
  expect([pieceStatus(state, 'edge', 'C'), pieceStatus(state, 'corner', 'C')]).not.toContain('elsewhere')
  expect([pieceStatus(state, 'edge', 'C'), pieceStatus(state, 'corner', 'C')]).not.toContain('solved')
  expect(summary(after(state, opSolve({ ...TURNED, edges: 'DPSH' })))).toEqual({ ...NONE, flipped: 2 })
  expect(summary(after(state, opSolve({ ...TURNED, corners: 'VXLT' })))).toEqual({ ...NONE, twisted: 2 })
})

test('the words and sounds are those of the example before them in the lesson, and only step 6 has whole solves without parity', () => {
  for (const language of ['en', 'bg']) {
    for (const [type, memo] of [['corner', EVEN.corners], ['edge', EVEN.edges]] as const) {
      const { chapters } = getLesson(`${type}/op`, language)!
      const words = chapters.flatMap(({ id, blocks }) => blocks.flatMap((block) => (block.kind === 'words' ? [[id, block.type, block.memo]] : [])))
      expect(words).toEqual([['memo', type, memo]])
      expect(chapters.findIndex(({ id }) => id === 'memo')).toBe(chapters.findIndex(({ id }) => id === 'tracing') + 1)
      const [example] = chapters.find(({ id }) => id === 'tracing')!.blocks.filter((block) => block.kind === 'solve')
      expect(example).toMatchObject({ edges: type === 'edge' ? memo : '', corners: type === 'corner' ? memo : '' })
      expect(memoSteps(cubeAfter(example.scramble, { edges: '', corners: '' }), type, 'op', memo).at(-1)!.memo).toBe(memo)
    }
    const whole = getLesson('edge/op', language)!.chapters.flatMap(({ id, blocks }) => blocks.flatMap((block) => (block.kind === 'solve' && !block.isTraced ? [[id, block]] : [])))
    expect(whole).toEqual([['parity', expect.objectContaining({ ...ODD, parity: 'parity' })]])
  }
})
