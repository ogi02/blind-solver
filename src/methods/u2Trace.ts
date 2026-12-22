// Tracing centers by colour, as the U2 lessons teach it (#15, #16). The tests use it to check the
// lessons' examples and the algs; memo checking for users (#18) is in the backlog.
import { faceOfIndex } from '../cube/geometry.ts'
import { letterTable, SPEFFZ } from '../cube/lettering.ts'
import { METHODS } from '../cube/methods.ts'
import type { CubeState } from '../cube/state.ts'
import type { U2CenterType } from './u2Search.ts'

/**
 * The U2 memo from the buffer (x-centers Ubl, +-centers Ul). Centers of one colour are interchangeable, so a
 * piece goes to the first place of its colour, in letter order, that does not have its colour yet. A white
 * piece in the buffer goes to another place of the U face if one needs it; if none does, the next target is
 * the first wrong place (a cycle break). An odd number of targets gets the helper at the end.
 */
export function traceCenters({ n, stickers }: CubeState, type: U2CenterType): string {
  const { buffer: bufferLetter, helper } = METHODS[type].find(({ id }) => id === 'u2')!
  const buffer = SPEFFZ.indexOf(bufferLetter)
  const places = letterTable(n, type)
  const wanted = places.map((place) => faceOfIndex(n, place))
  const now = places.map((place) => faceOfIndex(n, stickers[place]))
  let memo = ''
  for (;;) {
    let next = wanted.findIndex((colour, i) => i !== buffer && colour === now[buffer] && now[i] !== colour)
    if (next < 0) next = now.findIndex((colour, i) => i !== buffer && colour !== wanted[i])
    if (next < 0) break
    memo += SPEFFZ[next]
    ;[now[buffer], now[next]] = [now[next], now[buffer]]
  }
  return memo.length % 2 === 1 ? `${memo}${helper}` : memo
}

export const traceXCenters = (state: CubeState) => traceCenters(state, 'xcenter')
