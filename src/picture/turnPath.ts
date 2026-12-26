import { FACE_FRAME, type CubeSize, type Face, type Turn, type Vector } from '../cube/geometry.ts'
import { project, type Point } from './projection.ts'

/** For each axis, the two sides at the front that a layer passes, in the order of a clockwise turn. */
const PASSES = [['F', 'U'], ['R', 'F'], ['U', 'R']] as const satisfies Record<number, readonly [Face, Face]>

/** How far the way starts and ends from the middle of a side, where 1 is its edge. */
const REACH = 0.62

/** The way of each layer of a quarter turn across the front of the 3D cube: start, edge of the cube, end. */
export function turnPaths(n: CubeSize, { axis, layers, amount }: Turn): Point[][] {
  const [from, to] = PASSES[axis].map((face) => FACE_FRAME[face].normal)
  return layers.map((layer) => {
    const at = (a: number, b: number) =>
      project(n, 'front', [0, 1, 2].map((i) => (i === axis ? n + 1 - 2 * layer : n * (from[i] * a + to[i] * b))) as unknown as Vector)
    const path = [at(1, -REACH), at(1, 1), at(-REACH, 1)]
    return amount === 3 ? path.reverse() : path
  })
}
