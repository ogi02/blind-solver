// Methods and buffers from docs/decisions.md, shared by settings, trainers and tutorials.
import type { PieceType } from './lettering.ts'

export type MethodId = 'op' | 'm2' | 'orozco' | 'r2' | 'u2' | '3style'

export type MethodDefinition = {
  id: MethodId
  /** Speffz letter of the buffer sticker; only the default one if `anyBuffer`. */
  buffer: string
  anyBuffer: boolean
  /** Speffz letter of the position that the method swaps the buffer with. */
  helper?: string
}

/** The first method of each list is the default. */
export const METHODS: Record<PieceType, readonly MethodDefinition[]> = {
  edge: [
    { id: 'op', buffer: 'B', anyBuffer: false, helper: 'D' },
    { id: 'm2', buffer: 'U', anyBuffer: false, helper: 'A' },
    { id: '3style', buffer: 'C', anyBuffer: true },
  ],
  corner: [
    { id: 'op', buffer: 'E', anyBuffer: false, helper: 'V' },
    { id: 'orozco', buffer: 'C', anyBuffer: false, helper: 'B' },
    { id: '3style', buffer: 'C', anyBuffer: true },
  ],
  wing: [{ id: 'r2', buffer: 'U', anyBuffer: false, helper: 'A' }],
  xcenter: [
    { id: 'u2', buffer: 'A', anyBuffer: false, helper: 'C' },
    { id: '3style', buffer: 'A', anyBuffer: true },
  ],
  tcenter: [
    { id: 'u2', buffer: 'D', anyBuffer: false, helper: 'B' },
    { id: '3style', buffer: 'D', anyBuffer: true },
  ],
}
