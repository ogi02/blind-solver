import { parseMoves, solvedCube, turnOf, type CubeSize } from '../cube'
import { stickersOf } from '../cube/geometry.ts'
import { Cube3D } from './CubePicture.tsx'
import type { Point } from './projection.ts'
import { turnPaths } from './turnPath.ts'

/** Along the points, with its tip a little after the last one. The dark edge keeps it visible on every colour. */
export function Arrow({ points, width }: { points: readonly Point[]; width: number }) {
  const [[x0, y0], [x, y]] = points.slice(-2)
  const length = Math.hypot(x - x0, y - y0)
  const [dx, dy] = [((x - x0) / length) * width, ((y - y0) / length) * width]
  const head = [[x + 2.6 * dx, y + 2.6 * dy], [x - 1.7 * dy, y + 1.7 * dx], [x + 1.7 * dy, y - 1.7 * dx]]
  const text = (list: readonly (readonly number[])[]) => list.map((point) => point.map((value) => value.toFixed(2)).join()).join(' ')
  return (
    <g data-arrow strokeLinejoin="round" strokeLinecap="round">
      <polyline points={text(points)} strokeWidth={width + 6} className="fill-none stroke-cube-body" />
      <polygon points={text(head)} strokeWidth={6} className="fill-cube-body stroke-cube-body" />
      <polyline points={text(points)} strokeWidth={width} className="fill-none stroke-accent" />
      <polygon points={text(head)} className="fill-accent" />
    </g>
  )
}

/** A solved cube before a quarter turn: the layers that will turn in colour, each with an arrow. `small` has thicker arrows. */
export function MovePicture({ size, move, small, label }: { size: CubeSize; move: string; small?: boolean; label?: string }) {
  const turn = turnOf(size, parseMoves(move, size)[0])
  const turns = (place: number) => turn.layers.includes((size + 1 - stickersOf(size)[place].piece[turn.axis]) / 2)
  return (
    <Cube3D state={solvedCube(size)} look={(place) => ({ grey: !turns(place) })} label={label}>
      {turnPaths(size, turn).map((path, index) => (
        <Arrow key={index} points={path} width={small ? 15 : size === 3 ? 10 : 8} />
      ))}
    </Cube3D>
  )
}
