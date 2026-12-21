// Names that are the same in every language.
import { METHODS, SPEFFZ, stickerName, toDisplay, type MethodId, type PieceType } from '../cube'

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

/** Position and the user's letter, such as `UF (C)`. A 5x5 has every piece type. */
export const bufferName = (type: PieceType, letter: string, scheme: string) =>
  `${stickerName(5, type, letter)} (${toDisplay(letter, scheme)})`

export const LETTER_PRESETS = { speffz: SPEFFZ, zForX: SPEFFZ.replace('X', 'Z') } as const

export function schemeOf(letters: string): keyof typeof LETTER_PRESETS | 'custom' {
  if (letters === LETTER_PRESETS.speffz) return 'speffz'
  return letters === LETTER_PRESETS.zForX ? 'zForX' : 'custom'
}
