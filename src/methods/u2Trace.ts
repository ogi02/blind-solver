// Tracing x-centers by colour, as the U2 lesson teaches it (#15). The tests use it to check the
// lesson's examples and the algs; memo checking for users (#18) is in the backlog.
import { faceOfIndex } from '../cube/geometry.ts'
import { letterTable, SPEFFZ } from '../cube/lettering.ts'
import type { CubeState } from '../cube/state.ts'

/**
 * The memo from the buffer Ubl (A). Centers of one colour are interchangeable, so a piece goes to the
 * first place of its colour, in letter order, that does not have its colour yet. A white piece in the
 * buffer goes to B, C or D if one of them needs it; if none does, the next target is the first wrong
 * place (a cycle break). An odd number of targets gets C at the end.
 */
export function traceXCenters({ n, stickers }: CubeState): string {
  const places = letterTable(n, 'xcenter')
  const wanted = places.map((place) => faceOfIndex(n, place))
  const now = places.map((place) => faceOfIndex(n, stickers[place]))
  let memo = ''
  for (;;) {
    let next = wanted.findIndex((colour, i) => i > 0 && colour === now[0] && now[i] !== colour)
    if (next < 0) next = now.findIndex((colour, i) => i > 0 && colour !== wanted[i])
    if (next < 0) break
    memo += SPEFFZ[next]
    ;[now[0], now[next]] = [now[next], now[0]]
  }
  return memo.length % 2 === 1 ? `${memo}C` : memo
}
