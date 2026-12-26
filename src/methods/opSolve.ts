// A whole solve with OP, letter by letter.
import { invert, parseMoves, type Move } from '../cube'
import { OP_CORNERS, OP_EDGES, OP_PARITY } from './op.ts'

/** One letter with its three parts, or the parity alg, which is all in `swap`. */
export type OpStep = { kind: 'edge' | 'corner' | 'parity'; letter: string; setup: Move[]; swap: Move[]; undo: Move[] }
export type OpMemo = { edges: string; corners: string }

const isOdd = (memo: string) => memo.replaceAll(' ', '').length % 2 === 1

/** The steps in the order of a solve: edges, the parity alg if `withParity`, corners. */
export function opSolve({ edges, corners }: OpMemo, withParity = isOdd(edges)): OpStep[] {
  const steps = (kind: 'edge' | 'corner', memo: string) => {
    const { cases, swap } = kind === 'edge' ? OP_EDGES : OP_CORNERS
    return [...memo.replaceAll(' ', '')].map((letter): OpStep => {
      const setup = parseMoves(cases[letter], 3)
      return { kind, letter, setup, swap: parseMoves(swap!.alg, 3), undo: invert(setup) }
    })
  }
  const parity: OpStep = { kind: 'parity', letter: '', setup: [], swap: parseMoves(OP_PARITY, 3), undo: [] }
  return [...steps('edge', edges), ...(withParity ? [parity] : []), ...steps('corner', corners)]
}

export const opMoves = (steps: readonly OpStep[]): Move[] => steps.flatMap(({ setup, swap, undo }) => [...setup, ...swap, ...undo])
