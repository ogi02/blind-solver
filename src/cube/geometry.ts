// Sticker positions as coordinates, and layer turns as permutations of them.
// Axes: x points to R, y to U, z to F.

export type CubeSize = 3 | 4 | 5
export type Face = 'U' | 'L' | 'F' | 'R' | 'B' | 'D'
export type Axis = 0 | 1 | 2
export type Amount = 1 | 2 | 3

/** Speffz order: the letters A-D are on U, E-H on L, and so on. */
export const FACES: readonly Face[] = ['U', 'L', 'F', 'R', 'B', 'D']

export type Vector = readonly [number, number, number]

/** Each face as drawn in the Speffz net, seen from outside. */
export const FACE_FRAME: Record<Face, { normal: Vector; up: Vector; right: Vector }> = {
  U: { normal: [0, 1, 0], up: [0, 0, -1], right: [1, 0, 0] },
  L: { normal: [-1, 0, 0], up: [0, 1, 0], right: [0, 0, 1] },
  F: { normal: [0, 0, 1], up: [0, 1, 0], right: [1, 0, 0] },
  R: { normal: [1, 0, 0], up: [0, 1, 0], right: [0, 0, -1] },
  B: { normal: [0, 0, -1], up: [0, 1, 0], right: [-1, 0, 0] },
  D: { normal: [0, -1, 0], up: [0, 0, 1], right: [1, 0, 0] },
}

/** A quarter turn, clockwise as seen from the positive end of the axis. */
const QUARTER_TURN: readonly ((v: Vector) => Vector)[] = [
  ([x, y, z]) => [x, z, -y],
  ([x, y, z]) => [-z, y, x],
  ([x, y, z]) => [y, -x, z],
]

type Sticker = {
  index: number
  face: Face
  /** Coordinates of the piece, in steps of 2 around 0. Stickers of one piece share them. */
  piece: Vector
  normal: Vector
}

// `+ 0` turns -0 into 0, which would otherwise print the same but compare differently.
const clean = ([x, y, z]: Vector): Vector => [x + 0, y + 0, z + 0]
const key = (v: Vector) => clean(v).join()

function buildStickers(n: CubeSize): Sticker[] {
  return FACES.flatMap((face, f) => {
    const { normal, up, right } = FACE_FRAME[face]
    return Array.from({ length: n * n }, (_, i): Sticker => {
      const down = n - 1 - 2 * Math.floor(i / n)
      const across = 2 * (i % n) - (n - 1)
      const at = (axis: Axis) => normal[axis] * (n - 1) + right[axis] * across + up[axis] * down
      return { index: f * n * n + i, face, piece: clean([at(0), at(1), at(2)]), normal }
    })
  })
}

const STICKERS: Record<CubeSize, readonly Sticker[]> = {
  3: buildStickers(3),
  4: buildStickers(4),
  5: buildStickers(5),
}

export const stickersOf = (n: CubeSize) => STICKERS[n]

/** Row and column as seen in the net, from the top left. */
export const stickerIndex = (n: CubeSize, face: Face, row: number, col: number) =>
  FACES.indexOf(face) * n * n + row * n + col

export const faceOfIndex = (n: CubeSize, index: number) => FACES[Math.floor(index / (n * n))]

/** Right-handed triples of face directions run counterclockwise, seen from outside the corner. */
const isCounterclockwise = (a: Vector, b: Vector, c: Vector) =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]) > 0

function buildPieces(n: CubeSize): readonly (readonly number[])[] {
  const byPiece = new Map<string, Sticker[]>()
  for (const sticker of STICKERS[n]) {
    const id = key(sticker.piece)
    byPiece.set(id, [...(byPiece.get(id) ?? []), sticker])
  }
  return STICKERS[n].map((sticker) => {
    const others = byPiece.get(key(sticker.piece))!.filter((other) => other !== sticker)
    if (others.length === 2 && isCounterclockwise(sticker.normal, others[0].normal, others[1].normal)) {
      others.reverse()
    }
    return [sticker, ...others].map((s) => s.index)
  })
}

const PIECES: Record<CubeSize, readonly (readonly number[])[]> = {
  3: buildPieces(3),
  4: buildPieces(4),
  5: buildPieces(5),
}

/** All stickers of the piece that `index` is on, `index` first and then clockwise. */
export const pieceStickers = (n: CubeSize, index: number) => PIECES[n][index]

/** `permutation[i]` is where the sticker at position `i` goes. */
export type Permutation = Uint8Array

/** Layers count from 1 at the positive end of the axis (R, U or F). */
export type Turn = { axis: Axis; layers: readonly number[]; amount: Amount }

const turnCache = new Map<string, Permutation>()

export function turnPermutation(n: CubeSize, { axis, layers, amount }: Turn): Permutation {
  const cacheKey = `${n}/${axis}/${layers.join()}/${amount}`
  const cached = turnCache.get(cacheKey)
  if (cached) return cached

  const indexes = new Map(STICKERS[n].map((s) => [`${key(s.piece)}/${key(s.normal)}`, s.index]))
  const coordinates = new Set(layers.map((layer) => n + 1 - 2 * layer))
  const turn = (v: Vector) => {
    let turned = v
    for (let i = 0; i < amount; i++) turned = QUARTER_TURN[axis](turned)
    return turned
  }
  const permutation = Uint8Array.from(STICKERS[n], ({ index, piece, normal }) =>
    coordinates.has(piece[axis]) ? indexes.get(`${key(turn(piece))}/${key(turn(normal))}`)! : index,
  )
  turnCache.set(cacheKey, permutation)
  return permutation
}
