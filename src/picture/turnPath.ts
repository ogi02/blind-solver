import { FACE_FRAME, type CubeSize, type Face, type Turn, type Vector } from '../cube/geometry.ts'
import { project, type Point } from './projection.ts'

/** For each axis, the two sides at the front that a layer passes, in the order of a clockwise turn. */
const PASSES = [['F', 'U'], ['R', 'F'], ['U', 'R']] as const satisfies Record<number, readonly [Face, Face]>

/** How far the way starts and ends from the middle of a side, where 1 is its edge. */
const REACH = 0.62

/**
 * The way of each layer of a quarter turn across the front of the 3D cube: start, edge of the cube, end.
 * It goes on for `tip` more at the end, for an arrowhead of that length.
 */
export function turnPaths(n: CubeSize, { axis, layers, amount }: Turn, tip = 0): Point[][] {
  const [from, to] = PASSES[axis].map((face) => FACE_FRAME[face].normal)
  return layers.map((layer) => {
    const at = (a: number, b: number) =>
      project(n, 'front', [0, 1, 2].map((i) => (i === axis ? n + 1 - 2 * layer : n * (from[i] * a + to[i] * b))) as unknown as Vector)
    const path = [at(1, -REACH), at(1, 1), at(-REACH, 1)]
    if (amount === 3) path.reverse()
    const [start, edge, [x, y]] = path
    const part = tip / Math.hypot(x - edge[0], y - edge[1])
    return [start, edge, [x + (x - edge[0]) * part, y + (y - edge[1]) * part]]
  })
}
