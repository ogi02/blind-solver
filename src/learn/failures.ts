// What is left after a solve with one mistake. Every cube comes from a whole OP solve on the cube model.
import { applyMoves, parseMoves, solvedCube, type CubeState } from '../cube'
import { pieceStickers } from '../cube/geometry.ts'
import { opMoves, opSolve, type OpMemo, type OpStep } from '../methods/opSolve.ts'

/** Whole solves with an even and an odd number of letters. The first has the memos of the OP lessons, the second is their example for parity. */
export const EVEN = { scramble: "R2 F D' L' B' L2 U2 L' F' U' B2 U F2 U2 R U' L' U", edges: 'DPSHKILNXQ', corners: 'IVXLJQ' }
export const ODD = { scramble: "R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2", edges: 'UGOQEJSLHIN', corners: 'FLMXNOK' }

/** The cube at the end of a solve with this memo. Without `steps`, nothing else goes wrong. */
export const cubeAfter = (scramble: string, memo: OpMemo, steps: readonly OpStep[] = opSolve(memo)): CubeState =>
  applyMoves(solvedCube(3), [...parseMoves(scramble, 3), ...opMoves(steps)])

const forgetUndo = (steps: OpStep[], index: number) => steps.map((step, i) => (i === index ? { ...step, undo: [] } : step))

const calculate = (): Record<string, CubeState> => ({
  parity: cubeAfter(ODD.scramble, ODD, opSolve(ODD, false)),
  // H is in the memo, which has an even number of letters, but was not solved.
  edges: cubeAfter(EVEN.scramble, EVEN, opSolve(EVEN).filter((_, index) => index !== 3)),
  // I before K.
  edgeCycle: cubeAfter(EVEN.scramble, { ...EVEN, edges: 'DPSHIKLNXQ' }),
  // L before X.
  cornerCycle: cubeAfter(EVEN.scramble, { ...EVEN, corners: 'IVLXJQ' }),
  // U, the other side of K.
  flip: cubeAfter(EVEN.scramble, { ...EVEN, edges: 'DPSHUILNXQ' }),
  // M, on the same corner as J.
  twist: cubeAfter(EVEN.scramble, { ...EVEN, corners: 'IVXLMQ' }),
  layers: cubeAfter(EVEN.scramble, EVEN, forgetUndo(opSolve(EVEN), 15)),
  many: cubeAfter(EVEN.scramble, EVEN, forgetUndo(opSolve(EVEN), 6)),
})

let failures: ReturnType<typeof calculate> | undefined
/** By the id in the guide. Eight whole solves take a while, so they are calculated when they are first shown, and not when the app starts. */
export const getFailures = () => (failures ??= calculate())

/** The places of every piece that is not solved, with all its stickers. */
export function wrongPlaces({ n, stickers }: CubeState): ReadonlySet<number> {
  return new Set([...stickers.keys()].filter((place) => pieceStickers(n, place).some((side) => stickers[side] !== side)))
}
