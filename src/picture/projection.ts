// Where the stickers are in the two pictures of a cube: in 3D, and unfolded into a flat cube.
import { FACE_FRAME, faceOfIndex, FACES, stickerIndex, stickersOf, type CubeSize, type Face, type Vector } from '../cube/geometry.ts'

export type Point = readonly [x: number, y: number]
/** From the front you see U, F and R; the back is seen from behind and below, with L, B and D. */
export type View = 'front' | 'back'

export const viewOfFace = (face: Face): View => ('UFR'.includes(face) ? 'front' : 'back')
/** The places whose sticker can be seen. */
export const visiblePlaces = (n: CubeSize, view: View) =>
  stickersOf(n).flatMap(({ index, face }) => (viewOfFace(face) === view ? [index] : []))

const ANGLES = { front: { yaw: -0.66, pitch: 0.5 }, back: { yaw: Math.PI - 0.66, pitch: -0.5 } }
/** Room around the 3D cube, which has edges of 200 before it is turned. */
export const CUBE_BOX = { x: -150, y: -165, width: 300, height: 330 }

const plus = (a: Vector, b: Vector, times = 1): Vector => [a[0] + b[0] * times, a[1] + b[1] * times, a[2] + b[2] * times]

/** A point of the cube (in the coordinates of the cube model) in the 3D picture. */
export function project(n: CubeSize, view: View, [x, y, z]: Vector): Point {
  const { yaw, pitch } = ANGLES[view]
  const scale = 100 / n
  const depth = z * Math.cos(yaw) - x * Math.sin(yaw)
  return [
    scale * (x * Math.cos(yaw) + z * Math.sin(yaw)),
    -scale * (y * Math.cos(pitch) - depth * Math.sin(pitch)),
  ]
}

const SQUARE = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const

function square(n: CubeSize, view: View, face: Face, centre: Vector, half: number): Point[] {
  const { up, right } = FACE_FRAME[face]
  return SQUARE.map(([across, along]) => project(n, view, plus(plus(centre, right, across * half), up, along * half)))
}

/** The whole side of the cube that the stickers of a face are on. */
export const faceCorners = (n: CubeSize, view: View, face: Face) =>
  square(n, view, face, plus([0, 0, 0], FACE_FRAME[face].normal, n), n)

/** Half the width of a sticker, on a place that is 2 wide. */
const STICKER = 0.86

const centreOf = (n: CubeSize, place: number) => {
  const { piece, normal } = stickersOf(n)[place]
  return plus(piece, normal)
}

export const stickerCentre = (n: CubeSize, view: View, place: number) => project(n, view, centreOf(n, place))
export const stickerCorners = (n: CubeSize, view: View, place: number) =>
  square(n, view, faceOfIndex(n, place), centreOf(n, place), STICKER)

/** SVG transform that lays a text, written around 0,0 with a sticker being 2 high, on the sticker, never upside down. */
export function onSticker(n: CubeSize, view: View, place: number) {
  const { up, right } = FACE_FRAME[faceOfIndex(n, place)]
  const across = project(n, view, right)
  const along = project(n, view, up)
  const turn = along[1] > 0 ? -1 : 1
  return `matrix(${[...across, -along[0], -along[1]].map((value) => value * turn).concat(stickerCentre(n, view, place)).map((value) => value.toFixed(3)).join(' ')})`
}

/** The sticker at a point of the 3D picture, `null` between and next to the stickers. */
export function placeAt(n: CubeSize, view: View, [x, y]: Point): number | null {
  for (const face of FACES.filter((one) => viewOfFace(one) === view)) {
    const { normal, up, right } = FACE_FRAME[face]
    const middle = project(n, view, plus([0, 0, 0], normal, n))
    const [across, along] = [project(n, view, right), project(n, view, up)]
    const [dx, dy] = [x - middle[0], y - middle[1]]
    const area = across[0] * along[1] - across[1] * along[0]
    // From the top left corner of the face, in stickers.
    const col = (n + (dx * along[1] - dy * along[0]) / area) / 2
    const row = (n - (across[0] * dy - across[1] * dx) / area) / 2
    if (col < 0 || col >= n || row < 0 || row >= n) continue
    const isOnSticker = [col, row].every((value) => Math.abs((value % 1) - 0.5) <= STICKER / 2)
    return isOnSticker ? stickerIndex(n, face, Math.floor(row), Math.floor(col)) : null
  }
  return null
}

function nearest(places: readonly number[], [x, y]: Point, centre: (place: number) => Point): number {
  const distance = (place: number) => Math.hypot(centre(place)[0] - x, centre(place)[1] - y)
  return places.reduce((best, place) => (distance(place) < distance(best) ? place : best))
}

export const nearestPlace = (n: CubeSize, view: View, places: readonly number[], point: Point) =>
  nearest(places, point, (place) => stickerCentre(n, view, place))

/** Of a sticker on the flat cube. */
export const FLAT_CELL = 30
const FACE_GAP = 8
const FLAT_FACES: Record<Face, Point> = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] }

export const flatBox = (n: CubeSize) => ({
  x: -3,
  y: -3,
  width: 4 * n * FLAT_CELL + 3 * FACE_GAP + 6,
  height: 3 * n * FLAT_CELL + 2 * FACE_GAP + 6,
})

/** The top left corner of a face on the flat cube. */
export const flatFace = (n: CubeSize, face: Face): Point => {
  const [col, row] = FLAT_FACES[face]
  return [col * (n * FLAT_CELL + FACE_GAP), row * (n * FLAT_CELL + FACE_GAP)]
}

export function flatCentre(n: CubeSize, place: number): Point {
  const [x, y] = flatFace(n, faceOfIndex(n, place))
  const onFace = place % (n * n)
  return [x + ((onFace % n) + 0.5) * FLAT_CELL, y + (Math.floor(onFace / n) + 0.5) * FLAT_CELL]
}

/** `null` next to the faces. */
export function flatPlaceAt(n: CubeSize, [x, y]: Point): number | null {
  for (const face of FACES) {
    const [left, top] = flatFace(n, face)
    const col = Math.floor((x - left) / FLAT_CELL)
    const row = Math.floor((y - top) / FLAT_CELL)
    if (col >= 0 && col < n && row >= 0 && row < n) return stickerIndex(n, face, row, col)
  }
  return null
}

export const nearestFlatPlace = (n: CubeSize, places: readonly number[], point: Point) =>
  nearest(places, point, (place) => flatCentre(n, place))
