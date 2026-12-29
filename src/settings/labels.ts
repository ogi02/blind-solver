// Names that are the same in every language.
import type { TFunction } from 'i18next'
import { METHODS, type MethodId, type PieceType } from '../cube'
import { isBigCubeType, NONE, type ActiveMethod } from './schema.ts'

const METHOD_NAMES: Record<MethodId, string> = {
  op: 'OP',
  m2: 'M2',
  orozco: 'Orozco',
  r2: 'r2',
  u2: 'U2',
  '3style': '3-style',
}

export const methodName = (id: MethodId) => METHOD_NAMES[id]

/** Written out, for the lessons. */
export const longMethodName = (id: MethodId) => (id === 'op' ? 'Old Pochmann' : methodName(id))

export const methodOptions = (type: PieceType) =>
  METHODS[type].map(({ id }) => ({ value: id, label: methodName(id) }))

/** The active method, or the word for none. */
export const activeName = (t: TFunction, id: ActiveMethod) => (id === NONE ? t('active.none') : methodName(id))

export const activeOptions = (t: TFunction, type: PieceType): { value: ActiveMethod; label: string }[] => [
  ...(isBigCubeType(type) ? [{ value: NONE, label: t('active.none') } as const] : []),
  ...methodOptions(type),
]

/** The name of a piece type below the name of its group, which says 4x4 and 5x5. */
export const pieceHeading = (t: TFunction, type: PieceType) => (type === 'tcenter' ? t('pieceGroups.only5', { pieces: t('pieces.tcenter') }) : t(`pieces.${type}`))
