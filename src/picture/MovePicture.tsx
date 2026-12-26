import { parseMoves, solvedCube, turnOf, type CubeSize } from '../cube'
import { stickersOf } from '../cube/geometry.ts'
import { Cube3D } from './CubePicture.tsx'
import type { Point } from './projection.ts'
import { turnPaths } from './turnPath.ts'

/** How long an arrowhead is, for a line that is 1 wide. */
const HEAD = 2.6

/** The head whose tip is on the last point: its corners, where the line ends, and the point before it. */
function headOf(points: readonly Point[], width: number) {
  const tip = points[points.length - 1]
  const before = points.findLast(([x, y]) => x !== tip[0] || y !== tip[1])
  // All points are the same: there is no direction to show.
  if (!before) return null
  const length = Math.hypot(tip[0] - before[0], tip[1] - before[1])
  const [dx, dy] = [((tip[0] - before[0]) / length) * width, ((tip[1] - before[1]) / length) * width]
  // The line ends where the head starts, which on a short last part is at its beginning.
  const head = Math.min(HEAD, length / width)
  const base: Point = [tip[0] - head * dx, tip[1] - head * dy]
  return { before, base, corners: [tip, [base[0] - 1.7 * dy, base[1] + 1.7 * dx], [base[0] + 1.7 * dy, base[1] - 1.7 * dx]] }
}

/** Along the points, with its tip on the last one, and with `both` another on the first. The dark `edge` keeps it visible on every colour. */
export function Arrow({ points, width, edge = 6, both }: { points: readonly Point[]; width: number; edge?: number; both?: boolean }) {
  const end = headOf(points, width)
  if (!end) return null
  const start = both ? headOf(points.toReversed(), width) : null
  const line = [...(start ? [start.base] : []), ...points.slice(start ? points.indexOf(start.before) : 0, points.lastIndexOf(end.before) + 1), end.base]
  const heads = start ? [end.corners, start.corners] : [end.corners]
  const text = (list: readonly (readonly number[])[]) => list.map((point) => point.map((value) => value.toFixed(2)).join()).join(' ')
  return (
    <g data-arrow strokeLinejoin="round" strokeLinecap="round">
      <polyline points={text(line)} strokeWidth={width + edge} className="fill-none stroke-cube-body" />
      {heads.map((corners, index) => (
        <polygon key={index} points={text(corners)} strokeWidth={edge} className="fill-cube-body stroke-cube-body" />
      ))}
      <polyline points={text(line)} strokeWidth={width} className="fill-none stroke-accent" />
      {heads.map((corners, index) => (
        <polygon key={index} points={text(corners)} className="fill-accent" />
      ))}
    </g>
  )
}

/** A solved cube before a quarter turn: the layers that will turn in colour, each with an arrow. `small` has thicker arrows. */
export function MovePicture({ size, move, small, label }: { size: CubeSize; move: string; small?: boolean; label?: string }) {
  const turn = turnOf(size, parseMoves(move, size)[0])
  const turns = (place: number) => turn.layers.includes((size + 1 - stickersOf(size)[place].piece[turn.axis]) / 2)
  const width = small ? 15 : size === 3 ? 10 : 8
  return (
    <Cube3D state={solvedCube(size)} look={(place) => ({ grey: !turns(place) })} label={label}>
      {turnPaths(size, turn, HEAD * width).map((path, index) => (
        <Arrow key={index} points={path} width={width} />
      ))}
    </Cube3D>
  )
}
