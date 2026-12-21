import { describe, expect, test } from 'vitest'
import { pieceStickers, type CubeSize } from './geometry'
import {
  fromDisplay,
  isLetterScheme,
  letterOfName,
  letterOfSticker,
  letterTable,
  PIECE_TYPES,
  SPEFFZ,
  stickerName,
  toDisplay,
  type PieceType,
} from './lettering'

const names = (n: CubeSize, type: PieceType) => [...SPEFFZ].map((letter) => stickerName(n, type, letter)).join(' ')

// Written out by hand from the Speffz net; wings from the table in docs/decisions.md.
const CORNERS = 'UBL UBR UFR UFL LUB LUF LDF LDB FUL FUR FDR FDL RUF RUB RDB RDF BUR BUL BDL BDR DFL DFR DBR DBL'
const EDGES = 'UB UR UF UL LU LF LD LB FU FR FD FL RU RB RD RF BU BL BD BR DF DR DB DL'
const WINGS =
  'UBr URf UFl ULb LUf LFd LDb LBu FUr FRd FDl FLu RUb RBd RDf RFu BUl BLd BDr BRu DFr DRb DBl DLf'
const XCENTERS = 'Ubl Ubr Ufr Ufl Lub Luf Ldf Ldb Ful Fur Fdr Fdl Ruf Rub Rdb Rdf Bur Bul Bdl Bdr Dfl Dfr Dbr Dbl'
const TCENTERS = 'Ub Ur Uf Ul Lu Lf Ld Lb Fu Fr Fd Fl Ru Rb Rd Rf Bu Bl Bd Br Df Dr Db Dl'

test.each<[CubeSize, PieceType, string]>([
  [3, 'corner', CORNERS],
  [3, 'edge', EDGES],
  [4, 'corner', CORNERS],
  [4, 'wing', WINGS],
  [4, 'xcenter', XCENTERS],
  [5, 'corner', CORNERS],
  [5, 'edge', EDGES],
  [5, 'wing', WINGS],
  [5, 'xcenter', XCENTERS],
  [5, 'tcenter', TCENTERS],
])('names all 24 letters: %dx %s', (n, type, expected) => {
  expect(names(n, type)).toBe(expected)
})

describe.each([3, 4, 5] as const)('%dx', (n) => {
  test('letters and stickers map both ways, without overlap', () => {
    const all = PIECE_TYPES[n].flatMap((type) => letterTable(n, type).map((index) => ({ type, index })))
    expect(new Set(all.map(({ index }) => index)).size).toBe(all.length)
    for (const type of PIECE_TYPES[n]) {
      letterTable(n, type).forEach((index, i) => {
        expect(letterOfSticker(n, index)).toEqual({ type, letter: SPEFFZ[i] })
        expect(letterOfName(n, type, stickerName(n, type, SPEFFZ[i]))).toBe(SPEFFZ[i])
      })
    }
  })

  test('pieces have the right number of stickers', () => {
    const size = { corner: 3, edge: 2, wing: 2, xcenter: 1, tcenter: 1 }
    for (const type of PIECE_TYPES[n]) {
      for (const index of letterTable(n, type)) expect(pieceStickers(n, index)).toHaveLength(size[type])
    }
  })
})

test('each wing has exactly one letter', () => {
  const pieces = letterTable(4, 'wing').map((index) => pieceStickers(4, index).toSorted((a, b) => a - b).join())
  expect(new Set(pieces).size).toBe(24)
})

test('reads names in any order, and rejects others', () => {
  expect(letterOfName(3, 'corner', 'URF')).toBe('C')
  expect(letterOfName(4, 'xcenter', 'Urb')).toBe('B')
  expect(letterOfName(3, 'corner', 'UFB')).toBeNull()
  expect(letterOfName(3, 'edge', '')).toBeNull()
})

test('unlettered stickers and missing piece types', () => {
  expect(letterOfSticker(3, 4)).toBeNull()
  expect(() => letterTable(4, 'edge')).toThrow(RangeError)
  expect(() => stickerName(3, 'edge', 'Z')).toThrow(RangeError)
})

test('display letters', () => {
  const owner = SPEFFZ.replace('X', 'Z')
  expect(isLetterScheme(owner)).toBe(true)
  expect(isLetterScheme(SPEFFZ.replace('X', 'A'))).toBe(false)
  expect(toDisplay('AX', owner)).toBe('AZ')
  expect(fromDisplay('AZ', owner)).toBe('AX')
  expect(() => fromDisplay('X', owner)).toThrow(RangeError)
})
