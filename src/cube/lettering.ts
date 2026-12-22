// Speffz letters and position names for every kind of piece.
import { FACES, pieceStickers, stickerIndex, stickersOf, type CubeSize, type Face } from './geometry.ts'

/** `edge` is the midge on 5x5. */
export type PieceType = 'corner' | 'edge' | 'wing' | 'xcenter' | 'tcenter'

export const PIECE_TYPES: Record<CubeSize, readonly PieceType[]> = {
  3: ['corner', 'edge'],
  4: ['corner', 'wing', 'xcenter'],
  5: ['corner', 'edge', 'wing', 'xcenter', 'tcenter'],
}

/** The 24 Speffz letters, four per face in the order U L F R B D. */
export const SPEFFZ = 'ABCDEFGHIJKLMNOPQRSTUVWX'

/** Row and column of a face's four lettered stickers, clockwise from its first letter. */
function letteredSpots(n: CubeSize, type: PieceType): readonly (readonly [number, number])[] {
  const m = n - 1
  const half = m / 2
  switch (type) {
    case 'corner':
      return [[0, 0], [0, m], [m, m], [m, 0]]
    case 'edge':
      return [[0, half], [half, m], [m, half], [half, 0]]
    case 'wing':
      // Scheme 1: the second wing of the edge, going clockwise around the face.
      return [[0, m - 1], [m - 1, m], [m, 1], [1, 0]]
    case 'xcenter':
      return [[1, 1], [1, m - 1], [m - 1, m - 1], [m - 1, 1]]
    case 'tcenter':
      return [[1, half], [half, m - 1], [m - 1, half], [half, 1]]
  }
}

const tables = new Map<string, readonly number[]>()

/** The 24 sticker positions of a piece type, in Speffz order. */
export function letterTable(n: CubeSize, type: PieceType): readonly number[] {
  if (!PIECE_TYPES[n].includes(type)) throw new RangeError(`A ${n}x${n} has no ${type}`)
  const cacheKey = `${n}/${type}`
  let table = tables.get(cacheKey)
  if (!table) {
    table = FACES.flatMap((face) => letteredSpots(n, type).map(([row, col]) => stickerIndex(n, face, row, col)))
    tables.set(cacheKey, table)
  }
  return table
}

export function stickerOfLetter(n: CubeSize, type: PieceType, letter: string): number {
  const position = letter.length === 1 ? SPEFFZ.indexOf(letter) : -1
  if (position < 0) throw new RangeError(`Not a Speffz letter: ${letter}`)
  return letterTable(n, type)[position]
}

/** `null` for fixed centers and for the unlettered side of a wing. */
export function letterOfSticker(n: CubeSize, index: number): { type: PieceType; letter: string } | null {
  for (const type of PIECE_TYPES[n]) {
    const position = letterTable(n, type).indexOf(index)
    if (position >= 0) return { type, letter: SPEFFZ[position] }
  }
  return null
}

/** Positive and negative face of the x, y and z axes. */
const AXIS_FACES: readonly (readonly [Face, Face])[] = [['R', 'L'], ['U', 'D'], ['F', 'B']]
/** U and D first, then F and B, then R and L, as positions are usually written. */
const WRITING_ORDER = 'UDFBRL'
const inWritingOrder = (faces: Face[]) =>
  faces.toSorted((a, b) => WRITING_ORDER.indexOf(a) - WRITING_ORDER.indexOf(b)).join('')

/**
 * Position names: corners `UFR`, edges `UF`, wings `UFr`, x-centers `Ufr`, +-centers `Uf`.
 * The first letter is the face of the sticker.
 */
export function stickerName(n: CubeSize, type: PieceType, letter: string): string {
  const index = stickerOfLetter(n, type, letter)
  const { face, piece } = stickersOf(n)[index]
  const outer = pieceStickers(n, index).slice(1).map((other) => stickersOf(n)[other].face)
  const inner = AXIS_FACES.flatMap(([positive, negative], axis) => {
    const isInner = piece[axis] !== 0 && Math.abs(piece[axis]) !== n - 1
    return isInner ? [piece[axis] > 0 ? positive : negative] : []
  })
  return face + inWritingOrder(outer) + inWritingOrder(inner).toLowerCase()
}

/** The piece of a sticker, with its faces in writing order: `E` is on `UBL`. */
export function pieceName(n: CubeSize, type: PieceType, letter: string): string {
  const name = stickerName(n, type, letter)
  const outer = name.replace(/[a-z]/g, '')
  return inWritingOrder([...outer] as Face[]) + name.slice(outer.length)
}

/** Reads a position name. The order after the first letter does not matter: `UFR` is `URF`. */
export function letterOfName(n: CubeSize, type: PieceType, name: string): string | null {
  const sorted = (value: string) => value.slice(0, 1) + [...value.slice(1)].sort().join('')
  return [...SPEFFZ].find((letter) => sorted(stickerName(n, type, letter)) === sorted(name)) ?? null
}

/** Display letters: 24 different letters, one per Speffz position. */
export type LetterScheme = string

export const isLetterScheme = (scheme: string) => /^[A-Z]{24}$/.test(scheme) && new Set(scheme).size === 24

const translate = (text: string, from: string, to: string) =>
  [...text]
    .map((letter) => {
      const position = from.indexOf(letter)
      if (position < 0) throw new RangeError(`Letter not in scheme: ${letter}`)
      return to[position]
    })
    .join('')

export const toDisplay = (speffz: string, scheme: LetterScheme) => translate(speffz, SPEFFZ, scheme)
export const fromDisplay = (letters: string, scheme: LetterScheme) => translate(letters, scheme, SPEFFZ)
