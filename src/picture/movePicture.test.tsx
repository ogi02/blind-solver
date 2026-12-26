import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { parseMoves, turnOf, type CubeSize } from '../cube'
import { faceOfIndex, stickerIndex, turnPermutation } from '../cube/geometry'
import { Arrow, MovePicture } from './MovePicture'
import { nearestPlace, visiblePlaces, type Point } from './projection'

const FACE_MOVES = ['R', 'U', 'F', 'L', 'D', 'B']
const MOVES: [CubeSize, string][] = [
  ...[...FACE_MOVES, 'M', 'E', 'S', 'x', 'y', 'z', 'Rw', 'r', 'Uw', 'Lw', 'Dw', "R'", "D'", "M'", "y'"].map((move) => [3, move] as [CubeSize, string]),
  ...[...FACE_MOVES, 'r', 'l', 'u', 'd', 'f', 'b', 'Rw', '3R', '3Rw', 'Bw', 'y'].flatMap((move) => [[4, move], [5, move]] as [CubeSize, string][]),
  [5, 'M'], [5, 'E'], [5, 'S'], [5, '2R'],
]
const pointsOf = (shape: Element) => shape.getAttribute('points')!.split(' ').map((point) => point.split(',').map(Number) as unknown as Point)

test.each(MOVES)('%i layers, %s: colours and arrows match the cube model', (n, move) => {
  const { container } = render(<MovePicture size={n} move={move} />)
  const goesTo = turnPermutation(n, turnOf(n, parseMoves(move, n)[0]))
  const visible = visiblePlaces(n, 'front')

  // The sticker in the middle of a turning face stays where it is, so what counts there is the one next to it.
  const middles = n % 2 ? (['U', 'F', 'R'] as const).map((face) => stickerIndex(n, face, (n - 1) / 2, (n - 1) / 2)) : []
  const isTurning = (place: number) => goesTo[place] !== place || (middles.includes(place) && goesTo[place - 1] !== place - 1 && goesTo[place - n] !== place - n)
  const coloured = visible.filter((place) => !container.querySelector(`[data-place="${place}"] .fill-sticker-grey`))
  expect(coloured).toEqual(visible.filter(isTurning))

  const rings = [...container.querySelectorAll('[data-arrow]')].map((arrow) => {
    const [line, head] = [arrow.querySelector('polyline')!, arrow.querySelector('polygon')!].map(pointsOf)
    const [start, end, tip] = [line[0], line.at(-1)!, head[0]].map((point) => nearestPlace(n, 'front', visible, point))
    // A quarter turn takes the start to the side with the tip.
    expect(faceOfIndex(n, goesTo[start])).toBe(faceOfIndex(n, tip))
    expect(faceOfIndex(n, start)).not.toBe(faceOfIndex(n, tip))
    // All of it is on one layer: every sticker there comes back to the start in the same ring of 4 sides.
    const ring = (place: number) => {
      const { axis } = turnOf(n, parseMoves(move, n)[0])
      return turnOf(n, parseMoves(move, n)[0]).layers.find((layer) => turnPermutation(n, { axis, layers: [layer], amount: 1 })[place] !== place)
    }
    expect(ring(end)).toBe(ring(start))
    expect(ring(tip)).toBe(ring(start))
    return ring(start)
  })
  expect(rings).toEqual(turnOf(n, parseMoves(move, n)[0]).layers)
})

test('a move that the cube does not have is an error', () => {
  expect(() => render(<MovePicture size={4} move="M" />)).toThrow('move-not-on-this-cube')
  expect(() => render(<MovePicture size={3} move="3Rw" />)).toThrow('move-not-on-this-cube')
})

test('an arrow ends exactly on its last point, also when points repeat or are close together', () => {
  const draw = (points: Point[]) => render(<svg><Arrow points={points} width={10} /></svg>).container
  for (const points of [[[0, 0], [100, 0]], [[0, 0], [100, 0], [100, 0]], [[50, 50], [95, 0], [100, 0]]] as Point[][]) {
    const container = draw(points)
    expect(container.innerHTML).not.toContain('NaN')
    for (const head of container.querySelectorAll('polygon')) expect(pointsOf(head)[0]).toEqual([100, 0])
    for (const line of container.querySelectorAll('polyline')) expect(pointsOf(line)[0]).toEqual(points[0])
  }
  expect(draw([[5, 5], [5, 5]]).querySelector('[data-arrow]')).toBeNull()
})

test('with a label it is a picture, without one it is hidden from screen readers', () => {
  const { rerender } = render(<MovePicture size={3} move="R" label="The right face" />)
  expect(screen.getByRole('img', { name: 'The right face' })).toBeInTheDocument()
  rerender(<MovePicture size={3} move="R" />)
  expect(screen.queryByRole('img')).toBeNull()
})

test('an arrow with two heads has a tip on both ends', () => {
  for (const points of [[[0, 0], [100, 0]], [[0, 0], [0, 0], [50, 20], [100, 0], [100, 0]]] as Point[][]) {
    const { container } = render(<svg><Arrow points={points} width={10} both /></svg>)
    expect([...container.querySelectorAll('polygon.fill-accent')].map((head) => pointsOf(head)[0])).toEqual([[100, 0], [0, 0]])
    // The line stays between the heads.
    for (const line of container.querySelectorAll('polyline')) for (const [x] of pointsOf(line)) expect(x > 0 && x < 100).toBe(true)
  }
})
