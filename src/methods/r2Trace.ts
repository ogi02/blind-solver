// Tracing wings, as the r2 lesson teaches it (#17). The tests use it to check the lesson's examples and the algs.
import { letterAt, methodOf, SPEFFZ, type CubeState } from '../cube'

/**
 * The r2 memo from the buffer DFr (U). Every wing is a piece of its own, so the piece in the buffer names the next
 * target. When the buffer piece comes back, a new cycle starts at UBr (A) if it is wrong, otherwise at the first
 * wrong place in letter order, and ends there again. An odd memo needs the parity alg at the end.
 */
export function traceWings(state: CubeState): string {
  const homes = [...SPEFFZ].map((letter) => letterAt(state, 'wing', letter))
  const buffer = SPEFFZ.indexOf(methodOf('wing', 'r2').buffer)
  let memo = ''
  for (;;) {
    let next = SPEFFZ.indexOf(homes[buffer])
    if (next === buffer) {
      const wrong = (i: number) => i !== buffer && homes[i] !== SPEFFZ[i]
      next = wrong(0) ? 0 : homes.findIndex((_, i) => wrong(i))
      if (next < 0) break
    }
    memo += SPEFFZ[next]
    ;[homes[buffer], homes[next]] = [homes[next], homes[buffer]]
  }
  return memo
}
