// Names that are the same in every language.
import { METHODS, pieceName, toDisplay, type MethodId, type PieceType } from '../cube'

const METHOD_NAMES: Record<MethodId, string> = {
  op: 'OP',
  m2: 'M2',
  orozco: 'Orozco',
  r2: 'r2',
  u2: 'U2',
  '3style': '3-style',
}

export const methodName = (type: PieceType, id: MethodId) =>
  id === '3style' && (type === 'xcenter' || type === 'tcenter') ? 'Comms' : METHOD_NAMES[id]

/** Written out, for the lessons. */
export const longMethodName = (type: PieceType, id: MethodId) => (id === 'op' ? 'Old Pochmann' : methodName(type, id))

export const methodOptions = (type: PieceType) =>
  METHODS[type].map(({ id }) => ({ value: id, label: methodName(type, id) }))

/** The piece and the user's letter of the sticker, shown as `UBL, sticker E`. A 5x5 has every piece type. */
export const bufferName = (type: PieceType, letter: string, scheme: string) => ({
  piece: pieceName(5, type, letter),
  letter: toDisplay(letter, scheme),
})
