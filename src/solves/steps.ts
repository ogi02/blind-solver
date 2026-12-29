// The steps of an example solve, and what can go wrong in one of them.
import {
  applyMoves, invert, isSolved, letterOfSticker, simplify, solvedCube, stickerOfLetter, type CubeState, type Move,
} from '../cube'
import { pieceStickers } from '../cube/geometry.ts'
import { OP_CORNERS, OP_EDGES } from '../methods/op.ts'
import { opMoves, opSolve, type OpStep } from '../methods/opSolve.ts'
import { memoSteps } from '../picture/memoSteps.ts'
import { scrambledCube, type ExampleSolve } from './solves.ts'

export const PARTS = ['scramble', 'cornerMemo', 'edgeMemo', 'solveEdges', 'parity', 'solveCorners'] as const
export type Part = (typeof PARTS)[number]

/** A step by its part and the letters done in it, so that a saved one is still found if steps are added elsewhere. */
export type Place = {
  part: Part
  letter: number
  /** Steps since that letter, such as the end of a cycle. */
  more: number
}

type Kind =
  | { kind: 'scramble' }
  /** The pieces that need no letter. */
  | { kind: 'solved' }
  /** `index` in the steps of tracing the memo. */
  | { kind: 'trace'; index: number }
  /** Words and sounds for the memo. */
  | { kind: 'words' }
  /** One letter, or the parity alg. */
  | SolvingStep
export type SolvingStep = { kind: 'solving'; op: OpStep; before: CubeState; after: CubeState }
export type SolveStep = Place & Kind

/** Without `withMemo`, the scramble is followed by the letters. */
export function solveSteps(solve: Omit<ExampleSolve, 'story'>, withMemo = true): SolveStep[] {
  const scrambled = scrambledCube(solve)
  const steps: SolveStep[] = []
  const add = (part: Part, letter: number, step: Kind) => {
    const last = steps.at(-1)
    const more = last?.part === part && last.letter === letter ? last.more + 1 : 0
    steps.push({ part, letter, more, ...step })
  }

  add('scramble', 0, { kind: 'scramble' })
  const memos = [['cornerMemo', 'corner', solve.corners], ['edgeMemo', 'edge', solve.edges]] as const
  for (const [part, type, memo] of withMemo ? memos : []) {
    if (solve.showsSolved) add(part, 0, { kind: 'solved' })
    memoSteps(scrambled, type, 'op', memo).forEach((step, index) => add(part, step.memo.length, { kind: 'trace', index }))
    add(part, memo.length, { kind: 'words' })
  }

  let before = scrambled
  let letter = 0
  for (const op of opSolve(solve)) {
    const part = op.kind === 'edge' ? 'solveEdges' : op.kind === 'corner' ? 'solveCorners' : 'parity'
    letter = steps.at(-1)!.part === part ? letter + 1 : 1
    const after = applyMoves(before, opMoves([op]))
    add(part, letter, { kind: 'solving', op, before, after })
    before = after
  }
  return steps
}

/** The step at a saved place, or the start of its part if there is no such step any more. */
export function findStep(steps: readonly SolveStep[], { part, letter, more }: Partial<Place>): number {
  const exact = steps.findIndex((step) => step.part === part && step.letter === letter && step.more === more)
  return exact >= 0 ? exact : Math.max(0, steps.findIndex((step) => step.part === part))
}

export const swapName = ({ kind }: OpStep) => (kind === 'edge' ? OP_EDGES : OP_CORNERS).swap!.name

const BUFFER = { edge: stickerOfLetter(3, 'edge', 'B'), corner: stickerOfLetter(3, 'corner', 'E') }

/** What one letter did. The numbers are sticker places. */
export type Outcome = {
  place: number
  /** `cycle` and `turned` solve nothing: the start of a new cycle, or of a piece that is only flipped or twisted. */
  result: 'solved' | 'cycle' | 'turned'
  /** The letter that solves the place after all. */
  again?: number
  /** Where the piece that is now in the buffer belongs. Not there if it is the piece of the buffer. */
  next?: number
  /** Every piece of this type. */
  isAllSolved: boolean
  /** Whether the two pieces of the other type have changed places, which every swap does too. */
  isSwapped: boolean
}

export function outcome(steps: readonly SolveStep[], index: number): Outcome {
  const step = steps[index]
  if (step.kind !== 'solving' || step.op.kind === 'parity') throw new Error('Not a letter')
  const { before, after, op: { kind, letter } } = step
  const place = stickerOfLetter(3, kind, letter)
  const piece = pieceStickers(3, place)
  const isPlaceSolved = after.stickers[place] === place
  const later = steps.slice(index + 1).flatMap((other) =>
    other.kind === 'solving' && other.op.kind === kind ? [stickerOfLetter(3, kind, other.op.letter)] : [],
  )
  const inBuffer = after.stickers[BUFFER[kind]]
  return {
    place,
    result: isPlaceSolved ? 'solved' : piece.includes(before.stickers[place]) ? 'turned' : 'cycle',
    again: isPlaceSolved ? undefined : later.find((other) => piece.includes(other)),
    next: pieceStickers(3, BUFFER[kind]).includes(inBuffer) ? undefined : inBuffer,
    isAllSolved: isSolved(after, kind),
    // The edges are done before the corners, but the corners are not when the edges are.
    isSwapped: kind === 'edge' ? step.letter % 2 === 1 : !isSolved(after, 'edge'),
  }
}

export type Mistake = {
  kind: 'forgotten' | 'wrongWay' | 'partly' | 'otherLetter' | 'noParity' | 'tPerm'
  state: CubeState
  /** What leads from there to the cube after the step. */
  fix: Move[]
  /** The fix is to do this once more, which takes it back, and then the step again. */
  repeat?: OpStep
}

const isSame = (a: CubeState, b: CubeState) => a.stickers.every((home, place) => home === b.stickers[place])

/** The likely mistakes with one letter or the parity alg, without those that change nothing here. */
export function likelyMistakes({ op, before, after }: SolvingStep): Mistake[] {
  const mistakes: Mistake[] = []
  /** Does something else instead of the step. Every swap alg undoes itself. */
  const addOther = (kind: Mistake['kind'], repeat: OpStep) =>
    mistakes.push({ kind, state: applyMoves(before, opMoves([repeat])), fix: opMoves([repeat, op]), repeat })

  if (op.kind === 'parity') {
    mistakes.push({ kind: 'noParity', state: before, fix: op.swap })
    // D has no setup.
    addOther('tPerm', opSolve({ edges: 'D', corners: '' }, false)[0])
    return mistakes
  }

  const { kind, letter, setup, swap, undo } = op
  const swapped = applyMoves(before, [...setup, ...swap])
  const undone = (mistake: Mistake['kind'], done: Move[]) =>
    mistakes.push({ kind: mistake, state: applyMoves(swapped, done), fix: simplify([...invert(done), ...undo], 3) })
  if (setup.length > 0) undone('forgotten', [])
  undone('wrongWay', undo.map((move) => ({ ...move, amount: (4 - move.amount) as Move['amount'] })))
  if (setup.length > 1) undone('partly', undo.slice(0, -1))
  for (const place of pieceStickers(3, stickerOfLetter(3, kind, letter)).slice(1)) {
    const other = letterOfSticker(3, place)!.letter
    addOther('otherLetter', opSolve({ edges: '', corners: '', [`${kind}s`]: other }, false)[0])
  }
  return mistakes.filter(({ state }) => !isSame(state, after))
}

/** The sticker places of the pieces of a type that are solved, without the buffer. */
export function solvedPlaces({ stickers }: CubeState, type: 'edge' | 'corner'): number[] {
  const buffer = pieceStickers(3, BUFFER[type])
  return [...solvedCube(3).stickers].filter((place) => stickers[place] === place && letterOfSticker(3, place)?.type === type && !buffer.includes(place))
}
