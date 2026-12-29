// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { applyMoves, isSolved, letterOfSticker, parseMoves, pieceStatus, pieceName, simplify, SPEFFZ, stickerOfLetter, type CubeState } from '../cube'
import { pieceStickers } from '../cube/geometry'
import { exampleSound, exampleWord, pairsOf } from '../pairs/examples'
import { firstSolve } from '../learn/lesson'
import { memoSteps } from '../picture/memoSteps'
import { SOLVES, scrambledCube } from './solves'
import { findStep, likelyMistakes, outcome, PARTS, solvedPlaces, solveSteps } from './steps'

const TYPES = ['edge', 'corner'] as const
type Type = (typeof TYPES)[number]
const BUFFER = { edge: 'B', corner: 'E' }

/** What the cube and its memo have. */
function features(state: CubeState, type: Type, memo: string) {
  const steps = memoSteps(state, type, 'op', memo)
  expect(steps.at(-1)!.memo).toBe(memo)
  const isTurned = (place: number) => pieceStickers(3, place).includes(state.stickers[place]) && state.stickers[place] !== place
  const starts = steps.filter(({ kind }) => kind === 'start').map(({ at }) => at)
  return {
    letters: memo.length,
    breaks: starts.filter((place) => !isTurned(place)).length,
    turned: starts.filter(isTurned).length,
    isBufferHome: pieceStatus(state, type, BUFFER[type]) !== 'elsewhere',
    endsOnOther: steps.some(({ kind, at, to, start }) => kind === 'back' && to !== start && at !== start),
  }
}
const all = SOLVES.map((solve) => {
  const state = scrambledCube(solve)
  return { solve, state, edges: features(state, 'edge', solve.edges), corners: features(state, 'corner', solve.corners), steps: solveSteps(solve) }
})
const PLAIN = { breaks: 0, turned: 0, isBufferHome: false, endsOnOther: false }

describe('each solve has what its row in the list promises, and nothing of the later ones', () => {
  test('there are ten, and the scrambles are of a real length', () => {
    expect(SOLVES).toHaveLength(10)
    expect(new Set(SOLVES.map(({ scramble }) => scramble)).size).toBe(10)
    for (const { scramble } of SOLVES) {
      const moves = parseMoves(scramble, 3)
      expect(moves.length).toBeGreaterThanOrEqual(17)
      expect(simplify(moves, 3)).toEqual(moves)
    }
  })
  test('1 and 2: one cycle each, no parity, few letters', () => {
    for (const { edges, corners } of all.slice(0, 2)) {
      expect(edges).toMatchObject(PLAIN)
      expect(corners).toMatchObject(PLAIN)
      expect(edges.letters % 2).toBe(0)
      expect(edges.letters).toBeLessThanOrEqual(8)
      expect(corners.letters).toBeLessThanOrEqual(6)
    }
    expect(solvedPlaces(all[0].state, 'edge').length).toBeGreaterThan(0)
    expect(solvedPlaces(all[0].state, 'corner').length).toBeGreaterThan(0)
  })
  test('3 and 4: one cycle break, in the edges and then in the corners', () => {
    expect(all[2]).toMatchObject({ edges: { ...PLAIN, breaks: 1 }, corners: PLAIN })
    expect(all[3]).toMatchObject({ edges: PLAIN, corners: { ...PLAIN, breaks: 1 } })
    for (const { edges } of all.slice(2, 4)) expect(edges.letters % 2).toBe(0)
  })
  test('5 and 6: parity, no flip or twist; a cycle ends on another sticker for the first time in 6', () => {
    for (const { edges, corners } of all.slice(4, 6)) {
      expect(edges.letters % 2).toBe(1)
      for (const one of [edges, corners]) expect(one).toMatchObject({ turned: 0, isBufferHome: false })
    }
    expect([all[4].edges.endsOnOther, all[4].corners.endsOnOther, all[5].edges.endsOnOther]).toEqual([false, false, true])
  })
  test('7 and 8: exactly one flipped edge, and exactly one twisted corner, without parity', () => {
    expect(all[6]).toMatchObject({ edges: { turned: 1, isBufferHome: false }, corners: { turned: 0, isBufferHome: false } })
    expect(all[7]).toMatchObject({ edges: { turned: 0, isBufferHome: false }, corners: { turned: 1, isBufferHome: false } })
    for (const { edges } of all.slice(6, 8)) expect(edges.letters % 2).toBe(0)
  })
  test('9: everything', () => {
    const { edges, corners } = all[8]
    expect(edges.letters % 2).toBe(1)
    for (const one of [edges, corners]) {
      expect(one.breaks).toBeGreaterThan(0)
      expect(one.turned).toBe(1)
    }
  })
})

test('every memo has an example for each pair, and the story has the words in their order', () => {
  for (const { corners, edges, story } of SOLVES) {
    const words = pairsOf(corners).map((pair) => exampleWord(pair, SPEFFZ))
    expect(words.every(Boolean), corners).toBe(true)
    expect(story.toLowerCase()).toMatch(new RegExp(words.map((word) => `\\b${word}`).join('.*')))
    for (const pair of pairsOf(edges)) if (pair.length === 2) expect(exampleSound(pair, SPEFFZ), pair).toBeDefined()
  }
})

describe.each(all.map((one, index) => [index + 1, one] as const))('solve %i', (_, { solve, steps, state, edges }) => {
  const solving = steps.flatMap((step, index) => (step.kind === 'solving' ? [{ step, index }] : []))
  const isType = (kind: string): kind is Type => kind !== 'parity'

  test('has its parts in order, every letter in the memo and in the solve, and ends solved', () => {
    const parts = [...new Set(steps.map(({ part }) => part))]
    expect(parts).toEqual(PARTS.filter((part) => part !== 'parity' || edges.letters % 2 === 1))
    expect(solving.map(({ step }) => step.op.letter).join('')).toBe(solve.edges + solve.corners)
    expect(solving[0].step.before.stickers).toEqual(state.stickers)
    const last = steps.at(-1)!
    expect(last.kind === 'solving' && isSolved(last.after)).toBe(true)
  })

  test('every step is found again by its part and letter', () => {
    steps.forEach((step, index) => expect(findStep(steps, { part: step.part, letter: step.letter, more: step.more })).toBe(index))
    expect(findStep(steps, {})).toBe(0)
    expect(steps[findStep(steps, { part: 'solveCorners', letter: 99, more: 0 })]).toMatchObject({ part: 'solveCorners', letter: 1 })
  })

  test('the text says what a letter did', () => {
    for (const { step, index } of solving) {
      const { op, after, before } = step
      const { kind } = op
      if (!isType(kind)) continue
      const { place, result, again, next, isAllSolved, isSwapped } = outcome(steps, index)
      const isDone = pieceStatus(after, kind, op.letter) === 'solved'
      expect(result === 'solved').toBe(isDone)
      if (result === 'turned') expect(pieceStatus(before, kind, op.letter)).toMatch(/flipped|twisted/)
      if (!isDone) {
        // It comes again, and is solved then.
        const later = solving.find(({ step: other, index: i }) => i > index && other.op.kind === kind && stickerOfLetter(3, kind, other.op.letter) === again)!
        expect(pieceStatus(later.step.after, kind, op.letter)).toBe('solved')
        expect(pieceName(3, kind, letterOfSticker(3, again!)!.letter)).toBe(pieceName(3, kind, op.letter))
      }
      const following = steps[index + 1]
      const isBufferBack = pieceStatus(after, kind, BUFFER[kind]) !== 'elsewhere'
      expect(next === undefined).toBe(isBufferBack)
      if (next !== undefined) expect(following.kind === 'solving' && stickerOfLetter(3, kind, following.op.letter)).toBe(next)
      expect(isAllSolved).toBe(isSolved(after, kind))
      if (kind === 'corner') {
        expect(isSwapped).toBe(pieceStatus(after, 'edge', 'A') === 'elsewhere')
        expect(place).toBe(stickerOfLetter(3, 'corner', op.letter))
      } else {
        // The corners are as after the scramble, or with UBR and UFR swapped.
        const isMoved = ['B', 'C'].some((letter) => after.stickers[stickerOfLetter(3, 'corner', letter)] !== state.stickers[stickerOfLetter(3, 'corner', letter)])
        expect(isSwapped).toBe(isMoved)
      }
    }
  })

  test('every fix puts the cube right, and no mistake is shown that changes nothing or looks like another', () => {
    for (const { step } of solving) {
      const mistakes = likelyMistakes(step)
      for (const { kind, state: wrong, fix } of mistakes) {
        expect(wrong.stickers, kind).not.toEqual(step.after.stickers)
        expect(applyMoves(wrong, fix).stickers, kind).toEqual(step.after.stickers)
      }
      expect(new Set(mistakes.map(({ state: wrong }) => wrong.stickers.join())).size).toBe(mistakes.length)
      const { op } = step
      const kinds = mistakes.map(({ kind }) => kind)
      if (op.kind === 'parity') {
        expect(kinds).toEqual(['noParity', 'tPerm'])
        continue
      }
      expect(kinds.includes('forgotten')).toBe(op.setup.length > 0)
      // Half turns go both ways.
      expect(kinds.includes('wrongWay')).toBe(op.setup.some(({ amount }) => amount !== 2))
      expect(kinds.includes('partly')).toBe(op.setup.length > 1)
      expect(kinds.filter((kind) => kind === 'otherLetter')).toHaveLength(op.kind === 'edge' ? 1 : 2)
    }
  })
})

test.each([['corner', 'IVXLJQ'], ['edge', 'DPSHKILNXQ']] as const)('the first solving of the %ss: the scrambled cube, then one step for each letter, up to the solved cube', (type, memo) => {
  const solve = firstSolve(type)
  const steps = solveSteps(solve, false)
  expect(steps.map((step) => (step.kind === 'solving' ? step.op.letter : step.kind))).toEqual(['scramble', ...memo])
  let state = scrambledCube(solve)
  steps.slice(1).forEach((step, at) => {
    if (step.kind !== 'solving') throw new Error('Not a letter')
    expect(step.before.stickers).toEqual(state.stickers)
    state = applyMoves(state, [...step.op.setup, ...step.op.swap, ...step.op.undo])
    expect(step.after.stickers).toEqual(state.stickers)
    // As the lesson says: one more piece after every letter, and the whole cube after the last one.
    const { result, isAllSolved } = outcome(steps, at + 1)
    expect(result).toBe('solved')
    expect(pieceStatus(state, type, memo[at])).toBe('solved')
    expect(isAllSolved).toBe(at === memo.length - 1)
    expect(isSolved(state)).toBe(at === memo.length - 1)
    for (const { state: wrong, fix } of likelyMistakes(step)) expect(applyMoves(wrong, fix).stickers).toEqual(state.stickers)
  })
})
