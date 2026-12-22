// Methods and buffers from docs/decisions.md, shared by settings, trainers and tutorials.
import type { PieceType } from './lettering.ts'

export type MethodId = 'op' | 'm2' | 'orozco' | 'r2' | 'u2' | '3style'

export type MethodDefinition = {
  id: MethodId
  /** Speffz letter of the buffer sticker. Every method has one fixed buffer. */
  buffer: string
  /** Speffz letter of the position that the method swaps the buffer with. */
  helper?: string
}

/** The first method of each list is the default. */
export const METHODS: Record<PieceType, readonly MethodDefinition[]> = {
  edge: [
    { id: 'op', buffer: 'B', helper: 'D' },
    { id: 'm2', buffer: 'U', helper: 'A' },
    { id: '3style', buffer: 'C' },
  ],
  corner: [
    { id: 'op', buffer: 'E', helper: 'V' },
    { id: 'orozco', buffer: 'C', helper: 'B' },
    { id: '3style', buffer: 'C' },
  ],
  wing: [{ id: 'r2', buffer: 'U', helper: 'A' }],
  xcenter: [{ id: 'u2', buffer: 'A', helper: 'C' }],
  tcenter: [{ id: 'u2', buffer: 'D', helper: 'B' }],
}

/** The definition of one method of a piece type. Throws if the type has no such method. */
export function methodOf(type: PieceType, id: MethodId): MethodDefinition {
  const method = METHODS[type].find((candidate) => candidate.id === id)
  if (!method) throw new Error(`No method ${id} for ${type}`)
  return method
}
