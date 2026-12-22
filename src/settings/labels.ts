// Names that are the same in every language.
import { METHODS, type MethodId, type PieceType } from '../cube'

const METHOD_NAMES: Record<MethodId, string> = {
  op: 'OP',
  m2: 'M2',
  orozco: 'Orozco',
  r2: 'r2',
  u2: 'U2',
  '3style': '3-style',
}

export const methodName = (_type: PieceType, id: MethodId) => METHOD_NAMES[id]

/** Written out, for the lessons. */
export const longMethodName = (type: PieceType, id: MethodId) => (id === 'op' ? 'Old Pochmann' : methodName(type, id))

export const methodOptions = (type: PieceType) =>
  METHODS[type].map(({ id }) => ({ value: id, label: methodName(type, id) }))
