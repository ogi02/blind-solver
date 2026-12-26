// Arrows between stickers, and marks for pieces that turn in place, on top of the two pictures of a cube.
import type { CubeSize } from '../cube'
import { FACE_FRAME, faceOfIndex, pieceStickers, stickersOf, type Vector } from '../cube/geometry.ts'
import type { ArrowEnds, Mark } from './algSteps.ts'
import { Arrow } from './MovePicture.tsx'
import { FLAT_CELL, flatCentre, project, stickerCentre, visiblePlaces, type Point } from './projection.ts'

/** The sum of the directions to the other sides of the piece: from the middle of the sticker to the edge or corner of the cube. */
const towardsOthers = (n: CubeSize, place: number) =>
  pieceStickers(n, place).slice(1).map((other) => stickersOf(n)[other].normal).reduce((sum, normal) => sum.map((value, i) => value + normal[i]) as unknown as Vector, [0, 0, 0] as Vector)
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

type LinesProps = { arrows: readonly ArrowEnds[]; at: (place: number) => Point; cell: number }

/** `cell` is the width of a sticker: the arrows stay clear of the letters on it. */
function Lines({ arrows, at, cell }: LinesProps) {
  // The arrows of a cycle bend outwards, whichever way round it goes.
  const area = arrows.reduce((sum, { from, to }) => sum + at(from)[0] * at(to)[1] - at(to)[0] * at(from)[1], 0)
  return arrows.map(({ from, to, both }) => {
    const [[x0, y0], [x1, y1]] = [at(from), at(to)]
    const [dx, dy] = [x1 - x0, y1 - y0]
    const length = Math.hypot(dx, dy)
    // Smaller between neighbours.
    const gap = Math.min(cell * 0.36, length * 0.24) / length
    const width = Math.min(cell * 0.11, length * 0.075)
    const bend = both ? 0 : area < 0 ? -0.15 : 0.15
    /** `along` goes from 0 to 1. */
    const point = (along: number): Point => {
      const aside = 2 * bend * along * (1 - along)
      return [x0 + dx * along + dy * aside, y0 + dy * along - dx * aside]
    }
    // The last part is as long as the head, so that it is not cut short.
    const neck = 1 - gap - (3 * width) / length
    const points = both ? [point(gap), point(1 - gap)] : [...Array.from({ length: 13 }, (_, i) => point(gap + ((neck - gap) * i) / 12)), point(1 - gap)]
    return (
      <g key={from} data-ends={`${from}-${to}`}>
        <Arrow points={points} width={width} edge={cell * 0.09} both={both} />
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

type EffectProps = { n: CubeSize; arrows: readonly ArrowEnds[]; marks?: readonly Mark[] }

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
