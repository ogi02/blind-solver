// Makes scrambles with cubing.js. Runs in the scramble worker, never in the page.
import { Alg } from 'cubing/alg'
import { KPattern, type KPatternData } from 'cubing/kpuzzle'
import { cube3x3x3 } from 'cubing/puzzles'
import { randomScrambleForEvent } from 'cubing/scramble'
import { experimentalSolve3x3x3IgnoringCenters, setSearchDebug } from 'cubing/search'
import type { SingleEvent } from './events.ts'

setSearchDebug({
  logPerf: false,
  // The page asks for the next scramble early by itself.
  scramblePrefetchLevel: 'none',
  // The way that works in a bundled app. The others are tried first otherwise, and request missing files.
  prioritizeEsbuildWorkaroundForWorkerInstantiation: true,
})

/** `444bf` and the like would add rotations at the end. */
const CUBING_EVENTS = { '3bld': '333', '4bld': '444' } as const

type RandomBelow = (limit: number) => number

const cryptoRandomBelow: RandomBelow = (limit) => {
  const [value] = crypto.getRandomValues(new Uint32Array(1))
  // Skips the few highest values, which would make some results more likely.
  return value < 2 ** 32 - (2 ** 32 % limit) ? value % limit : cryptoRandomBelow(limit)
}

/** Random places and orientations that can be reached with every other piece solved, but never the solved state. */
export function randomPieces(
  count: number,
  orientations: number,
  randomBelow: RandomBelow = cryptoRandomBelow,
): KPatternData[string] {
  const pieces = Array.from({ length: count }, (_, i) => i)
  let isOdd = false
  for (let i = count - 1; i > 0; i--) {
    const j = randomBelow(i + 1)
    if (i === j) continue
    ;[pieces[i], pieces[j]] = [pieces[j], pieces[i]]
    isOdd = !isOdd
  }
  // An odd permutation is parity, which the other pieces would have to share.
  if (isOdd) [pieces[0], pieces[1]] = [pieces[1], pieces[0]]

  const orientation = Array.from({ length: count - 1 }, () => randomBelow(orientations))
  const sum = orientation.reduce((a, b) => a + b, 0)
  orientation.push((orientations - (sum % orientations)) % orientations)

  const isSolved = pieces.every((piece, i) => piece === i) && orientation.every((o) => o === 0)
  return isSolved ? randomPieces(count, orientations, randomBelow) : { pieces, orientation }
}

const AXES = ['UD', 'LR', 'FB'].map((faces) => [...faces].flatMap((face) => [face, `${face}w`]))
const FIVE_BY_FIVE_MOVES = 60

/** Random moves, because nothing can solve a random 5x5 state. Layers do not turn again before another axis does. */
export function random5x5Moves(randomBelow: RandomBelow = cryptoRandomBelow): string {
  const moves: string[] = []
  /** The layers turned since the last move on another axis. */
  let turned: string[] = []
  while (moves.length < FIVE_BY_FIVE_MOVES) {
    const allowed = AXES.flat().filter((layers) => !turned.includes(layers))
    const layers = allowed[randomBelow(allowed.length)]
    const isSameAxis = AXES.some((axis) => axis.includes(layers) && axis.includes(turned[0]))
    turned = isSameAxis ? [...turned, layers] : [layers]
    moves.push(layers + ['', '2', "'"][randomBelow(3)])
  }
  return moves.join(' ')
}

async function scrambleOnly(type: 'corners' | 'edges') {
  const kpuzzle = await cube3x3x3.kpuzzle()
  const solved = kpuzzle.defaultPattern().patternData
  const changed: KPatternData = type === 'corners' ? { CORNERS: randomPieces(8, 3) } : { EDGES: randomPieces(12, 2) }
  const solution = await experimentalSolve3x3x3IgnoringCenters(new KPattern(kpuzzle, { ...solved, ...changed }))
  return solution.invert()
}

/** Shorter solutions are too close to the alg: for short commutators the solver finds the alg itself. */
export const MIN_SETUP_MOVES = 12

const countMoves = (text: string) => text.split(' ').filter(Boolean).length

/**
 * A scramble that leads to the same state as `moves` on a solved 3x3, found by the solver, so that it does not show
 * the moves themselves (#13). The centers must end up solved. When the solver's way is short, it would be the alg
 * backwards, so the scramble goes through a random state first: P, then the solver's way from P to the state.
 */
export async function makeSetupScramble(moves: string): Promise<string> {
  const kpuzzle = await cube3x3x3.kpuzzle()
  const solved = kpuzzle.defaultPattern()
  const state = solved.applyAlg(moves)
  if (state.isIdentical(solved)) return ''
  const isHidden = (scramble: string) => countMoves(scramble) >= MIN_SETUP_MOVES && !scramble.includes(moves)
  const direct = (await experimentalSolve3x3x3IgnoringCenters(state)).invert().toString().replaceAll("2'", '2')
  if (isHidden(direct)) return direct
  for (;;) {
    const random = new KPattern(kpuzzle, { ...solved.patternData, CORNERS: randomPieces(8, 3), EDGES: randomPieces(12, 2) })
    const detour = (await experimentalSolve3x3x3IgnoringCenters(random)).invert()
    // From the random state to the case: the solver solves (the case backwards, then the detour).
    const rest = await experimentalSolve3x3x3IgnoringCenters(solved.applyAlg(new Alg(moves).invert()).applyAlg(detour))
    const scramble = `${detour.toString()} ${rest.toString()}`.trim().replaceAll("2'", '2')
    if (isHidden(scramble)) return scramble
  }
}

export async function makeScramble(event: SingleEvent): Promise<string> {
  if (event === '5bld') return random5x5Moves()
  const alg =
    event === 'corners' || event === 'edges'
      ? await scrambleOnly(event)
      : await randomScrambleForEvent(CUBING_EVENTS[event])
  // Inverting turns `R2` into `R2'`, which WCA scrambles do not use.
  return alg.toString().replaceAll("2'", '2')
}
