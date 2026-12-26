// Arrows between stickers, and marks for pieces that turn in place, on top of the two pictures of a cube.
import type { CubeSize } from '../cube'
import { FACE_FRAME, faceOfIndex, pieceStickers, stickersOf, type Vector } from '../cube/geometry.ts'
import type { Arrow, Mark } from './algSteps.ts'
import { FLAT_CELL, flatCentre, project, stickerCentre, visiblePlaces, type Point } from './projection.ts'

const text = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`
const between = ([ax, ay]: Point, [bx, by]: Point): Point => [(ax + bx) / 2, (ay + by) / 2]

/** The sum of the directions to the other sides of the piece: from the middle of the sticker to the edge or corner of the cube. */
const towardsOthers = (n: CubeSize, place: number) =>
  pieceStickers(n, place).slice(1).map((other) => stickersOf(n)[other].normal).reduce((sum, normal) => sum.map((value, i) => value + normal[i]) as unknown as Vector, [0, 0, 0] as Vector)
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** A line and its heads. The arrow stays clear of the letters on stickers of the width `cell`; `bend` is to the left of its way. */
function arrowPaths(from: Point, to: Point, cell: number, bend: number, both?: boolean) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  const middle = between(from, to)
  const control: Point = [middle[0] + dy * bend, middle[1] - dx * bend]
  // Shorter between neighbours.
  const distance = Math.hypot(dx, dy)
  const gap = Math.min(cell * 0.36, distance * 0.24)
  const head = Math.min(cell * 0.24, distance * 0.24)
  /** A point at some distance from one end, on the way to the control point. */
  const near = ([x, y]: Point, away: number): Point => {
    const length = Math.hypot(control[0] - x, control[1] - y)
    return [x + ((control[0] - x) / length) * away, y + ((control[1] - y) / length) * away]
  }
  const headAt = (end: Point) => {
    const [tip, base] = [near(end, gap), near(end, gap + head)]
    const side: Point = [(tip[1] - base[1]) * 0.75, (base[0] - tip[0]) * 0.75]
    return `M${text(tip)}L${text([base[0] + side[0], base[1] + side[1]])}L${text([base[0] - side[0], base[1] - side[1]])}Z`
  }
  const inside = gap + head * 0.9
  return {
    line: `M${text(near(from, both ? inside : gap))}Q${text(control)} ${text(near(to, inside))}`,
    heads: headAt(to) + (both ? headAt(from) : ''),
  }
}

type ArrowsProps = { arrows: readonly Arrow[]; at: (place: number) => Point; cell: number }

/** Each has a dark edge, so that it can be seen on every colour. */
function Lines({ arrows, at, cell }: ArrowsProps) {
  // The arrows of a cycle bend outwards, whichever way round it goes.
  const area = arrows.reduce((sum, { from, to }) => sum + at(from)[0] * at(to)[1] - at(to)[0] * at(from)[1], 0)
  const width = cell * 0.11
  return arrows.map(({ from, to, both }) => {
    const { line, heads } = arrowPaths(at(from), at(to), cell, both ? 0 : area < 0 ? -0.15 : 0.15, both)
    return (
      <g key={from} data-arrow={`${from}-${to}`} strokeLinejoin="round">
        <path d={line} strokeWidth={width * 2} className="fill-none stroke-cube-body" />
        <path d={heads} strokeWidth={width} className="fill-cube-body stroke-cube-body" />
        <path d={line} strokeWidth={width} className="fill-none stroke-accent" />
        <path d={heads} className="fill-accent" />
      </g>
    )
  })
}

/** An arrow round to the right, and two that change places for a flip. Drawn 20 wide. */
const TURN = 'M3 -5.2A6 6 0 1 1 -4.6 -3.9M-7.6 -1.6L-4.4 -4.2L-1.8 -1'
const FLIP = 'M-3 5V-5M-5.6 -2.4L-3 -5L-0.4 -2.4M3 -5V5M0.4 2.4L3 5L5.6 2.4'

function MarkSign({ turn, at: [x, y], size }: { turn: Mark['turn']; at: Point; size: number }) {
  return (
    <g data-mark={turn} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${turn === 'ccw' ? -size : size} ${size})`}>
      <circle r={10} strokeWidth={1.5} className="fill-cube-body stroke-accent" />
      <path d={turn === 'flip' ? FLIP : TURN} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="fill-none stroke-accent" />
    </g>
  )
}

type EffectProps = { n: CubeSize; arrows: readonly Arrow[]; marks?: readonly Mark[] }

/** For `Cube3D` from the front: only between stickers that can be seen there. */
export function CubeArrows({ n, arrows, marks = [] }: EffectProps) {
  const visible = visiblePlaces(n, 'front')
  const shown = marks.flatMap(({ place, turn }) => {
    const side = pieceStickers(n, place).find((other) => visible.includes(other))
    if (side === undefined) return []
    const { piece, normal } = stickersOf(n)[side]
    const edge = towardsOthers(n, side)
    return [{ place, turn, at: project(n, 'front', piece.map((value, i) => value + normal[i] + edge[i]) as unknown as Vector) }]
  })
  return (
    <>
      <Lines arrows={arrows.filter(({ from, to }) => visible.includes(from) && visible.includes(to))} at={(place) => stickerCentre(n, 'front', place)} cell={200 / n} />
      {shown.map(({ place, turn, at }) => <MarkSign key={place} turn={turn} at={at} size={4 / n} />)}
    </>
  )
}

/** For `FlatCube`. */
export function FlatArrows({ n, arrows, marks = [] }: EffectProps) {
  const corner = (place: number): Point => {
    const { up, right } = FACE_FRAME[faceOfIndex(n, place)]
    const edge = towardsOthers(n, place)
    const [x, y] = flatCentre(n, place)
    return [x + (dot(edge, right) * FLAT_CELL) / 2, y - (dot(edge, up) * FLAT_CELL) / 2]
  }
  return (
    <>
      <Lines arrows={arrows} at={(place) => flatCentre(n, place)} cell={FLAT_CELL} />
      {marks.map(({ place, turn }) => <MarkSign key={place} turn={turn} at={corner(place)} size={0.85} />)}
    </>
  )
}
